import { Link } from "@tanstack/react-router";
import type { SearchCarry } from "@/lib/hostels/carry";
import { audienceLabel, type Audience } from "@/lib/hostels/catalog";
import { vacancyNote } from "@/lib/hostels/standing";
import { useShortlist } from "@/lib/hostels/shortlist";

export function pkr(amount: number) {
  return `${amount.toLocaleString("en-PK")} PKR`;
}

export function whatsappHref(phone: string, title: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (!/^92\d{10}$/.test(digits)) return null;
  const text = encodeURIComponent(`Hello, I saw “${title.replace(/[“”]/g, "")}” on HostelFinder. Is a room available?`);
  return `https://wa.me/${digits}?text=${text}`;
}

export function telHref(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

export function Banner({ tone, children }: { tone: "danger" | "ok"; children: React.ReactNode }) {
  const className =
    tone === "danger"
      ? "border border-danger bg-danger-bg px-3 py-3 text-danger"
      : "border border-pine bg-ok-bg px-3 py-3 text-pine";
  return (
    <p className={className} role={tone === "danger" ? "alert" : "status"}>
      {children}
    </p>
  );
}

export type CardHostel = {
  id: string;
  title: string;
  rentAmount: number;
  rentPeriod: string;
  distanceKm: number | null;
  vacancies: number | null;
  audience: Audience;
  photos: string[];
  address: string;
  campus?: string;
  updatedAt?: string | null;
};

export function HostelCard({ hostel, search }: { hostel: CardHostel; search: SearchCarry }) {
  const saved = useShortlist((state) => state.hydrated && state.has(hostel.id));
  const toggle = useShortlist((state) => state.toggle);
  const photo = hostel.photos[0] || "/hostels/room.jpg";
  const carry = { ...search, campus: hostel.campus || search.campus };
  return (
    <article className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-surface sm:grid-cols-[168px_1fr]">
      <Link to="/hostels/$id" params={{ id: hostel.id }} search={carry} className="block">
        <img src={photo} alt="" loading="lazy" decoding="async" className="h-44 w-full object-cover sm:h-full sm:min-h-36" />
      </Link>
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl leading-tight">
            <Link to="/hostels/$id" params={{ id: hostel.id }} search={carry} className="text-ink no-underline">
              {hostel.title}
            </Link>
          </h3>
          <button
            type="button"
            className="min-h-10 shrink-0 rounded-full border border-line px-3 text-sm font-semibold text-ink"
            aria-pressed={saved}
            onClick={() => toggle({ id: hostel.id, title: hostel.title, rentAmount: hostel.rentAmount })}
          >
            {saved ? "Saved" : "Save"}
          </button>
        </div>
        <p className="text-lg font-semibold tabular-nums text-ink">
          {pkr(hostel.rentAmount)} <span className="text-sm font-normal text-muted">/ {hostel.rentPeriod}</span>
        </p>
        <p className="text-sm text-muted">
          {hostel.distanceKm === null ? hostel.address : `${hostel.distanceKm} km straight line, not a walking route`}
          {" · "}
          {audienceLabel(hostel.audience)}
          {" · "}
          {vacancyNote(hostel.vacancies, hostel.updatedAt ?? null)}
        </p>
      </div>
    </article>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      {children}
      {error ? <span className="font-normal text-danger">{error}</span> : null}
    </label>
  );
}

export const controlClass = "min-h-11 w-full rounded-xl border border-line bg-surface px-3 font-normal text-ink";

export function Prose({ title, lede, children }: { title: string; lede?: string; children: React.ReactNode }) {
  return (
    <article className="grid max-w-2xl gap-4">
      <header>
        <h1 className="text-4xl">{title}</h1>
        {lede ? <p className="mt-2 text-lg text-muted">{lede}</p> : null}
      </header>
      <div className="grid gap-3 text-base leading-relaxed">{children}</div>
    </article>
  );
}
