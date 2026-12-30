# SRS traceability

Sample hostels and campus coordinates are demo data. They are not a surveyed source.

| ID | Where it lives | Test |
|---|---|---|
| FR01-01 FR01-02 FR01-04 | POST /api/auth/register and /login, owner role | test/hostel.test.js |
| FR01-05 | POST /api/auth/logout | manual |
| FR01-06 FR09-01 | admin role checks | test/accounts.test.js |
| FR01-07 FR11-01 FR11-02 FR11-03 FR11-04 | student register and /api/student/shortlist | test/accounts.test.js |
| FR01-08 | login error text does not say which field was wrong | test/hostel.test.js |
| FR02-01 FR02-02 FR02-05 | GET /api/universities and search | test/hostel.test.js |
| FR02-06 FR02-07 | PATCH /api/admin/universities, seed no longer forces active | manual |
| FR03-01 FR03-02 FR03-04 FR03-07 FR03-08 | radius search, PostGIS when DATABASE_URL is Postgres | test/hostel.test.js |
| FR04-01 to FR04-10 | owner listing routes | test/hostel.test.js |
| FR05-01 to FR05-05 | public listing page | manual |
| FR06-01 FR06-02 | list and Leaflet map | manual |
| FR07-01 FR07-04 FR07-07 | payment status and renewal | test/hostel.test.js |
| FR08-01 to FR08-07 | owner dashboard | manual, API covered by tests |
| FR10-01 | sort=rent | manual |
| FR12-01 FR12-02 FR12-03 | not built. No email or SMS is sent | none |

FR09-06 reporting and FR10 facility filters are not built. The SRS marks several of those as optional.
