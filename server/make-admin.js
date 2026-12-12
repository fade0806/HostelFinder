import { loadEnvFile, migrate, openDatabase } from "./db.js";

loadEnvFile();
const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Usage: node server/make-admin.js owner@email.com");
  process.exit(1);
}

const db = await openDatabase();
await migrate(db);
const rows = await db.query(`update users set role = 'admin' where email = $1 returning id, email, role`, [email]);
await db.close();
if (!rows[0]) {
  console.error("No account uses that email. The owner must register first.");
  process.exit(1);
}
console.log(`Administrator: ${rows[0].email}`);
