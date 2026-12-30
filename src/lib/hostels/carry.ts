import { FACILITIES } from "./catalog";

export type SearchCarry = {
  campus: string;
  km: 1 | 3 | 5;
  sort: "distance" | "rent" | "vacancies";
  audience: "all" | "boys" | "girls";
  q: string;
  maxRent: number | null;
  open: boolean;
  facility: string;
};

export function parseCarry(search: Record<string, unknown>): SearchCarry {
  const kmRaw = search.km;
  const km = kmRaw === 1 || kmRaw === "1" ? 1 : kmRaw === 5 || kmRaw === "5" ? 5 : 3;
  const sort = search.sort === "rent" || search.sort === "vacancies" ? search.sort : "distance";
  const audience = search.audience === "boys" || search.audience === "girls" ? search.audience : "all";
  const campus = typeof search.campus === "string" ? search.campus.slice(0, 40) : "";
  const q = typeof search.q === "string" ? search.q.slice(0, 80) : "";
  const max = Number(search.maxRent);
  const maxRent = Number.isFinite(max) && max > 0 ? Math.min(Math.round(max), 500000) : null;
  const open = search.open === true || search.open === "1" || search.open === 1;
  const facilityRaw = typeof search.facility === "string" ? search.facility : "";
  const facility = FACILITIES.includes(facilityRaw as (typeof FACILITIES)[number]) ? facilityRaw : "";
  return { campus, km, sort, audience, q, maxRent, open, facility };
}
