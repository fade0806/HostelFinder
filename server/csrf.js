import { randomBytes, timingSafeEqual } from "node:crypto";

export function ensureCsrf(request, response, next) {
  const header = request.headers.cookie || "";
  const pair = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("hf_csrf="));
  let token = pair ? decodeURIComponent(pair.slice("hf_csrf=".length)) : "";
  if (!/^[a-f0-9]{64}$/.test(token)) token = randomBytes(32).toString("hex");
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  response.append("Set-Cookie", `hf_csrf=${token}; Path=/; SameSite=Lax${secure}`);
  request.csrfToken = token;
  next();
}

export function requireCsrf(request, response, next) {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return next();
  const sent = String(request.get("x-csrf-token") || "");
  const expected = request.csrfToken || "";
  const left = Buffer.from(sent);
  const right = Buffer.from(expected);
  if (left.length === 0 || left.length !== right.length || !timingSafeEqual(left, right)) {
    response.status(403).json({ error: "Refresh the page and try again." });
    return;
  }
  next();
}
