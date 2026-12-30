import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createApp } from "../server/app.js";
import { distanceKm } from "../server/geo.js";
import { vacancyFromInput } from "../src/vacancy.js";

process.env.BCRYPT_ROUNDS = "4";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;

async function bind(base) {
  const health = await fetch(`${base}/api/health`);
  const token = health.headers.getSetCookie().find((item) => item.startsWith("hf_csrf=")).split(";")[0].slice("hf_csrf=".length);
  return (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    const method = String(options.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      headers["X-CSRF-Token"] = token;
      headers.Cookie = headers.Cookie ? `${headers.Cookie}; hf_csrf=${token}` : `hf_csrf=${token}`;
    }
    return fetch(`${base}${path}`, { ...options, headers });
  };
}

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
  const call = await bind(base);
  try {
    const register = async (email) => {
      const response = await call("/api/auth/register", {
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
      const cookie = response.headers.getSetCookie().find((item) => item.startsWith("hf_session=")).split(";")[0];
      return cookie;
    };

    const owner = await register("owner@example.com");
    const other = await register("other@example.com");
    const nust = await call("/api/universities").then((response) => response.json());
    const campus = nust.universities.find((item) => item.id === "nust-h12");

    const created = await call("/api/owner/listings", {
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

    const hidden = await call(`/api/hostels/${id}`);
    assert.equal(hidden.status, 404);

    const stolen = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ title: "Stolen" }),
    });
    assert.equal(stolen.status, 403);

    const badLogin = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "owner@example.com", password: "wrong-password" }),
    });
    assert.equal(badLogin.status, 401);
    const body = await badLogin.json();
    assert.equal(body.error, "Email or password is incorrect.");

    await app.locals.db.query(`update users set role = 'admin' where email = $1`, ["other@example.com"]);
    const confirmed = await call(`/api/admin/listings/${id}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: other },
      body: JSON.stringify({ action: "confirm" }),
    });
    assert.equal(confirmed.status, 200);

    const visible = await call(`/api/hostels/${id}`);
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

test("local start script does not require a Unix shell or a production secret", () => {
  const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.scripts.start, "node server/index.js");
  assert.equal(pkg.scripts.start.includes("NODE_ENV"), false);
});

test("a blank vacancy stays unknown and partial edits are saved", async () => {
  assert.equal(vacancyFromInput(""), null);
  assert.equal(vacancyFromInput("  "), null);
  assert.equal(vacancyFromInput("0"), 0);
  assert.equal(typeof vacancyFromInput("nope"), "object");

  const app = await createApp({ dataDir: null });
  const { server, base } = await listen(app);
  const call = await bind(base);
  try {
    const health = await call(`/api/health`);
    const csp = health.headers.get("content-security-policy") || "";
    assert.match(csp, /https:\/\/tile\.openstreetmap\.org/);

    const owner = await call(`/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Patch Owner",
        email: "patch@example.com",
        password: "hostelpass1",
        phone: "03001234567",
      }),
    });
    const cookie = owner.headers.getSetCookie().find((item) => item.startsWith("hf_session=")).split(";")[0];
    const campus = (await call(`/api/universities`).then((response) => response.json())).universities.find(
      (item) => item.id === "nust-h12",
    );
    const created = await call(`/api/owner/listings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        title: "Patch Test Hostel",
        address: "H-13, Islamabad",
        lat: campus.lat,
        lng: campus.lng,
        rentAmount: 14000,
        description: "A listing used to test partial updates and renewal.",
        facilities: "Wi-Fi, Mess",
        vacancies: null,
        contactPhone: "03007654321",
      }),
    });
    const { id } = await created.json();

    const onlyLng = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ lng: campus.lng + 0.01 }),
    });
    assert.equal(onlyLng.status, 200);
    const cleared = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ facilities: "" }),
    });
    assert.equal(cleared.status, 200);
    const blankVacancy = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ vacancies: null }),
    });
    assert.equal(blankVacancy.status, 200);

    const row = (await app.locals.db.query(`select lng, facilities, vacancies from listings where id = $1`, [id]))[0];
    assert.ok(Math.abs(Number(row.lng) - (campus.lng + 0.01)) < 0.000001);
    assert.equal(row.facilities, "");
    assert.equal(row.vacancies, null);

    await app.locals.db.query(
      `update listings set payment_status = 'paid', paid_until = now() - interval '2 days' where id = $1`,
      [id],
    );
    const expired = await call(`/api/hostels/${id}`);
    assert.equal(expired.status, 404);
    const renewed = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ paymentReference: "RCPT-EXPIRED" }),
    });
    assert.equal(renewed.status, 200);
    const pending = (await app.locals.db.query(`select payment_status, payment_reference from listings where id = $1`, [id]))[0];
    assert.equal(pending.payment_status, "pending");
    assert.equal(pending.payment_reference, "RCPT-EXPIRED");

    await app.locals.db.query(`update users set role = 'admin' where email = $1`, ["patch@example.com"]);
    await app.locals.db.query(
      `update listings set payment_status = 'paid', paid_until = now() + interval '10 days', payment_reference = null where id = $1`,
      [id],
    );
    const before = new Date((await app.locals.db.query(`select paid_until from listings where id = $1`, [id]))[0].paid_until);
    const early = await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ paymentReference: "RCPT-EARLY" }),
    });
    assert.equal(early.status, 200);
    const stillPublic = await call(`/api/hostels/${id}`);
    assert.equal(stillPublic.status, 200);
    const confirmed = await call(`/api/admin/listings/${id}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "confirm" }),
    });
    assert.equal(confirmed.status, 200);
    const after = new Date((await app.locals.db.query(`select paid_until from listings where id = $1`, [id]))[0].paid_until);
    const addedDays = (after.getTime() - before.getTime()) / (24 * 60 * 60 * 1000);
    assert.ok(addedDays > 29 && addedDays < 31);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await app.close();
  }
});
