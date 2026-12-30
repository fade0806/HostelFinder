import { randomUUID } from "node:crypto";
import {
  MAX_LISTINGS_PER_OWNER,
  MAX_PHOTOS,
  MONTHLY_FEE_PKR,
  MOVE_RESET_KM,
  SAMPLES,
  UNIVERSITIES,
  splitFacilities,
  type Audience,
} from "./catalog";
import { distanceKm, offsetKm, round1 } from "./geo";
import { decodeJpegDataUrl } from "./photo";
import {
  parseListing,
  parseListingId,
  parsePhone,
  parseReference,
  parseReport,
  parseSearch,
  safePhotoSrc,
  type ListingInput,
} from "./validate";

export type Queryable = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
};

export type PublicHostel = {
  id: string;
  title: string;
  address: string;
  lat: number;
  lng: number;
  rentAmount: number;
  rentCurrency: "PKR";
  rentPeriod: "month";
  description: string;
  facilities: string[];
  vacancies: number | null;
  contactPhone: string;
  audience: Audience;
  distanceKm: number | null;
  photos: string[];
  updatedAt: string | null;
  sample: boolean;
};

export type OwnerListing = PublicHostel & {
  status: "published" | "unpublished" | "removed";
  paymentStatus: "pending" | "paid" | "failed";
  paymentReference: string | null;
  paidUntil: string | null;
};

type ListingRow = {
  id: string;
  owner_id: string | null;
  title: string;
  address: string;
  lat: number | string;
  lng: number | string;
  rent_amount: number | string;
  description: string;
  facilities: string;
  vacancies: number | string | null;
  contact_phone: string;
  audience: Audience;
  status: "published" | "unpublished" | "removed";
  payment_status: "pending" | "paid" | "failed";
  payment_reference: string | null;
  paid_until: string | Date | null;
  updated_at: string | Date | null;
  is_sample?: boolean;
};

const PUBLIC_WHERE = `status = 'published' and payment_status = 'paid' and paid_until > now() and is_sample = false`;

function visibleWhere(includeSamples: boolean) {
  return includeSamples
    ? `status = 'published' and payment_status = 'paid' and paid_until > now()`
    : PUBLIC_WHERE;
}

export function publicWhereSql() {
  return PUBLIC_WHERE;
}

