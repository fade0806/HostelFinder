# HostelFinder

Hostel search for students in Rawalpindi and Islamabad.

A student picks a university and a radius of 1 km, 3 km, or 5 km. Matching paid listings appear in a list and on a map. Hostel owners register, post a listing, and submit a payment reference. A listing is public only after an administrator confirms the monthly fee.

The distance is a straight line from the campus reference point. It is not a walking or driving route. The site does not inspect hostels.

## Run on your laptop

Node.js 20 or newer is required. These commands work in Windows Command Prompt, PowerShell, and macOS or Linux. You do not need a `.env` file for this.

```bash
npm install
npm test
npm run build
npm start
```

Open http://localhost:8080

`npm start` keeps the data in `data/pglite`, which is a local PostgreSQL-compatible database. It is created on first start. Sample campuses and sample listings are loaded automatically. The samples are demonstration data. The university coordinates are not a surveyed source. Check each campus pin before you rely on it.

`npm start` does not turn on production mode. A production server must set `NODE_ENV` and `SESSION_SECRET` itself. On Windows Command Prompt that looks like this:

```bat
set NODE_ENV=production
set SESSION_SECRET=a-long-random-string
npm start
```

In PowerShell:

```powershell
$env:NODE_ENV = "production"
$env:SESSION_SECRET = "a-long-random-string"
npm start
```

For development with live reload:

```bash
npm run dev
```

Open http://localhost:5173

## Accounts

Students and hostel owners are different accounts. Open **Sign in** and choose one. A student can search and save listings. A student cannot post a hostel. An owner uses **Owner** to create a listing, set the pin by clicking the map, upload photos, and submit a receipt reference.

There is no public admin registration. Register an owner first, stop the server with Ctrl+C, then run:

```bat
node server/make-admin.js you@example.com
npm start
```

Sign in again. **Admin** confirms a payment or turns a university on and off. A listing stays out of search until that confirmation. Sample campuses and sample hostels are demonstration data. Check the pins before you rely on them.

## Database

`npm start` uses the embedded database in `data/pglite`. For PostgreSQL with PostGIS, install Docker Desktop and run:

```bat
docker compose up -d
```

Then set `DATABASE_URL=postgres://hostelfinder:hostelfinder@localhost:5432/hostelfinder` before `npm start`. On that database, search uses PostGIS `ST_DWithin`. Without it, search uses the same straight-line formula inside the application database.

A new listing stays hidden until payment is confirmed. The owner submits a receipt reference. That does not mark the listing as paid.

To make an administrator, the person must register first, then run:

```bash
node server/make-admin.js owner@email.com
```

That administrator can confirm a payment from the Admin screen. The old command still works, but it now also needs the CSRF cookie and header:

```bash
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"owner@email.com","password":"their-password"}' \
  http://127.0.0.1:8080/api/auth/login

curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"action":"confirm"}' \
  http://127.0.0.1:8080/api/admin/listings/LISTING_ID/payment
```

Use `"action":"reject"` to refuse a payment. Rejecting a renewal that is still inside its paid period does not cancel the days already paid.

Confirmation lasts 30 days from the moment it is confirmed, unless the listing is still inside a paid period. An early renewal adds 30 days to the date already paid. It does not throw away the days that are left. After the paid date passes, the listing leaves public search by itself. The owner can submit a new receipt to renew it.

## Production database

Set `DATABASE_URL` to Amazon RDS for PostgreSQL, or any PostgreSQL 14+ database. Do not commit the real URL. Copy `.env.example` to `.env`.

```bash
NODE_ENV=production
PORT=8080
DATABASE_URL=postgres://hostelfinder:PASSWORD@database-host:5432/hostelfinder
SESSION_SECRET=a-long-random-string
COOKIE_SECURE=true
TRUST_PROXY=true
MONTHLY_FEE_PKR=2000
```

`COOKIE_SECURE=true` only after HTTPS is on. Until then the browser will drop the sign-in cookie.

On the server:

```bash
npm install
npm run build
npm start
```

Put Nginx in front and proxy to port 8080. An example is `deploy/nginx.conf.example`. A systemd unit is `deploy/hostelfinder.service`. Run the process as its own user, not root.

Uploaded images are checked as JPEG, PNG, or WebP and saved under `data/uploads`. They are not executed.

## What is included

- 16 university campuses in Islamabad and Rawalpindi
- Radius search at 1, 3, and 5 km
- List and map, with the list still usable if the map tiles fail
- Owner registration, sign-in, and sign-out
- Listings, vacancies, photos, and unpublish
- Payment states: pending, paid, failed
- An unpaid or expired listing never appears in public search
- An owner cannot edit another owner's listing
