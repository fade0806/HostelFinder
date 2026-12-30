const MAX_BYTES = 180_000;

export function decodeJpegDataUrl(input: unknown): { ok: true; dataUrl: string } | { ok: false; error: string } {
  if (typeof input !== "string" || input.length > 260_000) {
    return { ok: false, error: "Each photo must be a JPEG under 180 KB." };
  }
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=\s]+)$/.exec(input.trim());
  if (!match) return { ok: false, error: "Only JPEG photos are accepted." };
  const b64 = match[1].replace(/\s/g, "");
  if (b64.length % 4 === 1) return { ok: false, error: "That photo could not be read." };
  const bytes = Buffer.from(b64, "base64");
  if (bytes.length < 4 || bytes.length > MAX_BYTES) {
    return { ok: false, error: "Each photo must be a JPEG under 180 KB." };
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return { ok: false, error: "That file is not a JPEG." };
  }
  const sniff = bytes.subarray(0, 80).toString("latin1").toLowerCase();
  if (sniff.includes("<") || sniff.includes("<?") || sniff.includes("script") || sniff.includes("html")) {
    return { ok: false, error: "That file is not a JPEG." };
  }
  return { ok: true, dataUrl: `data:image/jpeg;base64,${bytes.toString("base64")}` };
}