function num(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function iso(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function toPublic(row: ListingRow, photos: string[], distance: number | null): PublicHostel {
  return {
    id: row.id,
    title: row.title,
    address: row.address,
    lat: num(row.lat) ?? 0,
    lng: num(row.lng) ?? 0,
    rentAmount: num(row.rent_amount) ?? 0,
    rentCurrency: "PKR",
    rentPeriod: "month",
    description: row.description,
    facilities: splitFacilities(row.facilities || ""),
    vacancies: num(row.vacancies),
    contactPhone: row.contact_phone,
    audience: row.audience,
    distanceKm: distance === null ? null : round1(distance),
    photos: photos.map(safePhotoSrc),
    updatedAt: iso(row.updated_at),
    sample: row.is_sample === true,
  };
}

function toOwner(row: ListingRow, photos: string[]): OwnerListing {
  return {
    ...toPublic(row, photos, null),
    status: row.status,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference,
    paidUntil: iso(row.paid_until),
  };
}

async function photosFor(sql: Queryable, ids: string[]) {
  const grouped = new Map<string, string[]>();
  if (ids.length === 0) return grouped;
  const params = ids.map((_, index) => `$${index + 1}`).join(", ");
  const rows = await sql.query<{ listing_id: string; src: string }>(
    `select listing_id, src from listing_photos where listing_id in (${params}) order by created_at`,
    ids,
  );
  for (const row of rows) {
    const list = grouped.get(row.listing_id) ?? [];
    list.push(row.src);
    grouped.set(row.listing_id, list);
  }
  return grouped;
}

let seedPromise: Promise<void> | null = null;

export function ensureSeed(sql: Queryable) {
  seedPromise ??= seed(sql).catch((error) => {
    seedPromise = null;
    throw error;
  });
  return seedPromise;
}

async function seed(sql: Queryable) {
  for (const campus of UNIVERSITIES) {
    await sql.query(
      `insert into universities (id, name, city, lat, lng, active)
       values ($1, $2, $3, $4, $5, true)
       on conflict (id) do update set
         name = excluded.name,
         city = excluded.city,
         lat = excluded.lat,
         lng = excluded.lng`,
      [campus.id, campus.name, campus.city, campus.lat, campus.lng],
    );
  }
  for (const sample of SAMPLES) {
    const campus = UNIVERSITIES.find((item) => item.id === sample.universityId);
    if (!campus) continue;
    const point = offsetKm(campus.lat, campus.lng, sample.northKm, sample.eastKm);
    await sql.query(
      `insert into listings (
         id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
         vacancies, contact_phone, audience, status, payment_status, paid_until, is_sample
       ) values (
         $1, null, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'published', $12,
         case when $13::boolean then now() + interval '30 days' else null end,
         true
       )
       on conflict (id) do nothing`,
      [
        sample.id,
        sample.title,
        sample.address,
        point.lat,
        point.lng,
        sample.rent,
        sample.description,
        sample.facilities,
        sample.vacancies,
        sample.phone,
        sample.audience,
        sample.paid ? "paid" : "pending",
        sample.paid,
      ],
    );
    await sql.query(
      `insert into listing_photos (id, listing_id, src)
       values ($1, $2, $3)
       on conflict (id) do nothing`,
      [`${sample.id}-photo`, sample.id, sample.photo],
    );
  }
}

export async function listUniversities(sql: Queryable) {
  await ensureSeed(sql);
  const rows = await sql.query<{ id: string; name: string; city: "Islamabad" | "Rawalpindi"; lat: number; lng: number }>(
    `select id, name, city, lat, lng from universities where active = true order by city, name`,
  );
  return {
    ok: true as const,
    universities: rows.map((row) => ({
      id: row.id,
      name: row.name,
      city: row.city,
      lat: Number(row.lat),
      lng: Number(row.lng),
    })),
    feePkr: MONTHLY_FEE_PKR,
  };
}

function audienceOk(wanted: "all" | "boys" | "girls", actual: Audience) {
  if (wanted === "all") return true;
  return actual === wanted || actual === "any";
}

export async function searchHostels(sql: Queryable, input: unknown) {
  const parsed = parseSearch(input);
  if (!parsed.ok) return parsed;
  await ensureSeed(sql);
  const campuses = await sql.query<{ id: string; name: string; city: string; lat: number; lng: number }>(
    `select id, name, city, lat, lng from universities where id = $1 and active = true`,
    [parsed.data.universityId],
  );
  const campus = campuses[0];
  if (!campus) return { ok: false as const, error: "Select a university from the list." };

  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at, is_sample
     from listings
     where ${visibleWhere(parsed.data.includeSamples)}`,
  );
  const campusLat = Number(campus.lat);
  const campusLng = Number(campus.lng);
  const needle = parsed.data.q.toLowerCase();
  let matched = rows
    .map((row) => {
      const lat = Number(row.lat);
      const lng = Number(row.lng);
      const km = distanceKm(campusLat, campusLng, lat, lng);
      return { row, km };
    })
    .filter(({ row, km }) => {
      if (km > parsed.data.radiusKm + 0.05) return false;
      if (!audienceOk(parsed.data.audience, row.audience)) return false;
      const rent = Number(row.rent_amount);
      if (parsed.data.maxRent !== null && rent > parsed.data.maxRent) return false;
      const vacancies = row.vacancies === null ? null : Number(row.vacancies);
      if (parsed.data.openOnly && !(vacancies !== null && vacancies > 0)) return false;
      if (parsed.data.facility && !splitFacilities(row.facilities).includes(parsed.data.facility)) return false;
      if (needle) {
        const hay = `${row.title} ${row.address} ${row.description}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

  matched.sort((a, b) => {
    if (parsed.data.sort === "rent") return Number(a.row.rent_amount) - Number(b.row.rent_amount);
    if (parsed.data.sort === "vacancies") return Number(b.row.vacancies ?? -1) - Number(a.row.vacancies ?? -1);
    return a.km - b.km;
  });
  const capped = matched.length > 50;
  matched = matched.slice(0, 50);
  const photos = await photosFor(
    sql,
    matched.map((item) => item.row.id),
  );
  return {
    ok: true as const,
    university: {
      id: campus.id,
      name: campus.name,
      city: campus.city,
      lat: campusLat,
      lng: campusLng,
    },
    radiusKm: parsed.data.radiusKm,
    feePkr: MONTHLY_FEE_PKR,
    capped,
    hostels: matched.map((item) => toPublic(item.row, photos.get(item.row.id) ?? [], item.km)),
  };
}

export async function getHostel(sql: Queryable, idInput: unknown, universityId?: unknown, includeSamples = false) {
  const id = parseListingId(idInput);
  if (!id) return { ok: false as const, error: "That listing is not available." };
  await ensureSeed(sql);
  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at, is_sample
     from listings
     where id = $1 and ${visibleWhere(includeSamples)}`,
    [id],
  );
  const row = rows[0];
  if (!row) return { ok: false as const, error: "That listing is not available." };
  let distance: number | null = null;
  let university: { id: string; name: string; lat: number; lng: number } | null = null;
  if (typeof universityId === "string" && /^[a-z0-9-]{2,40}$/.test(universityId)) {
    const campuses = await sql.query<{ id: string; name: string; lat: number; lng: number }>(
      `select id, name, lat, lng from universities where id = $1 and active = true`,
      [universityId],
    );
    if (campuses[0]) {
      university = {
        id: campuses[0].id,
        name: campuses[0].name,
        lat: Number(campuses[0].lat),
        lng: Number(campuses[0].lng),
      };
      distance = distanceKm(university.lat, university.lng, Number(row.lat), Number(row.lng));
    }
  }
  const photos = await photosFor(sql, [row.id]);
  return {
    ok: true as const,
    hostel: toPublic(row, photos.get(row.id) ?? [], distance),
    university,
  };
}

export async function getHostelsByIds(sql: Queryable, idsInput: unknown, includeSamples = false) {
  if (!Array.isArray(idsInput) || idsInput.length > 12) {
    return { ok: false as const, error: "Save up to 12 listings." };
  }
  const ids = [...new Set(idsInput.map(parseListingId).filter((id): id is string => Boolean(id)))];
  await ensureSeed(sql);
  if (ids.length === 0) return { ok: true as const, hostels: [] as PublicHostel[] };
  const params = ids.map((_, index) => `$${index + 1}`).join(", ");
  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at, is_sample
     from listings
     where id in (${params}) and ${visibleWhere(includeSamples)}`,
    ids,
  );
  const photos = await photosFor(
    sql,
    rows.map((row) => row.id),
  );
  const byId = new Map(rows.map((row) => [row.id, row]));
  const hostels = ids
    .map((id) => byId.get(id))
    .filter((row): row is ListingRow => Boolean(row))
    .map((row) => toPublic(row, photos.get(row.id) ?? [], null));
  return { ok: true as const, hostels };
}

async function isReviewer(sql: Queryable, userId: string) {
  const rows = await sql.query<{ user_id: string }>(`select user_id from reviewer where id = 1`);
  return rows[0]?.user_id === userId;
}

export async function reviewerState(sql: Queryable, userId: string) {
  const rows = await sql.query<{ user_id: string }>(`select user_id from reviewer where id = 1`);
  const profile = await sql.query<{ phone: string }>(`select phone from profiles where user_id = $1`, [userId]);
  return {
    ok: true as const,
    isReviewer: rows[0]?.user_id === userId,
    reviewerExists: Boolean(rows[0]),
    phone: profile[0]?.phone ?? "",
    feePkr: MONTHLY_FEE_PKR,
  };
}

export async function savePhone(sql: Queryable, userId: string, phoneInput: unknown) {
  const parsed = parsePhone(phoneInput);
  if (!parsed.ok) return parsed;
  await sql.query(
    `insert into profiles (user_id, phone) values ($1, $2)
     on conflict (user_id) do update set phone = excluded.phone`,
    [userId, parsed.phone],
  );
  return { ok: true as const };
}

export async function consumeRate(sql: Queryable, key: string, max: number, windowMs: number) {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs).toISOString();
  const rows = await sql.query<{ hits: number }>(
    `insert into rate_buckets (key, window_start, hits)
     values ($1, $2::timestamptz, 1)
     on conflict (key) do update set
       window_start = excluded.window_start,
       hits = case
         when rate_buckets.window_start = excluded.window_start then rate_buckets.hits + 1
         else 1
       end
     returning hits`,
    [key.slice(0, 160), windowStart],
  );
  return Number(rows[0]?.hits ?? 1) > max;
}

