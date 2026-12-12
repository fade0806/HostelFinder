import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { distanceKm } from "../server/geo.js";

process.env.BCRYPT_ROUNDS = "4";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;

async function listen(app) {
  const server = await new Promise((resolve) => {
    const handle = app.listen(0, "127.0.0.1", () => resolve(handle));
  });
  const { port } = server.address();
  return {
    server,
    base: `http://127.0.0.1:${port}`,
  };
}

test("radius search hides unpaid and far listings", async () => {
  const app = await createApp({ dataDir: null });
  const { server, base } = await listen(app);
  try {
    const campuses = await fetch(`${base}/api/universities`).then((response) => response.json());
    assert.ok(campuses.universities.length >= 16);
    assert.ok(campuses.universities.some((item) => item.id === "nust-h12"));
    assert.ok(campuses.universities.some((item) => item.city === "Rawalpindi"));

    const one = await fetch(`${base}/api/hostels?universityId=nust-h12&radiusKm=1`).then((response) => response.json());
    const titles1 = one.hostels.map((item) => item.title);
    assert.ok(titles1.includes("Margalla View Hostel"));
    assert.equal(titles1.includes("H-12 Scholars Inn"), false);
    assert.equal(titles1.includes("Unpaid Example Hostel"), false);
    assert.equal(titles1.includes("Too Far Lodge"), false);

    const three = await fetch(`${base}/api/hostels?universityId=nust-h12&radiusKm=3`).then((response) => response.json());
    const titles3 = three.hostels.map((item) => item.title);
    assert.ok(titles3.includes("H-12 Scholars Inn"));
    assert.equal(titles3.includes("G-10 Student House"), false);

    const five = await fetch(`${base}/api/hostels?universityId=nust-h12&radiusKm=5`).then((response) => response.json());
    const titles5 = five.hostels.map((item) => item.title);
    assert.ok(titles5.includes("G-10 Student House"));
    assert.equal(titles5.includes("Too Far Lodge"), false);
    assert.equal(titles5.includes("Unpaid Example Hostel"), false);
    assert.ok(five.hostels.every((item) => item.distanceKm <= 5.1));
    assert.match(five.hostels[0].photos[0], /^\/samples\//);

    const bad = await fetch(`${base}/api/hostels?universityId=nust-h12&radiusKm=2`);
    assert.equal(bad.status, 400);
    const missing = await fetch(`${base}/api/hostels?radiusKm=1`);
    assert.equal(missing.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await app.close();
  }
});

test("owners cannot edit another account or publish without payment", async () => {
  const app = await createApp({ dataDir: null });
  const { server, base } = await listen(app);
  try {
    const register = async (email) => {
      const response = await fetch(`${base}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test Owner",
          email,
          password: "hostelpass1",
          phone: "03001234567",
        }),
      });
      assert.equal(response.status, 201);
      const cookie = response.headers.getSetCookie()[0].split(";")[0];
      return cookie;
    };

    const owner = await register("owner@example.com");
    const other = await register("other@example.com");
    const nust = await fetch(`${base}/api/universities`).then((response) => response.json());
    const campus = nust.universities.find((item) => item.id === "nust-h12");

    const created = await fetch(`${base}/api/owner/listings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: owner },
      body: JSON.stringify({
        title: "Owner Test Hostel",
        address: "H-13, Islamabad",
        lat: campus.lat + 0.002,
        lng: campus.lng,
        rentAmount: 13000,
        description: "A real owner listing used by the automated test.",
        facilities: "Wi-Fi, Mess",
        vacancies: 2,
        contactPhone: "03007654321",
      }),
    });
    assert.equal(created.status, 201);
    const { id } = await created.json();

    const hidden = await fetch(`${base}/api/hostels/${id}`);
    assert.equal(hidden.status, 404);

    const stolen = await fetch(`${base}/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ title: "Stolen" }),
    });
    assert.equal(stolen.status, 403);

    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "owner@example.com", password: "wrong-password" }),
    });
    assert.equal(badLogin.status, 401);
    const body = await badLogin.json();
    assert.equal(body.error, "Email or password is incorrect.");

    await app.locals.db.query(`update users set role = 'admin' where email = $1`, ["other@example.com"]);
    const confirmed = await fetch(`${base}/api/admin/listings/${id}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ action: "confirm" }),
    });
    assert.equal(confirmed.status, 200);

    const visible = await fetch(`${base}/api/hostels/${id}`);
    assert.equal(visible.status, 200);
    const detail = await visible.json();
    assert.equal(detail.hostel.title, "Owner Test Hostel");
    assert.equal(detail.hostel.rentCurrency, "PKR");
    assert.equal(detail.hostel.rentPeriod, "month");
    assert.ok(distanceKm(campus.lat, campus.lng, detail.hostel.lat, detail.hostel.lng) < 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await app.close();
  }
});
