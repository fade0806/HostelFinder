import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Banner, controlClass, pkr, telHref, whatsappHref } from "@/components/hostel-bits";
import { MapPane } from "@/components/map-pane";
import { fetchHostel, postReport } from "@/lib/hostels/api";
import { REPORT_LABELS, REPORT_REASONS, type ReportReason } from "@/lib/hostels/validate";
import type { SearchCarry } from "@/lib/hostels/carry";
import { audienceLabel } from "@/lib/hostels/catalog";
import { vacancyNote } from "@/lib/hostels/standing";
import { useShortlist } from "@/lib/hostels/shortlist";

export function ListingScreen({ id, search }: { id: string; search: SearchCarry }) {
  const [state, setState] = useState<Awaited<ReturnType<typeof fetchHostel>> | null>(null);
  const toggle = useShortlist((state) => state.toggle);
  const saved = useShortlist((store) => store.hydrated && store.has(id));

  useEffect(() => {
    let ignore = false;
    void fetchHostel({ data: { id, universityId: search.campus || undefined } }).then((data) => {
      if (!ignore) setState(data);
    });
    return () => {
      ignore = true;
    };
  }, [id, search.campus]);

  if (!state) return <p className="text-muted">Loading listing.</p>;
  if (!state.ok) {
    return (
      <div className="grid max-w-xl gap-4">
        <Banner tone="danger">{state.error}</Banner>
        <Link
          to="/"
          search={search}
          className="font-semibold text-copper"
        >
          Back to search
        </Link>
      </div>
    );
  }

  const hostel = state.hostel;
  const phone = telHref(hostel.contactPhone);
  const whatsapp = whatsappHref(hostel.contactPhone, hostel.title);
  const pins = [
    ...(state.university
      ? [{ id: state.university.id, lat: state.university.lat, lng: state.university.lng, label: state.university.name, kind: "campus" as const }]
      : []),
    { id: hostel.id, lat: hostel.lat, lng: hostel.lng, label: hostel.title, kind: "hostel" as const },
  ];

  return (
    <article className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid gap-4">
        <Link
          to="/"
          search={search}
          className="text-sm font-semibold text-copper no-underline"
        >
          Back to search
        </Link>
        <header>
          <p className="text-sm font-semibold text-copper">{audienceLabel(hostel.audience)}</p>
          <h1 className="mt-1 text-4xl leading-[1.05]">{hostel.title}</h1>
          <p className="mt-2 text-lg tabular-nums">
            {pkr(hostel.rentAmount)} <span className="text-muted">per {hostel.rentPeriod}</span>
            {hostel.distanceKm !== null && state.university ? (
              <span className="text-muted"> · {hostel.distanceKm} km from {state.university.name}</span>
            ) : null}
          </p>
        </header>
        <div className="grid grid-cols-2 gap-2">
          {(hostel.photos.length ? hostel.photos : ["/hostels/room.jpg"]).map((src) => (
            <img key={src} src={src} alt="" decoding="async" className="h-44 w-full rounded-2xl object-cover" />
          ))}
        </div>
        <p className="max-w-[68ch] text-base leading-relaxed">{hostel.description}</p>
        <dl className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
          <Fact term="Address" value={hostel.address} />
          <Fact term="Facilities" value={hostel.facilities.length ? hostel.facilities.join(", ") : "Not listed"} />
          <Fact term="Vacancies" value={vacancyNote(hostel.vacancies, hostel.updatedAt)} />
          <Fact term="Contact" value={hostel.contactPhone} />
        </dl>
        <div className="flex flex-wrap gap-2">
          {phone ? (
            <a className="inline-flex min-h-11 items-center bg-pine px-4 font-semibold text-on-pine no-underline" href={phone}>
              Call
            </a>
          ) : null}
          {whatsapp ? (
            <a className="inline-flex min-h-11 items-center border border-pine px-4 font-semibold text-pine no-underline" href={whatsapp} rel="noreferrer">
              WhatsApp
            </a>
          ) : null}
          <button
            type="button"
            className="inline-flex min-h-11 items-center border border-line px-4 font-semibold"
            aria-pressed={saved}
            onClick={() => toggle({ id: hostel.id, title: hostel.title, rentAmount: hostel.rentAmount })}
          >
            {saved ? "Saved" : "Save"}
          </button>
        </div>
        <Banner tone="ok">
          This is an advertisement. HostelFinder has not inspected the building and does not guarantee the rent, the rooms, or the facilities.
          Confirm everything with the owner before you pay anyone.
        </Banner>
        <ReportForm id={hostel.id} />
      </div>
      <MapPane pins={pins} label="Map of this hostel" />
    </article>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[140px_1fr]">
      <dt className="text-sm font-semibold text-muted">{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ReportForm({ id }: { id: string }) {
  const [reason, setReason] = useState<ReportReason>("scam");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const result = await postReport({ data: { id, reason, details, email, company } });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(result.notice);
    setDetails("");
    setEmail("");
  }

  return (
    <form className="grid gap-3 border border-line bg-surface p-4" onSubmit={(event) => void submit(event)}>
      <h2 className="text-2xl">Report this listing</h2>
      <p className="text-sm text-muted">Use this if the advertisement looks false, abusive, or unsafe. You do not need an account.</p>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="ok">{notice}</Banner> : null}
      <label className="grid gap-1 text-sm font-semibold">
        Reason
        <select className={controlClass} value={reason} onChange={(event) => setReason(event.target.value as ReportReason)}>
          {REPORT_REASONS.map((item) => (
            <option key={item} value={item}>
              {REPORT_LABELS[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        What happened
        <textarea
          className={`${controlClass} min-h-28 py-2`}
          required
          minLength={15}
          maxLength={600}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Email, optional
        <input className={controlClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <div className="sr-only" aria-hidden="true">
        <label>
          Company
          <input tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)} />
        </label>
      </div>
      <button type="submit" disabled={busy} className="min-h-11 justify-self-start border border-danger px-4 font-semibold text-danger disabled:opacity-60">
        Send report
      </button>
    </form>
  );
}