export async function claimReviewer(sql: Queryable, userId: string, phoneInput: unknown) {
  const parsed = parsePhone(phoneInput);
  if (!parsed.ok) return parsed;
  const owned = await sql.query<{ count: number }>(
    `select count(*)::int as count from listings where owner_id = $1`,
    [userId],
  );
  if (Number(owned[0]?.count ?? 0) > 0) {
    return { ok: false as const, error: "An account with listings cannot become the reviewer." };
  }
  await savePhone(sql, userId, parsed.phone);
  await sql.query(
    `insert into reviewer (id, user_id) values (1, $1) on conflict (id) do nothing`,
    [userId],
  );
  const rows = await sql.query<{ user_id: string }>(`select user_id from reviewer where id = 1`);
  if (rows[0]?.user_id !== userId) {
    return { ok: false as const, error: "A reviewer is already appointed. That seat cannot be taken twice." };
  }
  await sql.query(
    `insert into reviewer_events (id, actor_id, action, note) values ($1, $2, 'claim', 'Review seat claimed')`,
    [randomUUID(), userId],
  );
  return { ok: true as const };
}

export async function ownerListings(sql: Queryable, userId: string) {
  await ensureSeed(sql);
  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at
     from listings
     where owner_id = $1
     order by updated_at desc`,
    [userId],
  );
  const photos = await photosFor(
    sql,
    rows.map((row) => row.id),
  );
  const state = await reviewerState(sql, userId);
  return {
    ok: true as const,
    listings: rows.map((row) => toOwner(row, photos.get(row.id) ?? [])),
    isReviewer: state.isReviewer,
    reviewerExists: state.reviewerExists,
    phone: state.phone,
    feePkr: MONTHLY_FEE_PKR,
    universities: UNIVERSITIES.map((campus) => ({ id: campus.id, name: campus.name, city: campus.city })),
  };
}

async function ownedRow(sql: Queryable, userId: string, id: string) {
  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at
     from listings
     where id = $1 and owner_id = $2`,
    [id, userId],
  );
  return rows[0] ?? null;
}

