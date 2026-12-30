import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { migrate, openDatabase, syncListingPoint } from "./db.js";
import { seed } from "./seed.js";
import { distanceKm } from "./geo.js";
import { ensureCsrf, requireCsrf } from "./csrf.js";
import {
  bcryptRounds,
  clearSessionCookie,
  createSession,
  dummyPasswordHash,
  hashToken,
  sessionCookie,
  userFromRequest,
} from "./auth.js";
import { listingPatchSchema, listingSchema, loginSchema, parseBody, parseRadius, registerSchema } from "./validate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadDir = path.join(root, "data", "uploads");

const ALLOWED_IMAGES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function detectImage(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return "png";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

function publicListing(row, photos) {
  return {
    id: row.id,
    title: row.title,
    address: row.address,
    lat: Number(row.lat),
    lng: Number(row.lng),
    rentAmount: Number(row.rent_amount),
    rentCurrency: row.rent_currency,
    rentPeriod: row.rent_period,
    description: row.description,
    facilities: row.facilities ? row.facilities.split(",").map((item) => item.trim()).filter(Boolean) : [],
    vacancies: row.vacancies === null || row.vacancies === undefined ? null : Number(row.vacancies),
    contactPhone: row.contact_phone,
    distanceKm: row.distance_km === undefined || row.distance_km === null ? null : Math.round(Number(row.distance_km) * 10) / 10,
    photos: photos.map(photoUrl),
    paymentStatus: row.payment_status,
    paidUntil: row.paid_until ? new Date(row.paid_until).toISOString() : null,
    status: row.status,
  };
}

function photoUrl(photo) {
  if (photo.stored_name.startsWith("/samples/")) return photo.stored_name;
  return `/uploads/${photo.stored_name}`;
}

async function photosFor(db, listingIds) {
  if (listingIds.length === 0) return new Map();
  const rows = await db.query(
    `select id, listing_id, stored_name from listing_photos where listing_id = any($1) order by created_at`,
    [listingIds],
  );
  const grouped = new Map();
  for (const row of rows) {
    const list = grouped.get(row.listing_id) || [];
    list.push(row);
    grouped.set(row.listing_id, list);
  }
  return grouped;
}

function sendError(response, error) {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  response.status(status).json({
    error: status >= 500 ? "Something went wrong." : error.message,
    fields: error.fields || undefined,
  });
}

export async function createApp(options = {}) {
  const db = await openDatabase(options);
  await migrate(db);
  await seed(db);
  if (db.kind === "postgres") {
    await db.query(
      `update listings set location = ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography where location is null`,
    );
  }
  fs.mkdirSync(uploadDir, { recursive: true });

  const app = express();
  if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https://tile.openstreetmap.org", "https://*.tile.openstreetmap.org"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(ensureCsrf);
  app.use(requireCsrf);

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Wait and try again." },
  });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 6 },
  });

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true, database: db.kind });
  });

  app.get("/api/universities", async (_request, response, next) => {
    try {
      const rows = await db.query(
        `select id, name, city, lat, lng from universities where active = true order by city, name`,
      );
      response.json({
        universities: rows.map((row) => ({
          id: row.id,
          name: row.name,
          city: row.city,
          lat: Number(row.lat),
          lng: Number(row.lng),
        })),
        feePkr: Number(process.env.MONTHLY_FEE_PKR || 2000),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/hostels", async (request, response, next) => {
    try {
      const universityId = String(request.query.universityId || "");
      const radius = parseRadius(request.query.radiusKm);
      const sort = request.query.sort === "rent" ? "rent" : "distance";
      const page = Math.min(100, Math.max(1, Number.parseInt(String(request.query.page || "1"), 10) || 1));
      const pageSize = 20;
      const campuses = await db.query(
        `select id, name, city, lat, lng from universities where id = $1 and active = true`,
        [universityId],
      );
      if (!campuses[0]) {
        const error = new Error("Select a university from the list.");
        error.status = 400;
        throw error;
      }
      const campus = campuses[0];
      const distanceSql = `(6371 * acos(least(1.0, greatest(-1.0,
                  cos(radians($1)) * cos(radians(lat)) * cos(radians(lng) - radians($2))
                  + sin(radians($1)) * sin(radians(lat))
                ))))`;
      const rows =
        db.kind === "postgres"
          ? await db.query(
              `select id, title, address, lat, lng, rent_amount, rent_currency, rent_period, description,
                      facilities, vacancies, contact_phone, status, payment_status, paid_until,
                      ST_Distance(location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000 as distance_km
               from listings
               where status = 'published'
                 and payment_status = 'paid'
                 and paid_until > now()
                 and location is not null
                 and ST_DWithin(location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3)`,
              [campus.lat, campus.lng, radius * 1000],
            )
          : await db.query(
              `select id, title, address, lat, lng, rent_amount, rent_currency, rent_period, description,
                      facilities, vacancies, contact_phone, status, payment_status, paid_until,
                      ${distanceSql} as distance_km
               from listings
               where status = 'published'
                 and payment_status = 'paid'
                 and paid_until > now()`,
              [campus.lat, campus.lng],
            );
      let results = rows.filter((row) => Number(row.distance_km) <= radius + 0.05);
      results.sort((a, b) =>
        sort === "rent" ? Number(a.rent_amount) - Number(b.rent_amount) : Number(a.distance_km) - Number(b.distance_km),
      );
      const total = results.length;
      results = results.slice((page - 1) * pageSize, page * pageSize);
      const photos = await photosFor(db, results.map((row) => row.id));
      response.json({
        university: {
          id: campus.id,
          name: campus.name,
          city: campus.city,
          lat: Number(campus.lat),
          lng: Number(campus.lng),
        },
        radiusKm: radius,
        page,
        pageSize,
        total,
        hostels: results.map((row) => publicListing(row, photos.get(row.id) || [])),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/hostels/:id", async (request, response, next) => {
    try {
      const rows = await db.query(
        `select id, title, address, lat, lng, rent_amount, rent_currency, rent_period, description,
                facilities, vacancies, contact_phone, status, payment_status, paid_until
         from listings
         where id = $1 and status = 'published' and payment_status = 'paid' and paid_until > now()`,
        [request.params.id],
      );
      if (!rows[0]) {
        const error = new Error("That listing is not available.");
        error.status = 404;
        throw error;
      }
      const photos = await photosFor(db, [rows[0].id]);
      response.json({ hostel: publicListing(rows[0], photos.get(rows[0].id) || []) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/auth/register", loginLimiter, async (request, response, next) => {
    try {
      const input = parseBody(registerSchema, request.body);
      const email = input.email.toLowerCase();
      const existing = await db.query(`select id from users where email = $1`, [email]);
      if (existing[0]) {
        const error = new Error("An account with that email already exists.");
        error.status = 409;
        throw error;
      }
      const id = randomUUID();
      const passwordHash = await bcrypt.hash(input.password, bcryptRounds());
      await db.query(
        `insert into users (id, name, email, password_hash, phone, role) values ($1, $2, $3, $4, $5, $6)`,
        [id, input.name, email, passwordHash, input.phone, input.role],
      );
      const session = await createSession(db, id);
      response.append("Set-Cookie", sessionCookie(session.token, session.expires));
      response.status(201).json({ user: { id, name: input.name, email, phone: input.phone, role: input.role } });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/auth/login", loginLimiter, async (request, response, next) => {
    try {
      const input = parseBody(loginSchema, request.body);
      const email = input.email.toLowerCase();
      const rows = await db.query(
        `select id, name, email, phone, role, password_hash from users where email = $1`,
        [email],
      );
      const user = rows[0];
      const hash = user ? user.password_hash : await dummyPasswordHash();
      const matches = await bcrypt.compare(input.password, hash);
      if (!user || !matches) {
        const error = new Error("Email or password is incorrect.");
        error.status = 401;
        throw error;
      }
      const session = await createSession(db, user.id);
      response.append("Set-Cookie", sessionCookie(session.token, session.expires));
      response.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role } });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/auth/logout", async (request, response, next) => {
    try {
      const header = request.headers.cookie || "";
      const pair = header.split(";").map((part) => part.trim()).find((part) => part.startsWith("hf_session="));
      if (pair) {
        const token = decodeURIComponent(pair.slice("hf_session=".length));
        if (/^[a-f0-9]{64}$/.test(token)) {
          await db.query(`delete from sessions where token_hash = $1`, [hashToken(token)]);
        }
      }
      response.append("Set-Cookie", clearSessionCookie());
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/auth/me", async (request, response, next) => {
    try {
      const user = await userFromRequest(db, request);
      response.json({ user });
    } catch (error) {
      next(error);
    }
  });

  async function requireRole(request, response, roles, message) {
    const user = await userFromRequest(db, request);
    if (!user) {
      response.status(401).json({ error: message });
      return null;
    }
    if (!roles.includes(user.role)) {
      response.status(403).json({ error: "That account cannot do this." });
      return null;
    }
    return user;
  }

  app.get("/api/owner/listings", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["owner", "admin"], "Sign in as a hostel owner.");
      if (!user) return;
      const rows = await db.query(
        `select id, title, address, lat, lng, rent_amount, rent_currency, rent_period, description,
                facilities, vacancies, contact_phone, status, payment_status, paid_until, payment_reference
         from listings where owner_id = $1 order by updated_at desc`,
        [user.id],
      );
      const photos = await photosFor(db, rows.map((row) => row.id));
      response.json({
        listings: rows.map((row) => ({
          ...publicListing(row, photos.get(row.id) || []),
          paymentReference: row.payment_reference,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/owner/listings", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["owner", "admin"], "Sign in as a hostel owner.");
      if (!user) return;
      const input = parseBody(listingSchema, request.body);
      const id = randomUUID();
      await db.query(
        `insert into listings (
          id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
          vacancies, contact_phone, status, payment_status
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'published','pending')`,
        [
          id,
          user.id,
          input.title,
          input.address,
          input.lat,
          input.lng,
          input.rentAmount,
          input.description,
          input.facilities || "",
          input.vacancies ?? null,
          input.contactPhone,
        ],
      );
      await syncListingPoint(db, id);
      response.status(201).json({ id });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/owner/listings/:id", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["owner", "admin"], "Sign in as a hostel owner.");
      if (!user) return;
      const owned = await db.query(`select id from listings where id = $1 and owner_id = $2`, [request.params.id, user.id]);
      if (!owned[0]) {
        const error = new Error("You cannot change that listing.");
        error.status = 403;
        throw error;
      }
      const body = request.body || {};
      if (body.status === "unpublished" || body.status === "published") {
        await db.query(
          `update listings set status = $1, updated_at = now() where id = $2 and owner_id = $3`,
          [body.status, request.params.id, user.id],
        );
      }
      const fieldNames = ["title", "address", "lat", "lng", "rentAmount", "description", "facilities", "vacancies", "contactPhone"];
      const patchBody = {};
      for (const name of fieldNames) {
        if (Object.prototype.hasOwnProperty.call(body, name)) patchBody[name] = body[name];
      }
      if (Object.keys(patchBody).length > 0) {
        const patch = parseBody(listingPatchSchema, patchBody);
        const currentRows = await db.query(`select * from listings where id = $1 and owner_id = $2`, [request.params.id, user.id]);
        const current = currentRows[0];
        const merged = {
          title: patch.title ?? current.title,
          address: patch.address ?? current.address,
          lat: patch.lat === undefined ? Number(current.lat) : Number(patch.lat),
          lng: patch.lng === undefined ? Number(current.lng) : Number(patch.lng),
          rentAmount: patch.rentAmount === undefined ? Number(current.rent_amount) : Number(patch.rentAmount),
          description: patch.description ?? current.description,
          facilities: patch.facilities === undefined ? current.facilities || "" : patch.facilities,
          vacancies:
            patch.vacancies === undefined
              ? current.vacancies === null
                ? null
                : Number(current.vacancies)
              : patch.vacancies,
          contactPhone: patch.contactPhone ?? current.contact_phone,
        };
        const input = parseBody(listingSchema, merged);
        await db.query(
          `update listings set title=$1, address=$2, lat=$3, lng=$4, rent_amount=$5, description=$6,
             facilities=$7, vacancies=$8, contact_phone=$9, updated_at=now()
           where id=$10 and owner_id=$11`,
          [
            input.title,
            input.address,
            input.lat,
            input.lng,
            input.rentAmount,
            input.description,
            input.facilities || "",
            input.vacancies ?? null,
            input.contactPhone,
            request.params.id,
            user.id,
          ],
        );
        await syncListingPoint(db, request.params.id);
      }
      if (Object.prototype.hasOwnProperty.call(body, "paymentReference")) {
        const reference = String(body.paymentReference).trim().slice(0, 80);
        if (reference.length < 4) {
          const error = new Error("Enter the payment reference from your receipt.");
          error.status = 400;
          throw error;
        }
        const currentRows = await db.query(
          `select payment_status, paid_until from listings where id = $1 and owner_id = $2`,
          [request.params.id, user.id],
        );
        const current = currentRows[0];
        const active = current.payment_status === "paid" && current.paid_until && new Date(current.paid_until).getTime() > Date.now();
        if (active) {
          await db.query(
            `update listings set payment_reference = $1, updated_at = now() where id = $2 and owner_id = $3`,
            [reference, request.params.id, user.id],
          );
          await db.query(
            `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
             values ($1, $2, $3, 'paid', 'paid', $4)`,
            [randomUUID(), request.params.id, user.id, `Renewal requested ${reference}. Remaining days kept until confirmation.`],
          );
        } else {
          await db.query(
            `update listings set payment_reference = $1, payment_status = 'pending', updated_at = now() where id = $2 and owner_id = $3`,
            [reference, request.params.id, user.id],
          );
          await db.query(
            `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
             values ($1, $2, $3, $4, 'pending', $5)`,
            [randomUUID(), request.params.id, user.id, current.payment_status, `Owner submitted reference ${reference}`],
          );
        }
      }
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/owner/listings/:id/photos", upload.array("photos", 6), async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["owner", "admin"], "Sign in as a hostel owner.");
      if (!user) return;
      const owned = await db.query(`select id from listings where id = $1 and owner_id = $2`, [request.params.id, user.id]);
      if (!owned[0]) {
        const error = new Error("You cannot change that listing.");
        error.status = 403;
        throw error;
      }
      const files = request.files || [];
      if (files.length === 0) {
        const error = new Error("Choose a JPEG, PNG, or WebP image under 2 MB.");
        error.status = 400;
        throw error;
      }
      const saved = [];
      for (const file of files) {
        const kind = detectImage(file.buffer);
        const claimed = ALLOWED_IMAGES[file.mimetype];
        if (!kind || !claimed) {
          const error = new Error("Only JPEG, PNG, and WebP images are accepted.");
          error.status = 400;
          throw error;
        }
        const storedName = `${randomUUID()}.${kind}`;
        fs.writeFileSync(path.join(uploadDir, storedName), file.buffer);
        const id = randomUUID();
        await db.query(
          `insert into listing_photos (id, listing_id, stored_name) values ($1, $2, $3)`,
          [id, request.params.id, storedName],
        );
        saved.push(`/uploads/${storedName}`);
      }
      response.status(201).json({ photos: saved });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/listings/:id/payment", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["owner", "admin"], "Sign in as a hostel owner.");
      if (!user) return;
      if (user.role !== "admin") {
        const error = new Error("Only an administrator can confirm payment.");
        error.status = 403;
        throw error;
      }
      const action = request.body?.action;
      const rows = await db.query(`select payment_status, paid_until from listings where id = $1`, [request.params.id]);
      if (!rows[0]) {
        const error = new Error("Listing not found.");
        error.status = 404;
        throw error;
      }
      const active = rows[0].payment_status === "paid" && rows[0].paid_until && new Date(rows[0].paid_until).getTime() > Date.now();
      if (action === "confirm") {
        await db.query(
          `update listings
             set payment_status = 'paid',
                 paid_until = case
                   when payment_status = 'paid' and paid_until > now() then paid_until + interval '30 days'
                   else now() + interval '30 days'
                 end,
                 updated_at = now()
           where id = $1`,
          [request.params.id],
        );
        await db.query(
          `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
           values ($1, $2, $3, $4, 'paid', 'Administrator confirmed one month')`,
          [randomUUID(), request.params.id, user.id, rows[0].payment_status],
        );
      } else if (action === "reject") {
        if (active) {
          await db.query(`update listings set payment_reference = null, updated_at = now() where id = $1`, [request.params.id]);
        } else {
          await db.query(
            `update listings set payment_status = 'failed', paid_until = null, updated_at = now() where id = $1`,
            [request.params.id],
          );
        }
        await db.query(
          `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
           values ($1, $2, $3, $4, $5, 'Administrator rejected the payment')`,
          [randomUUID(), request.params.id, user.id, rows[0].payment_status, active ? "paid" : "failed"],
        );
      } else {
        const error = new Error("Use confirm or reject.");
        error.status = 400;
        throw error;
      }
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/listings", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["admin"], "Sign in as an administrator.");
      if (!user) return;
      const rows = await db.query(
        `select l.id, l.title, l.address, l.payment_status, l.payment_reference, l.paid_until, l.status, u.email as owner_email
         from listings l
         left join users u on u.id = l.owner_id
         where l.payment_status <> 'paid'
            or (l.payment_reference is not null and l.payment_reference <> '')
         order by l.updated_at desc
         limit 100`,
      );
      response.json({
        listings: rows.map((row) => ({
          id: row.id,
          title: row.title,
          address: row.address,
          paymentStatus: row.payment_status,
          paymentReference: row.payment_reference,
          paidUntil: row.paid_until ? new Date(row.paid_until).toISOString() : null,
          status: row.status,
          ownerEmail: row.owner_email,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/universities", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["admin"], "Sign in as an administrator.");
      if (!user) return;
      const rows = await db.query(`select id, name, city, active from universities order by city, name`);
      response.json({
        universities: rows.map((row) => ({ id: row.id, name: row.name, city: row.city, active: row.active })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/universities/:id", async (request, response, next) => {
    try {
      const user = await requireRole(request, response, ["admin"], "Sign in as an administrator.");
      if (!user) return;
      if (typeof request.body?.active !== "boolean") {
        const error = new Error("Say whether the university is active.");
        error.status = 400;
        throw error;
      }
      const rows = await db.query(
        `update universities set active = $1 where id = $2 returning id`,
        [request.body.active, request.params.id],
      );
      if (!rows[0]) {
        const error = new Error("University not found.");
        error.status = 404;
        throw error;
      }
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  async function requireStudent(request, response) {
    return requireRole(request, response, ["student"], "Sign in as a student.");
  }

  app.get("/api/student/shortlist", async (request, response, next) => {
    try {
      const user = await requireStudent(request, response);
      if (!user) return;
      const rows = await db.query(
        `select l.id, l.title, l.rent_amount, l.rent_currency, l.rent_period, l.address
         from shortlist s
         join listings l on l.id = s.listing_id
         where s.user_id = $1
           and l.status = 'published' and l.payment_status = 'paid' and l.paid_until > now()
         order by s.created_at desc`,
        [user.id],
      );
      response.json({
        listings: rows.map((row) => ({
          id: row.id,
          title: row.title,
          rentAmount: Number(row.rent_amount),
          rentCurrency: row.rent_currency,
          rentPeriod: row.rent_period,
          address: row.address,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/student/shortlist", async (request, response, next) => {
    try {
      const user = await requireStudent(request, response);
      if (!user) return;
      const listingId = String(request.body?.listingId || "");
      const visible = await db.query(
        `select id from listings where id = $1 and status = 'published' and payment_status = 'paid' and paid_until > now()`,
        [listingId],
      );
      if (!visible[0]) {
        const error = new Error("That listing is not available.");
        error.status = 404;
        throw error;
      }
      await db.query(
        `insert into shortlist (user_id, listing_id) values ($1, $2) on conflict do nothing`,
        [user.id, listingId],
      );
      response.status(201).json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/student/shortlist/:listingId", async (request, response, next) => {
    try {
      const user = await requireStudent(request, response);
      if (!user) return;
      await db.query(`delete from shortlist where user_id = $1 and listing_id = $2`, [user.id, request.params.listingId]);
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.use("/uploads", (request, response, next) => {
    const name = path.basename(request.path);
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name)) {
      response.status(404).json({ error: "Image not found." });
      return;
    }
    const file = path.join(uploadDir, name);
    if (!file.startsWith(uploadDir) || !fs.existsSync(file)) {
      response.status(404).json({ error: "Image not found." });
      return;
    }
    response.sendFile(file);
  });

  const distIndex = path.join(root, "dist", "index.html");
  if (process.env.NODE_ENV !== "test" && fs.existsSync(distIndex)) {
    const dist = path.join(root, "dist");
    app.use(express.static(dist));
    app.get("*", (request, response, next) => {
      if (request.path.startsWith("/api/") || request.path.startsWith("/uploads/")) return next();
      response.sendFile(path.join(dist, "index.html"));
    });
  }

  app.use((error, _request, response, _next) => {
    if (error instanceof multer.MulterError) {
      response.status(400).json({ error: "Each image must be under 2 MB. You can add up to 6." });
      return;
    }
    sendError(response, error);
  });

  app.locals.db = db;
  app.close = () => db.close();
  return app;
}

export { distanceKm };
