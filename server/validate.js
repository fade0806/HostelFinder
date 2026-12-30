import { z } from "zod";
import { insideServiceArea, RADIUS_CHOICES } from "./geo.js";

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\- ]{7,20}$/, "Enter a phone number using digits, spaces, or +.");

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z
    .string()
    .min(10)
    .max(72)
    .regex(/[A-Za-z]/, "Use at least one letter.")
    .regex(/[0-9]/, "Use at least one number."),
  phone,
  role: z.enum(["student", "owner"]).optional().default("owner"),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(72),
});

export const listingSchema = z.object({
  title: z.string().trim().min(3).max(120),
  address: z.string().trim().min(5).max(200),
  lat: z.number().finite(),
  lng: z.number().finite(),
  rentAmount: z.number().int().positive().max(500000),
  description: z.string().trim().min(10).max(2000),
  facilities: z.string().trim().max(500).optional().default(""),
  vacancies: z.number().int().min(0).max(500).nullable().optional(),
  contactPhone: phone,
});

export const listingPatchSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    address: z.string().trim().min(5).max(200).optional(),
    lat: z.number().finite().optional(),
    lng: z.number().finite().optional(),
    rentAmount: z.number().int().positive().max(500000).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    facilities: z.string().trim().max(500).optional(),
    vacancies: z.number().int().min(0).max(500).nullable().optional(),
    contactPhone: phone.optional(),
  })
  .strict();

export function parseBody(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const fields = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] ? String(issue.path[0]) : "form";
      if (!fields[key]) fields[key] = issue.message;
    }
    const error = new Error("Check the highlighted fields.");
    error.status = 400;
    error.fields = fields;
    throw error;
  }
  if (parsed.data.lat !== undefined && parsed.data.lng !== undefined && !insideServiceArea(parsed.data.lat, parsed.data.lng)) {
    const error = new Error("The location must be inside Rawalpindi or Islamabad.");
    error.status = 400;
    error.fields = { lat: "Pick a point inside Rawalpindi or Islamabad." };
    throw error;
  }
  return parsed.data;
}

export function parseRadius(value) {
  const radius = Number(value);
  if (!RADIUS_CHOICES.includes(radius)) {
    const error = new Error("Choose 1 km, 3 km, or 5 km.");
    error.status = 400;
    throw error;
  }
  return radius;
}