export async function createListing(sql: Queryable, userId: string, body: unknown) {
  const parsed = parseListing(body);
  if (!parsed.ok) return parsed;
  const reviewer = await sql.query<{ user_id: string }>(`select user_id from reviewer where id = 1`);
  if (reviewer[0]?.user_id === userId) {
    return { ok: false as const, error: "The administrator account cannot post a listing. Use a separate owner account." };
  }
  await sql.query(`alter table profiles add column if not exists role text not null default 'student'`);
  const profile = await sql.query<{ role: string }>(`select role from profiles where user_id = $1`, [userId]);
  if (profile[0]?.role === "student") {
    return { ok: false as const, error: "Only a hostel owner can create a listing." };
  }
  const countRows = await sql.query<{ count: number }>(
    `select count(*)::int as count from listings where owner_id = $1`,
    [userId],
  );
  if (Number(countRows[0]?.count ?? 0) >= MAX_LISTINGS_PER_OWNER) {
    return { ok: false as const, error: `An owner can post at most ${MAX_LISTINGS_PER_OWNER} listings.` };
  }
  const id = randomUUID();
  const input = parsed.data;
  await sql.query(
    `insert into listings (
       id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
       vacancies, contact_phone, audience, status, payment_status
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'unpublished','pending')`,
    [
      id,
      userId,
      input.title,
      input.address,
      input.lat,
      input.lng,
      input.rentAmount,
      input.description,
      input.facilities.join(", "),
      input.vacancies,
      input.contactPhone,
      input.audience,
    ],
  );
  return {
    ok: true as const,
    id,
    notice: "Saved as a draft. Students cannot see it until an administrator confirms the fee.",
  };
}

function mergeListing(current: ListingRow, patch: Record<string, unknown>): ListingInput {
  return {
    title: patch.title !== undefined ? String(patch.title) : current.title,
    address: patch.address !== undefined ? String(patch.address) : current.address,
    lat: patch.lat !== undefined ? Number(patch.lat) : Number(current.lat),
    lng: patch.lng !== undefined ? Number(patch.lng) : Number(current.lng),
    rentAmount: patch.rentAmount !== undefined ? Number(patch.rentAmount) : Number(current.rent_amount),
    description: patch.description !== undefined ? String(patch.description) : current.description,
    facilities: (patch.facilities !== undefined
      ? patch.facilities
      : splitFacilities(current.facilities)) as ListingInput["facilities"],
    vacancies:
      patch.vacancies !== undefined
        ? patch.vacancies === null || patch.vacancies === ""
          ? null
          : Number(patch.vacancies)
        : current.vacancies === null
          ? null
          : Number(current.vacancies),
    contactPhone: patch.contactPhone !== undefined ? String(patch.contactPhone) : current.contact_phone,
    audience: (patch.audience !== undefined ? patch.audience : current.audience) as Audience,
  };
}

