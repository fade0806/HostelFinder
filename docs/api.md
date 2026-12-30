# API

| Method | Path | Who |
|---|---|---|
| GET | /api/health | anyone |
| GET | /api/universities | anyone, active campuses only |
| GET | /api/hostels?universityId&radiusKm&sort&page | anyone |
| GET | /api/hostels/:id | anyone, paid and current only |
| POST | /api/auth/register | anyone, role student or owner |
| POST | /api/auth/login | anyone |
| POST | /api/auth/logout | session |
| GET | /api/auth/me | session or null |
| GET, POST, PATCH | /api/owner/listings | owner or admin |
| POST | /api/owner/listings/:id/photos | owner or admin |
| GET | /api/admin/listings | admin |
| POST | /api/admin/listings/:id/payment | admin, body action confirm or reject |
| GET, PATCH | /api/admin/universities | admin |
| GET, POST | /api/student/shortlist | student |
| DELETE | /api/student/shortlist/:listingId | student |

POST, PATCH, and DELETE also require header `X-CSRF-Token` matching the `hf_csrf` cookie.
