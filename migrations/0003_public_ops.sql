-- Public-operation controls. Sample rows stay in the database for geometry
-- checks but are excluded from search. Removed listings stay out of search.
-- Reports, rate limits, and reviewer transfers are durable, not in-memory.

alter table listings add column if not exists is_sample boolean not null default false;
alter table listings add column if not exists takedown_reason text;

update listings set is_sample = true where id like 'sample-%';

alter table listings drop constraint if exists listings_status_chk;
alter table listings add constraint listings_status_chk
  check (status in ('published', 'unpublished', 'removed'));

create table if not exists listing_reports (
  id text primary key,
  listing_id text not null references listings (id) on delete cascade,
  reason text not null,
  details text not null,
  reporter_email text,
  status text not null default 'open',
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint listing_reports_reason_chk check (
    reason in ('scam', 'wrong-place', 'not-available', 'offensive', 'not-a-hostel', 'other')
  ),
  constraint listing_reports_status_chk check (status in ('open', 'upheld', 'dismissed'))
);

create index if not exists listing_reports_open_idx on listing_reports (status, created_at);
create index if not exists listing_reports_listing_idx on listing_reports (listing_id);

create table if not exists rate_buckets (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

create table if not exists reviewer_events (
  id text primary key,
  actor_id text not null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);