export async function updateListing(sql: Queryable, userId: string, idInput: unknown, body: unknown) {
  const id = parseListingId(idInput);
  if (!id) return { ok: false as const, error: "You cannot change that listing." };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false as const, error: "Nothing to update." };
  }
  const patch = body as Record<string, unknown>;
  const current = await ownedRow(sql, userId, id);
  if (!current) return { ok: false as const, error: "You cannot change that listing." };
  if (current.status === "removed") {
    return { ok: false as const, error: "This listing was removed after a report and cannot be published again." };
  }

  let notice = "Saved.";
  if (patch.status === "published" || patch.status === "unpublished") {
    await sql.query(
      `update listings set status = $1, updated_at = now() where id = $2 and owner_id = $3`,
      [patch.status, id, userId],
    );
    notice = patch.status === "published" ? "Published to your dashboard. Search still requires a confirmed fee." : "Unpublished.";
  }

  const contentKeys = ["title", "address", "lat", "lng", "rentAmount", "description", "facilities", "vacancies", "contactPhone", "audience"];
  if (contentKeys.some((key) => patch[key] !== undefined)) {
    const merged = parseListing(mergeListing(current, patch));
    if (!merged.ok) return merged;
    const moved = distanceKm(Number(current.lat), Number(current.lng), merged.data.lat, merged.data.lng);
    const resetPayment = current.payment_status === "paid" && moved > MOVE_RESET_KM;
    await sql.query(
      `update listings set
         title = $1, address = $2, lat = $3, lng = $4, rent_amount = $5, description = $6,
         facilities = $7, vacancies = $8, contact_phone = $9, audience = $10, updated_at = now(),
         payment_status = case when $11::boolean then 'pending' else payment_status end,
         paid_until = case when $11::boolean then null else paid_until end
       where id = $12 and owner_id = $13`,
      [
        merged.data.title,
        merged.data.address,
        merged.data.lat,
        merged.data.lng,
        merged.data.rentAmount,
        merged.data.description,
        merged.data.facilities.join(", "),
        merged.data.vacancies,
        merged.data.contactPhone,
        merged.data.audience,
        resetPayment,
        id,
        userId,
      ],
    );
    if (resetPayment) {
      await sql.query(
        `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
         values ($1, $2, $3, 'paid', 'pending', 'Pin moved more than 200 m, so the fee must be confirmed again')`,
        [randomUUID(), id, userId],
      );
      notice = "Saved. The pin moved more than 200 m, so the listing left public search until the fee is confirmed again.";
    }
  }

  if (patch.paymentReference !== undefined) {
    const reference = parseReference(patch.paymentReference);
    if (!reference.ok) return reference;
    await sql.query(
      `update listings set payment_reference = $1, updated_at = now()
       where id = $2 and owner_id = $3`,
      [reference.reference, id, userId],
    );
    await sql.query(
      `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
       values ($1, $2, $3, 'pending', 'pending', $4)`,
      [randomUUID(), id, userId, `Owner submitted reference ${reference.reference}`],
    );
    notice = "Reference saved. An administrator must confirm it. An owner cannot mark the fee paid.";
  }

  return { ok: true as const, notice };
}

export async function addPhoto(sql: Queryable, userId: string, idInput: unknown, dataUrl: unknown) {
  const id = parseListingId(idInput);
  if (!id) return { ok: false as const, error: "You cannot change that listing." };
  const owned = await ownedRow(sql, userId, id);
  if (!owned) return { ok: false as const, error: "You cannot change that listing." };
  const decoded = decodeJpegDataUrl(dataUrl);
  if (!decoded.ok) return decoded;
  const countRows = await sql.query<{ count: number }>(
    `select count(*)::int as count from listing_photos where listing_id = $1`,
    [id],
  );
  if (Number(countRows[0]?.count ?? 0) >= MAX_PHOTOS) {
    return { ok: false as const, error: `A listing can have ${MAX_PHOTOS} photos.` };
  }
  const photoId = randomUUID();
  await sql.query(`insert into listing_photos (id, listing_id, src) values ($1, $2, $3)`, [
    photoId,
    id,
    decoded.dataUrl,
  ]);
  return { ok: true as const, id: photoId };
}

