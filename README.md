# HostelFinder

Hostel search for students in Rawalpindi and Islamabad.

A student picks a university and a radius of 1 km, 3 km, or 5 km. Matching paid listings appear in a list and on a map. Hostel owners register, post a listing, and submit a payment reference. A listing is public only after an administrator confirms the monthly fee.

The distance is a straight line from the campus reference point. It is not a walking or driving route. The site does not inspect hostels.

## Run on your laptop

Node.js 20 or newer is required.

```bash
npm install
npm test
npm run build
npm start
```

Open http://localhost:8080

`npm start` keeps the data in `data/pglite`, which is a local PostgreSQL-compatible database. It is created on first start. Sample campuses and sample listings are loaded automatically.

For development with live reload:

```bash
npm run dev
```

Open http://localhost:5173

## Owner accounts

Students do not need an account. Owners register from **Owner sign in**.

A new listing stays hidden until payment is confirmed. The owner submits a receipt reference. That does not mark the listing as paid.

To make an administrator, the person must register first, then run:

```bash
node server/make-admin.js owner@email.com
```

That administrator confirms or rejects a payment from the API:

```bash
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"owner@email.com","password":"their-password"}' \
  http://127.0.0.1:8080/api/auth/login

curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"action":"confirm"}' \
  http://127.0.0.1:8080/api/admin/listings/LISTING_ID/payment
```

Use `"action":"reject"` to refuse a payment. Confirmation lasts 30 days. After that the listing leaves public search by itself.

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
