-- HostelFinder listings. Public search only reads rows that are published,
-- paid, and still inside the paid_until window. Owner writes are scoped by
-- owner_id in the server functions, not by a client-supplied user id.

create table if not exists universities (
  id text primary key,
  name text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  active boolean not null default true
);

create table if not exists profiles (
  user_id text primary key,
  phone text not null default '',
  created_at timestamptz not null default now()
);

-- A single reviewer. The first signed-in owner can claim the empty seat.
-- Later claims do nothing. There is no public "make me admin" after that.
create table if not exists reviewer (
  id integer primary key check (id = 1),
  user_id text not null
);

create table if not exists listings (
  id text primary key,
  owner_id text,
  title text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  rent_amount integer not null,
  description text not null,
  facilities text not null default '',
  vacancies integer,
  contact_phone text not null,
  audience text not null default 'any',
  status text not null default 'published',
  payment_status text not null default 'pending',
  payment_reference text,
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_audience_chk check (audience in ('boys', 'girls', 'any')),
  constraint listings_status_chk check (status in ('published', 'unpublished')),
  constraint listings_payment_chk check (payment_status in ('pending', 'paid', 'failed')),
  constraint listings_rent_chk check (rent_amount > 0 and rent_amount <= 500000)
);

create index if not exists listings_owner_idx on listings (owner_id);
create index if not exists listings_public_idx on listings (status, payment_status, paid_until);

create table if not exists listing_photos (
  id text primary key,
  listing_id text not null references listings (id) on delete cascade,
  src text not null,
  created_at timestamptz not null default now()
);

create table if not exists payment_events (
  id text primary key,
  listing_id text not null references listings (id) on delete cascade,
  actor_id text,
  from_status text,
  to_status text not null,
  note text,
  created_at timestamptz not null default now()
);