export async function removePhoto(sql: Queryable, userId: string, listingIdInput: unknown, photoIdInput: unknown) {
  const listingId = parseListingId(listingIdInput);
  const photoId = parseListingId(photoIdInput);
  if (!listingId || !photoId) return { ok: false as const, error: "You cannot change that listing." };
  const removed = await sql.query<{ id: string }>(
    `delete from listing_photos
     where id = $1
       and listing_id = $2
       and listing_id in (select id from listings where id = $2 and owner_id = $3)
     returning id`,
    [photoId, listingId, userId],
  );
  if (!removed[0]) return { ok: false as const, error: "You cannot change that listing." };
  return { ok: true as const };
}

export async function reviewQueue(sql: Queryable, userId: string) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can open this desk." };
  }
  const rows = await sql.query<
    ListingRow & { owner_name: string | null; owner_email: string | null }
  >(
    `select l.id, l.owner_id, l.title, l.address, l.lat, l.lng, l.rent_amount, l.description, l.facilities,
            l.vacancies, l.contact_phone, l.audience, l.status, l.payment_status, l.payment_reference, l.paid_until,
            u.name as owner_name, u.email as owner_email
     from listings l
     left join "user" u on u.id = l.owner_id
     where l.payment_status = 'pending' and l.owner_id is not null
     order by l.updated_at desc
     limit 100`,
  );
  return {
    ok: true as const,
    listings: rows.map((row) => ({
      ...toOwner(row, []),
      ownerName: row.owner_name,
      ownerEmail: row.owner_email,
    })),
  };
}

