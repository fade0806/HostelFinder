# Architecture

HostelFinder is one Node.js process. The browser loads the React pages. Those pages call the Express API. The API checks the session cookie and the role, then reads or writes the database.

The database is PostgreSQL with PostGIS when `DATABASE_URL` is set. Otherwise it is embedded PGlite in `data/pglite`, so a laptop can run without Docker. PostGIS stores a `geography` point and answers radius search with `ST_DWithin`. PGlite uses the same straight-line formula in SQL because it does not load PostGIS.

Roles are `student`, `owner`, and `admin`. Registration can create a student or an owner. Admin is only assigned by `server/make-admin.js`. Owner routes reject students. Student saved listings reject owners.

Sessions are random tokens stored as a hash in `sessions`. The cookie is HttpOnly. A second cookie, `hf_csrf`, must match the `X-CSRF-Token` header on every change. Expired session rows are deleted when the server starts.

Photos are checked by their file bytes and saved under `data/uploads`.
