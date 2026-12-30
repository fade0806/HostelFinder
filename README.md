# HostelFinder

Hostel search for students in Rawalpindi and Islamabad.

A student picks a university and a radius of 1 km, 3 km, or 5 km. A listing is public only after an administrator confirms the monthly fee of PKR 2,000. The owner cannot mark that fee paid. Distance is a straight line, not a walking route. The site does not inspect hostels.

This is the 30 December version. The 12 December commit is still in git history.

## Run on Windows

Node.js 20 or newer. No Docker. The database is created inside the project the first time you start it.

```bat
npm install
npm run dev
```

Open http://localhost:8080

## Demo accounts

Click these on the login page. The first click creates them. Password for all three is `Hostel123`.

- Student: ali@student.example
- Owner: owner@hostel.example
- Administrator: admin@hostelfinder.local

Owner path: Add listing, Save draft, enter a receipt reference such as `RCPT-1001`. Log out, sign in as the administrator, and press Confirm fee. Then search NUST H-12 at 1 km.

Students can search without an account. Saving a hostel requires the student account.