export async function decidePayment(sql: Queryable, userId: string, idInput: unknown, actionInput: unknown) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can confirm payment." };
  }
  const id = parseListingId(idInput);
  if (!id || id.startsWith("sample-")) return { ok: false as const, error: "Listing not found." };
  const action = actionInput === "confirm" || actionInput === "reject" ? actionInput : null;
  if (!action) return { ok: false as const, error: "Use confirm or reject." };
  const rows = await sql.query<ListingRow>(
    `select id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
            vacancies, contact_phone, audience, status, payment_status, payment_reference, paid_until, updated_at
     from listings where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row || !row.owner_id) return { ok: false as const, error: "Listing not found." };
  if (row.status === "removed") {
    return { ok: false as const, error: "This listing was removed and cannot be confirmed." };
  }
  if (row.owner_id === userId) {
    return { ok: false as const, error: "You cannot decide payment on your own listing. Use a different owner account." };
  }
  if (action === "confirm") {
    const reference = String(row.payment_reference ?? "").trim();
    if (reference.length < 4) return { ok: false as const, error: "This listing has no receipt reference yet." };
    await sql.query(
      `update listings
       set payment_status = 'paid',
           status = 'published',
           paid_until = case
             when payment_status = 'paid' and paid_until > now() then paid_until + interval '30 days'
             else now() + interval '30 days'
           end,
           updated_at = now()
       where id = $1 and owner_id = $2`,
      [id, row.owner_id],
    );
    await sql.query(
      `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
       values ($1, $2, $3, $4, 'paid', $5)`,
      [randomUUID(), id, userId, row.payment_status, `Reviewer confirmed ${MONTHLY_FEE_PKR} PKR for 30 days`],
    );
    return { ok: true as const, notice: "Confirmed for 30 days." };
  }
  await sql.query(
    `update listings
     set payment_status = 'failed', paid_until = null, updated_at = now()
     where id = $1 and owner_id = $2`,
    [id, row.owner_id],
  );
  await sql.query(
    `insert into payment_events (id, listing_id, actor_id, from_status, to_status, note)
     values ($1, $2, $3, $4, 'failed', 'Reviewer rejected the payment')`,
    [randomUUID(), id, userId, row.payment_status],
  );
  return { ok: true as const, notice: "Rejected. The listing stays out of search." };
}

export async function fileReport(sql: Queryable, listingIdInput: unknown, body: unknown) {
  const id = parseListingId(listingIdInput);
  if (!id || id.startsWith("sample-")) return { ok: false as const, error: "That listing is not available." };
  const parsed = parseReport(body);
  if (!parsed.ok) return parsed;
  const rows = await sql.query<{ id: string }>(
    `select id from listings where id = $1 and ${PUBLIC_WHERE}`,
    [id],
  );
  if (!rows[0]) return { ok: false as const, error: "That listing is not available." };
  if (parsed.data.email) {
    const open = await sql.query<{ id: string }>(
      `select id from listing_reports
       where listing_id = $1 and status = 'open' and reporter_email = $2`,
      [id, parsed.data.email],
    );
    if (open[0]) return { ok: false as const, error: "You already have an open report on this listing." };
  }
  await sql.query(
    `insert into listing_reports (id, listing_id, reason, details, reporter_email)
     values ($1, $2, $3, $4, $5)`,
    [randomUUID(), id, parsed.data.reason, parsed.data.details, parsed.data.email],
  );
  return { ok: true as const, notice: "Report received. The reviewer will read it." };
}

export async function openReports(sql: Queryable, userId: string) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can open this desk." };
  }
  const rows = await sql.query<{
    id: string;
    listing_id: string;
    reason: string;
    details: string;
    reporter_email: string | null;
    title: string;
  }>(
    `select r.id, r.listing_id, r.reason, r.details, r.reporter_email, l.title
     from listing_reports r
     join listings l on l.id = r.listing_id
     where r.status = 'open'
     order by r.created_at
     limit 100`,
  );
  return { ok: true as const, reports: rows };
}

export async function decideReport(sql: Queryable, userId: string, reportIdInput: unknown, actionInput: unknown) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can decide a report." };
  }
  const id = parseListingId(reportIdInput);
  if (!id) return { ok: false as const, error: "That report is already closed." };
  const action = actionInput === "uphold" || actionInput === "dismiss" ? actionInput : null;
  if (!action) return { ok: false as const, error: "Use uphold or dismiss." };
  const rows = await sql.query<{ id: string; listing_id: string; status: string; reason: string }>(
    `select id, listing_id, status, reason from listing_reports where id = $1`,
    [id],
  );
  const report = rows[0];
  if (!report || report.status !== "open") return { ok: false as const, error: "That report is already closed." };
  if (action === "uphold") {
    await sql.query(
      `update listings
       set status = 'removed', takedown_reason = $1, updated_at = now()
       where id = $2`,
      [report.reason, report.listing_id],
    );
    await sql.query(
      `update listing_reports
       set status = 'upheld', decided_by = $1, decided_at = now()
       where listing_id = $2 and status = 'open'`,
      [userId, report.listing_id],
    );
    await sql.query(
      `insert into reviewer_events (id, actor_id, action, note) values ($1, $2, 'takedown', $3)`,
      [randomUUID(), userId, `Removed listing ${report.listing_id}`],
    );
    return { ok: true as const, notice: "Listing removed from search." };
  }
  await sql.query(
    `update listing_reports
     set status = 'dismissed', decided_by = $1, decided_at = now()
     where id = $2 and status = 'open'`,
    [userId, id],
  );
  return { ok: true as const, notice: "Report dismissed. The listing stays public." };
}

export async function transferReviewer(sql: Queryable, userId: string, emailInput: unknown) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can transfer the seat." };
  }
  const email = String(emailInput ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter the email of an existing account." };
  }
  const users = await sql.query<{ id: string }>(`select id from "user" where lower(email) = $1`, [email]);
  const next = users[0]?.id;
  if (!next) return { ok: false as const, error: "No account uses that email." };
  if (next === userId) return { ok: false as const, error: "Choose a different account." };
  const owned = await sql.query<{ count: number }>(
    `select count(*)::int as count from listings where owner_id = $1`,
    [next],
  );
  if (Number(owned[0]?.count ?? 0) > 0) {
    return { ok: false as const, error: "That account already has listings. The reviewer cannot also advertise." };
  }
  const updated = await sql.query<{ user_id: string }>(
    `update reviewer set user_id = $1 where id = 1 and user_id = $2 returning user_id`,
    [next, userId],
  );
  if (!updated[0]) return { ok: false as const, error: "The review seat changed. Refresh and try again." };
  await sql.query(
    `insert into reviewer_events (id, actor_id, action, note) values ($1, $2, 'transfer', $3)`,
    [randomUUID(), userId, `Seat moved to ${email}`],
  );
  return { ok: true as const, notice: "The review seat now belongs to that account." };
}

export async function saveRole(sql: Queryable, userId: string, roleInput: unknown, phoneInput: unknown) {
  const role = roleInput === "owner" || roleInput === "admin" || roleInput === "student" ? roleInput : null;
  if (!role) return { ok: false as const, error: "Choose student, owner, or administrator." };
  await sql.query(`alter table profiles add column if not exists role text not null default 'student'`);
  const phone = parsePhone(phoneInput);
  const storedPhone = phone.ok ? phone.phone : "";
  await sql.query(
    `insert into profiles (user_id, phone, role) values ($1, $2, $3)
     on conflict (user_id) do update set role = excluded.role, phone = case when excluded.phone = '' then profiles.phone else excluded.phone end`,
    [userId, storedPhone, role],
  );
  if (role === "admin") {
    const claim = await claimReviewer(sql, userId, phone.ok ? phone.phone : "03001234567");
    if (!claim.ok && claim.error.includes("already appointed")) {
      const mine = await isReviewer(sql, userId);
      if (!mine) return { ok: false as const, error: "An administrator already exists." };
    } else if (!claim.ok) {
      return claim;
    }
  }
  return accountState(sql, userId);
}

export async function accountState(sql: Queryable, userId: string) {
  await sql.query(`alter table profiles add column if not exists role text not null default 'student'`);
  const rows = await sql.query<{ name: string; email: string; role: string | null; phone: string | null }>(
    `select u.name, u.email, p.role, p.phone
     from "user" u
     left join profiles p on p.user_id = u.id
     where u.id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return { ok: false as const, error: "Account not found." };
  const reviewer = await isReviewer(sql, userId);
  const role = reviewer ? "admin" : row.role === "owner" || row.role === "admin" ? row.role : "student";
  return {
    ok: true as const,
    name: row.name,
    email: row.email,
    phone: row.phone ?? "",
    role: role as "student" | "owner" | "admin",
    isReviewer: reviewer,
  };
}

