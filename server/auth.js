import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required when NODE_ENV=production.");
  }
  return "dev-only-secret";
}

export function hashToken(token) {
  return createHash("sha256").update(`${sessionSecret()}:${token}`).digest("hex");
}

export function newToken() {
  return randomBytes(32).toString("hex");
}

export function bcryptRounds() {
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  if (!Number.isInteger(rounds) || rounds < 4 || rounds > 15) return 12;
  return rounds;
}

let dummyHashPromise;
export function dummyPasswordHash() {
  dummyHashPromise ??= bcrypt.hash("not-a-real-password", bcryptRounds());
  return dummyHashPromise;
}

export async function createSession(db, userId) {
  const token = newToken();
  const expires = new Date(Date.now() + WEEK_MS);
  await db.query(
    `insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)`,
    [hashToken(token), userId, expires.toISOString()],
  );
  return { token, expires };
}

export async function userFromRequest(db, request) {
  const header = request.headers.cookie || "";
  const pair = header.split(";").map((part) => part.trim()).find((part) => part.startsWith("hf_session="));
  if (!pair) return null;
  const token = decodeURIComponent(pair.slice("hf_session=".length));
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const rows = await db.query(
    `select u.id, u.name, u.email, u.phone, u.role
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] || null;
}

export function sessionCookie(token, expires) {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `hf_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(WEEK_MS / 1000)}; Expires=${expires.toUTCString()}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `hf_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}
