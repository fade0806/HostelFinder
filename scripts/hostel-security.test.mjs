import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createServer } from "vite";

test("hostel rules: radius, payment gate, IDOR, photo sniffing", async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  try {
    const geo = await vite.ssrLoadModule("/src/lib/hostels/geo.ts");
    const validate = await vite.ssrLoadModule("/src/lib/hostels/validate.ts");
    const photo = await vite.ssrLoadModule("/src/lib/hostels/photo.ts");
    const repo = await vite.ssrLoadModule("/src/lib/hostels/repo.ts");

    const db = new PGlite();
    await db.exec(readFileSync(new URL("../migrations/0002_hostels.sql", import.meta.url), "utf8"));
    await db.exec(readFileSync(new URL("../migrations/0003_public_ops.sql", import.meta.url), "utf8"));
    await db.exec(`create table if not exists "user" (id text primary key, name text, email text)`);
    await db.exec(`create table if not exists "session" (
      "id" text primary key,
      "expiresAt" timestamptz not null,
      "token" text not null unique,
      "createdAt" timestamptz not null,
      "updatedAt" timestamptz not null,
      "userId" text not null
    )`);
    await db.exec(`create table if not exists "account" (
      "id" text primary key,
      "accountId" text not null,
      "providerId" text not null,
      "userId" text not null,
      "createdAt" timestamptz not null,
      "updatedAt" timestamptz not null
    )`);
    const sql = {
      query: async (text, params = []) => (await db.query(text, params)).rows,
    };

    const badRadius = await repo.searchHostels(sql, { universityId: "nust-h12", radiusKm: 2 });
    assert.equal(badRadius.ok, false);
    assert.match(badRadius.error, /1 km/);

    const injected = await repo.searchHostels(sql, { universityId: "nust-h12'; drop table listings;--", radiusKm: 1 });
    assert.equal(injected.ok, false);

    const outside = validate.parseListing({
      title: "Outside Hostel",
      address: "Somewhere else entirely",
      lat: 24.86,
      lng: 67.01,
      rentAmount: 10000,
      description: "This pin is in Karachi and must be rejected.",
      facilities: ["Wi-Fi"],
      vacancies: 1,
      contactPhone: "03001234567",
      audience: "any",
    });
    assert.equal(outside.ok, false);
    assert.match(outside.fields.lat, /Rawalpindi or Islamabad/);

    await sql.query(
      `insert into listings (
         id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
         vacancies, contact_phone, audience, status, payment_status, paid_until, is_sample
       ) values
       ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', null, 'Near Fixture', 'H-13', 33.646, 72.9904, 18000,
        'Paid fixture inside 1 km.', 'Wi-Fi', 2, '0300-1111111', 'any', 'published', 'paid', now() + interval '30 days', false),
       ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', null, 'Far Fixture', 'G-10', 33.682, 72.9904, 22000,
        'Paid fixture inside 5 km and outside 3 km.', 'Wi-Fi', 1, '0300-2222222', 'boys', 'published', 'paid', now() + interval '30 days', false)`,
    );

    const one = await repo.searchHostels(sql, { universityId: "nust-h12", radiusKm: 1, sort: "distance" });
    assert.equal(one.ok, true);
    const titles1 = one.hostels.map((item) => item.title);
    assert.ok(titles1.includes("Near Fixture"));
    assert.equal(titles1.includes("Far Fixture"), false);
    assert.equal(titles1.includes("Margalla View Hostel"), false);
    assert.equal(titles1.includes("H-12 Scholars Inn"), false);
    assert.equal(titles1.includes("Unpaid Example Hostel"), false);
    assert.equal(one.hostels.some((item) => item.paymentStatus), false);

    const three = await repo.searchHostels(sql, { universityId: "nust-h12", radiusKm: 3 });
    assert.ok(three.hostels.map((item) => item.title).includes("Near Fixture"));
    assert.equal(three.hostels.map((item) => item.title).includes("Far Fixture"), false);

    const five = await repo.searchHostels(sql, { universityId: "nust-h12", radiusKm: 5, audience: "girls" });
    const titles5 = five.hostels.map((item) => item.title);
    assert.equal(titles5.includes("Far Fixture"), false);
    assert.equal(titles5.includes("Too Far Lodge"), false);
    assert.ok(five.hostels.every((item) => item.distanceKm <= 5.1));

    const open = await repo.searchHostels(sql, { universityId: "aarid", radiusKm: 1, openOnly: true });
    assert.equal(open.hostels.some((item) => item.title === "Murree Road Student House"), false);

    const xss = validate.parseListing({
      title: "<script>alert(1)</script>",
      address: "H-13, Islamabad",
      lat: 33.6462,
      lng: 72.9904,
      rentAmount: 12000,
      description: "<img src=x onerror=alert(1)> still stored as text",
      facilities: "Wi-Fi",
      vacancies: 1,
      contactPhone: "03001234567",
      audience: "boys",
    });
    assert.equal(xss.ok, true);
    assert.equal(xss.data.title.includes("<script>"), true);

    const ownerA = "11111111-1111-4111-8111-111111111111";
    const ownerB = "22222222-2222-4222-8222-222222222222";
    const ownerC = "33333333-3333-4333-8333-333333333333";
    await sql.query(`insert into "user" (id, name, email) values ($1, 'Reviewer', 'reviewer@example.com'), ($2, 'Owner', 'owner@example.com'), ($3, 'Next', 'next@example.com')`, [
      ownerB,
      ownerA,
      ownerC,
    ]);

    const tooSoon = await repo.createListing(sql, ownerA, xss.data);
    assert.equal(tooSoon.ok, true);

    await repo.savePhone(sql, ownerB, "03007654321");
    const claim = await repo.claimReviewer(sql, ownerB, "03007654321");
    assert.equal(claim.ok, true);
    const reviewerListing = await repo.createListing(sql, ownerB, { ...xss.data, title: "Reviewer must not post" });
    assert.equal(reviewerListing.ok, false);

    const created = await repo.createListing(sql, ownerA, xss.data);
    assert.equal(created.ok, true);
    const hidden = await repo.getHostel(sql, created.id);
    assert.equal(hidden.ok, false);

    const stolen = await repo.updateListing(sql, ownerB, created.id, { title: "Stolen title" });
    assert.equal(stolen.ok, false);
    const still = await sql.query("select title from listings where id = $1", [created.id]);
    assert.equal(still[0].title, xss.data.title);

    const self = await repo.decidePayment(sql, ownerA, created.id, "confirm");
    assert.equal(self.ok, false);

    const second = await repo.claimReviewer(sql, ownerA, "03001234567");
    assert.equal(second.ok, false);

    const noRef = await repo.decidePayment(sql, ownerB, created.id, "confirm");
    assert.equal(noRef.ok, false);
    await repo.updateListing(sql, ownerA, created.id, { paymentReference: "RCPT-8841" });
    const confirmed = await repo.decidePayment(sql, ownerB, created.id, "confirm");
    assert.equal(confirmed.ok, true);
    const visible = await repo.getHostel(sql, created.id, "nust-h12");
    assert.equal(visible.ok, true);
    assert.equal(visible.hostel.title.includes("<script>"), true);
    assert.ok(geo.distanceKm(33.6426, 72.9904, visible.hostel.lat, visible.hostel.lng) < 1);
    assert.equal("paymentReference" in visible.hostel, false);

    const moved = await repo.updateListing(sql, ownerA, created.id, { lat: visible.hostel.lat + 0.01, lng: visible.hostel.lng });
    assert.equal(moved.ok, true);
    assert.match(moved.notice, /200 m/);
    const afterMove = await repo.getHostel(sql, created.id);
    assert.equal(afterMove.ok, false);

    const svg = photo.decodeJpegDataUrl("data:image/svg+xml;base64,PHN2Zy8+");
    assert.equal(svg.ok, false);
    const html = photo.decodeJpegDataUrl("data:image/jpeg;base64," + Buffer.from("<html><script>alert(1)</script></html>").toString("base64"));
    assert.equal(html.ok, false);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const good = photo.decodeJpegDataUrl(`data:image/jpeg;base64,${jpeg.toString("base64")}`);
    assert.equal(good.ok, true);
    assert.equal(good.dataUrl.startsWith("data:image/jpeg;base64,"), true);

    const added = await repo.addPhoto(sql, ownerB, created.id, good.dataUrl);
    assert.equal(added.ok, false);
    const addedOwn = await repo.addPhoto(sql, ownerA, created.id, good.dataUrl);
    assert.equal(addedOwn.ok, true);

    const reported = await repo.fileReport(sql, created.id, {
      reason: "scam",
      details: "The phone number does not belong to this hostel.",
      email: "student@example.com",
    });
    assert.equal(reported.ok, false);

    await repo.updateListing(sql, ownerA, created.id, { paymentReference: "RCPT-9921" });
    const again = await repo.decidePayment(sql, ownerB, created.id, "confirm");
    assert.equal(again.ok, true);
    const reportedOk = await repo.fileReport(sql, created.id, {
      reason: "scam",
      details: "The phone number does not belong to this hostel.",
      email: "student@example.com",
    });
    assert.equal(reportedOk.ok, true);
    const queue = await repo.openReports(sql, ownerB);
    assert.equal(queue.ok, true);
    const upheld = await repo.decideReport(sql, ownerB, queue.reports[0].id, "uphold");
    assert.equal(upheld.ok, true);
    const takenDown = await repo.getHostel(sql, created.id);
    assert.equal(takenDown.ok, false);
    const republish = await repo.updateListing(sql, ownerA, created.id, { status: "published" });
    assert.equal(republish.ok, false);

    const movedSeat = await repo.transferReviewer(sql, ownerB, "next@example.com");
    assert.equal(movedSeat.ok, true);
    const oldSeat = await repo.decidePayment(sql, ownerB, created.id, "reject");
    assert.equal(oldSeat.ok, false);
    const blockedDelete = await repo.deleteAccount(sql, ownerC);
    assert.equal(blockedDelete.ok, false);

    await repo.transferReviewer(sql, ownerC, "reviewer@example.com");
    const deniedCampus = await repo.setUniversityActive(sql, ownerA, "pieas", false);
    assert.equal(deniedCampus.ok, false);
    const hiddenCampus = await repo.setUniversityActive(sql, ownerB, "pieas", false);
    assert.equal(hiddenCampus.ok, true);
    const pieas = await repo.searchHostels(sql, { universityId: "pieas", radiusKm: 1 });
    assert.equal(pieas.ok, false);
    const shown = await repo.setUniversityActive(sql, ownerB, "pieas", true);
    assert.equal(shown.ok, true);

    const removed = await repo.deleteAccount(sql, ownerA);
    assert.equal(removed.ok, true);
    const gone = await sql.query("select id from listings where owner_id = $1", [ownerA]);
    assert.equal(gone.length, 0);

    await db.close();
  } finally {
    await vite.close();
  }
});
