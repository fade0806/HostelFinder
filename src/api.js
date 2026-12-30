function readCsrf() {
  const part = document.cookie.split("; ").find((item) => item.startsWith("hf_csrf="));
  return part ? decodeURIComponent(part.slice("hf_csrf=".length)) : "";
}

export async function api(path, options = {}) {
  const method = options.method || "GET";
  const headers = { ...(options.headers || {}) };
  let body;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  if (method !== "GET" && method !== "HEAD") {
    if (!readCsrf()) await fetch("/api/health", { credentials: "same-origin" });
    headers["X-CSRF-Token"] = readCsrf();
  }
  const response = await fetch(path, { method, headers, body, credentials: "same-origin" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Request failed.");
    error.fields = data.fields || {};
    error.status = response.status;
    throw error;
  }
  return data;
}
