import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadEnvFile() {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

const STATEMENTS = [
  `create table if not exists users (
    id text primary key,
    name text not null,
    email text not null unique,
    password_hash text not null,
    phone text not null,
    role text not null default 'owner',
    created_at timestamptz not null default now()
  )`,
  `create table if not exists sessions (
    token_hash text primary key,
    user_id text not null references users(id) on delete cascade,
    expires_at timestamptz not null
  )`,
  `create table if not exists universities (
    id text primary key,
    name text not null,
    city text not null,
    lat double precision not null,
    lng double precision not null,
    active boolean not null default true
  )`,
  `create table if not exists listings (
    id text primary key,
    owner_id text references users(id) on delete set null,
    title text not null,
    address text not null,
    lat double precision not null,
    lng double precision not null,
    rent_amount integer not null,
    rent_currency text not null default 'PKR',
    rent_period text not null default 'month',
    description text not null,
    facilities text not null default '',
    vacancies integer,
    contact_phone text not null,
    status text not null default 'published',
    payment_status text not null default 'pending',
    payment_reference text,
    paid_until timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists listing_photos (
    id text primary key,
    listing_id text not null references listings(id) on delete cascade,
    stored_name text not null,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists payment_events (
    id text primary key,
    listing_id text not null references listings(id) on delete cascade,
    actor_id text,
    from_status text,
    to_status text not null,
    note text,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists shortlist (
    user_id text not null references users(id) on delete cascade,
    listing_id text not null references listings(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, listing_id)
  )`,
];

export async function openDatabase(options = {}) {
  const url = options.databaseUrl ?? process.env.DATABASE_URL;
  if (url && url !== "pglite") {
    const pgModule = await import("pg");
    const Pool = pgModule.Pool || pgModule.default?.Pool;
    const pool = new Pool({ connectionString: url, max: 10 });
    return {
      kind: "postgres",
      async query(text, params = []) {
        const result = await pool.query(text, params);
        return result.rows;
      },
      async close() {
        await pool.end();
      },
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = options.dataDir === undefined ? path.join(root, "data", "pglite") : options.dataDir;
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  await client.waitReady;
  return {
    kind: "pglite",
    async query(text, params = []) {
      const result = await client.query(text, params);
      return result.rows;
    },
    async close() {
      await client.close();
    },
  };
}

export async function migrate(db) {
  for (const statement of STATEMENTS) {
    await db.query(statement);
  }
  await db.query(`delete from sessions where expires_at <= now()`);
  if (db.kind === "postgres") {
    await db.query(`create extension if not exists postgis`);
    await db.query(`alter table listings add column if not exists location geography(Point, 4326)`);
    await db.query(
      `update listings set location = ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography where location is null`,
    );
    await db.query(`create index if not exists listings_location_gix on listings using gist (location)`);
  }
}

export async function syncListingPoint(db, listingId) {
  if (db.kind !== "postgres") return;
  await db.query(
    `update listings set location = ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography where id = $1`,
    [listingId],
  );
}