export async function deleteOwnListing(sql: Queryable, userId: string, idInput: unknown) {
  const id = parseListingId(idInput);
  if (!id || id.startsWith("sample-")) return { ok: false as const, error: "You cannot change that listing." };
  const removed = await sql.query<{ id: string }>(
    `delete from listings where id = $1 and owner_id = $2 returning id`,
    [id, userId],
  );
  if (!removed[0]) return { ok: false as const, error: "You cannot change that listing." };
  return { ok: true as const };
}

export async function deleteAccount(sql: Queryable, userId: string) {
  if (await isReviewer(sql, userId)) {
    return { ok: false as const, error: "Transfer the review seat to another account before deleting this one." };
  }
  await sql.query(`delete from listings where owner_id = $1`, [userId]);
  await sql.query(`delete from profiles where user_id = $1`, [userId]);
  await sql.query(`delete from "session" where "userId" = $1`, [userId]);
  await sql.query(`delete from "account" where "userId" = $1`, [userId]);
  await sql.query(`delete from "user" where id = $1`, [userId]);
  return { ok: true as const, notice: "Account deleted." };
}

export async function reviewerUniversities(sql: Queryable, userId: string) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can maintain universities." };
  }
  await ensureSeed(sql);
  const rows = await sql.query<{ id: string; name: string; city: string; active: boolean }>(
    `select id, name, city, active from universities order by city, name`,
  );
  return {
    ok: true as const,
    universities: rows.map((row) => ({ ...row, active: row.active === true || String(row.active) === "true" || String(row.active) === "t" })),
  };
}

export async function setUniversityActive(sql: Queryable, userId: string, idInput: unknown, activeInput: unknown) {
  if (!(await isReviewer(sql, userId))) {
    return { ok: false as const, error: "Only the reviewer can maintain universities." };
  }
  const id = String(idInput ?? "").trim();
  if (!/^[a-z0-9-]{2,40}$/.test(id)) return { ok: false as const, error: "That university is not in the list." };
  const active = activeInput === true;
  const rows = await sql.query<{ id: string }>(
    `update universities set active = $1 where id = $2 returning id`,
    [active, id],
  );
  if (!rows[0]) return { ok: false as const, error: "That university is not in the list." };
  await sql.query(
    `insert into reviewer_events (id, actor_id, action, note) values ($1, $2, 'university', $3)`,
    [randomUUID(), userId, `${active ? "Activated" : "Deactivated"} ${id}`],
  );
  return {
    ok: true as const,
    notice: active ? "That university can be selected again." : "That university is hidden from search.",
  };
}
