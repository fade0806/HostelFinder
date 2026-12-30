import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";

process.env.BCRYPT_ROUNDS = "4";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;

async function start() {
  const app = await createApp({ dataDir: null });
  const server = await new Promise((resolve) => {
    const handle = app.listen(0, "127.0.0.1", () => resolve(handle));
  });
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const health = await fetch(`${base}/api/health`);
  const token = health.headers.getSetCookie().find((item) => item.startsWith("hf_csrf=")).split(";")[0].slice("hf_csrf=".length);
  const call = (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    const method = String(options.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      headers["X-CSRF-Token"] = token;
      headers.Cookie = headers.Cookie ? `${headers.Cookie}; hf_csrf=${token}` : `hf_csrf=${token}`;
    }
    return fetch(`${base}${path}`, { ...options, headers });
  };
  return { app, server, call };
}

test("students cannot post, can save, and admins confirm from the desk", async () => {
  const { app, server, call } = await start();
  try {
    const studentResponse = await call("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "A Student",
        email: "student@example.com",
        password: "hostelpass1",
        phone: "03001234567",
        role: "student",
      }),
    });
    assert.equal(studentResponse.status, 201);
    const student = studentResponse.headers.getSetCookie().find((item) => item.startsWith("hf_session=")).split(";")[0];

    const blocked = await call("/api/owner/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: student },
      body: JSON.stringify({
        title: "Should Fail",
        address: "H-13, Islamabad",
        lat: 33.64,
        lng: 72.99,
        rentAmount: 10000,
        description: "Students must not be able to create this listing.",
        facilities: "",
        vacancies: 1,
        contactPhone: "03007654321",
      }),
    });
    assert.equal(blocked.status, 403);

    const missing = await call("/api/admin/listings", { headers: { Cookie: student } });
    assert.equal(missing.status, 403);

    const ownerResponse = await call("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "An Owner",
        email: "desk-owner@example.com",
        password: "hostelpass1",
        phone: "03001234567",
        role: "owner",
      }),
    });
    const owner = ownerResponse.headers.getSetCookie().find((item) => item.startsWith("hf_session=")).split(";")[0];
    const campus = (await call("/api/universities").then((response) => response.json())).universities.find((item) => item.id === "nust-h12");
    const created = await call("/api/owner/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: owner },
      body: JSON.stringify({
        title: "Desk Hostel",
        address: "H-13, Islamabad",
        lat: campus.lat,
        lng: campus.lng,
        rentAmount: 15000,
        description: "A listing waiting for an administrator to confirm the fee.",
        facilities: "Wi-Fi",
        vacancies: 1,
        contactPhone: "03007654321",
      }),
    });
    const { id } = await created.json();
    await call(`/api/owner/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: owner },
      body: JSON.stringify({ paymentReference: "RCPT-DESK" }),
    });

    const saved = await call("/api/student/shortlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: student },
      body: JSON.stringify({ listingId: "sample-nust-near" }),
    });
    assert.equal(saved.status, 201);
    const list = await call("/api/student/shortlist", { headers: { Cookie: student } });
    const body = await list.json();
    assert.ok(body.listings.some((item) => item.id === "sample-nust-near"));
    const other = await call("/api/student/shortlist", { headers: { Cookie: owner } });
    assert.equal(other.status, 403);

    await app.locals.db.query(`update users set role = 'admin' where email = $1`, ["student@example.com"]);
    const queue = await call("/api/admin/listings", { headers: { Cookie: student } });
    assert.equal(queue.status, 200);
    const queued = await queue.json();
    assert.ok(queued.listings.some((item) => item.id === id && item.paymentReference === "RCPT-DESK"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await app.close();
  }
});
