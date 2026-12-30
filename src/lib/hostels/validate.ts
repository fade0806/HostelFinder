import { FACILITIES, type Audience, type Facility } from "./catalog";
import { RADIUS_CHOICES, type RadiusKm, insideServiceArea } from "./geo";

export type FieldErrors = Record<string, string>;

export type ListingInput = {
  title: string;
  address: string;
  lat: number;
  lng: number;
  rentAmount: number;
  description: string;
  facilities: Facility[];
  vacancies: number | null;
  contactPhone: string;
  audience: Audience;
};

export type SearchInput = {
  universityId: string;
  radiusKm: RadiusKm;
  sort: "distance" | "rent" | "vacancies";
  audience: "all" | "boys" | "girls";
  maxRent: number | null;
  openOnly: boolean;
  facility: Facility | "";
  q: string;
  includeSamples: boolean;
};

const UNI_ID = /^[a-z0-9-]{2,40}$/;
const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9 ./_-]{3,79}$/;
const PK_MOBILE = /^03\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REPORT_REASONS = ["scam", "wrong-place", "not-available", "offensive", "not-a-hostel", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_LABELS: Record<ReportReason, string> = {
  scam: "This looks like a scam",
  "wrong-place": "The pin or address is wrong",
  "not-available": "The room is not actually available",
  offensive: "The text or photos are abusive",
  "not-a-hostel": "This is not a hostel",
  other: "Something else",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanText(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

function fail(fields: FieldErrors, message = "Check the highlighted fields.") {
  return { ok: false as const, error: message, fields };
}

export function parseListing(body: unknown) {
  if (!isRecord(body)) return fail({ form: "Send the listing as an object." });
  const fields: FieldErrors = {};
  const title = cleanText(String(body.title ?? ""));
  const address = cleanText(String(body.address ?? ""));
  const description = cleanText(String(body.description ?? ""));
  const phoneParsed = parsePhone(body.contactPhone);
  const contactPhone = phoneParsed.ok ? phoneParsed.phone : "";
  const lat = typeof body.lat === "number" ? body.lat : Number(body.lat);
  const lng = typeof body.lng === "number" ? body.lng : Number(body.lng);
  const rentAmount = typeof body.rentAmount === "number" ? body.rentAmount : Number(body.rentAmount);

  if (title.length < 3 || title.length > 120) fields.title = "Use 3 to 120 characters.";
  if (address.length < 5 || address.length > 200) fields.address = "Use 5 to 200 characters.";
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) fields.lat = "Enter a latitude and longitude.";
  else if (!insideServiceArea(lat, lng)) fields.lat = "Pick a point inside Rawalpindi or Islamabad.";
  if (!Number.isInteger(rentAmount) || rentAmount < 1000 || rentAmount > 500000) {
    fields.rentAmount = "Enter a whole number of rupees from 1,000 to 500,000.";
  }
  if (description.length < 10 || description.length > 2000) {
    fields.description = "Use 10 to 2,000 characters.";
  }
  if (!phoneParsed.ok) fields.contactPhone = phoneParsed.error;

  const audience = body.audience;
  if (audience !== "boys" && audience !== "girls" && audience !== "any") {
    fields.audience = "Choose boys, girls, or anyone.";
  }

  let vacancies: number | null = null;
  if (body.vacancies === null || body.vacancies === undefined || body.vacancies === "") {
    vacancies = null;
  } else {
    const parsed = typeof body.vacancies === "number" ? body.vacancies : Number(body.vacancies);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 500) {
      fields.vacancies = "Vacancies must be a whole number from 0 to 500, or blank.";
    } else {
      vacancies = parsed;
    }
  }

  const rawFacilities = Array.isArray(body.facilities)
    ? body.facilities
    : String(body.facilities ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
  const facilities: Facility[] = [];
  for (const item of rawFacilities) {
    if (!FACILITIES.includes(item as Facility)) {
      fields.facilities = "Use only the facilities in the list.";
      break;
    }
    if (!facilities.includes(item as Facility)) facilities.push(item as Facility);
  }
  if (rawFacilities.length > FACILITIES.length) fields.facilities = "Too many facilities.";

  if (Object.keys(fields).length > 0) return fail(fields);

  const data: ListingInput = {
    title,
    address,
    lat,
    lng,
    rentAmount,
    description,
    facilities,
    vacancies,
    contactPhone,
    audience: audience as Audience,
  };
  return { ok: true as const, data };
}

export function parseSearch(body: unknown): { ok: true; data: SearchInput } | { ok: false; error: string } {
  if (!isRecord(body)) return { ok: false, error: "Select a university from the list." };
  const universityId = cleanText(String(body.universityId ?? ""));
  if (!UNI_ID.test(universityId)) return { ok: false, error: "Select a university from the list." };
  const radius = Number(body.radiusKm);
  if (!RADIUS_CHOICES.includes(radius as RadiusKm)) {
    return { ok: false, error: "Choose 1 km, 3 km, or 5 km." };
  }
  const sort = body.sort === "rent" || body.sort === "vacancies" ? body.sort : "distance";
  const audience = body.audience === "boys" || body.audience === "girls" ? body.audience : "all";
  let maxRent: number | null = null;
  if (body.maxRent !== null && body.maxRent !== undefined && body.maxRent !== "") {
    const parsed = Number(body.maxRent);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 500000) {
      return { ok: false, error: "Maximum rent must be a positive number up to 500,000." };
    }
    maxRent = Math.round(parsed);
  }
  const facilityRaw = cleanText(String(body.facility ?? ""));
  if (facilityRaw && !FACILITIES.includes(facilityRaw as Facility)) {
    return { ok: false, error: "That facility is not in the list." };
  }
  const q = cleanText(String(body.q ?? "")).slice(0, 80);
  return {
    ok: true,
    data: {
      universityId,
      radiusKm: radius as RadiusKm,
      sort,
      audience,
      maxRent,
      openOnly: body.openOnly === true || body.openOnly === "1",
      facility: (facilityRaw || "") as Facility | "",
      q,
      includeSamples: body.includeSamples === true,
    },
  };
}

export function parseReference(value: unknown) {
  const reference = cleanText(String(value ?? ""));
  if (!REFERENCE.test(reference)) {
    return {
      ok: false as const,
      error: "Enter the receipt reference: 4 to 80 letters, numbers, spaces, or . / _ -.",
    };
  }
  return { ok: true as const, reference };
}

export function parsePhone(value: unknown) {
  const compact = cleanText(String(value ?? "")).replace(/[\s-]/g, "");
  const digits = compact.startsWith("+92") ? `0${compact.slice(3)}` : compact.startsWith("92") ? `0${compact.slice(2)}` : compact;
  if (!PK_MOBILE.test(digits)) {
    return { ok: false as const, error: "Enter a Pakistani mobile number, such as 03001234567." };
  }
  return { ok: true as const, phone: `${digits.slice(0, 4)}-${digits.slice(4)}` };
}

export function parseReport(body: unknown) {
  if (!isRecord(body)) return { ok: false as const, error: "Describe what is wrong." };
  const reason = body.reason;
  if (typeof reason !== "string" || !REPORT_REASONS.includes(reason as ReportReason)) {
    return { ok: false as const, error: "Choose a reason from the list." };
  }
  const details = cleanText(String(body.details ?? ""));
  if (details.length < 15 || details.length > 600) {
    return { ok: false as const, error: "Describe the problem in 15 to 600 characters." };
  }
  let email: string | null = null;
  const rawEmail = cleanText(String(body.email ?? ""));
  if (rawEmail) {
    if (!EMAIL.test(rawEmail) || rawEmail.length > 120) {
      return { ok: false as const, error: "Enter a valid email, or leave it blank." };
    }
    email = rawEmail.toLowerCase();
  }
  return { ok: true as const, data: { reason: reason as ReportReason, details, email } };
}

const LISTING_ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|sample-[a-z0-9-]{1,40})$/i;

export function parseListingId(value: unknown) {
  const id = cleanText(String(value ?? ""));
  if (!LISTING_ID.test(id) || id.length > 80) return null;
  return id;
}

export function safePhotoSrc(src: string) {
  if (src.startsWith("/hostels/") && /^\/hostels\/[a-z0-9-]+\.jpg$/.test(src)) return src;
  if (src.startsWith("data:image/jpeg;base64,") && src.length < 260_000 && !src.includes("..")) return src;
  return "/hostels/room.jpg";
}
