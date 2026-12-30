import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CAMPUSES, campusById, hostelById, money, typeLabel } from "./data";
import { useLiveSearch, type LiveHostel } from "./live";
import { usePrototype, type ModalName, type ThemeName } from "./store";

let ready: Promise<void> | null = null;

export function whenPrototypeReady() {
  if (typeof window === "undefined") return Promise.resolve();
  if (!ready) {
    ready = usePrototype.persist.rehydrate().then(() => {
      usePrototype.setState({ modal: null, toast: "", callState: "" });
    });
  }
  return ready;
}

export function useHydratePrototype() {
  const theme = usePrototype((state) => state.theme);
  useEffect(() => {
    void whenPrototypeReady();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}

export function Chrome({ crumb }: { crumb?: string }) {
  useHydratePrototype();
  const account = usePrototype((state) => state.account);
  const campusId = usePrototype((state) => state.campusId);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const owner = account?.role === "owner";
  const campus = campusById(campusId);

  const studentLinks = [
    { to: "/explore", label: "Home" },
    { to: "/map", label: "Map" },
    { to: "/saved", label: "Saved" },
    { to: "/profile", label: "Profile" },
  ];
  const ownerLinks = [
    { to: "/owner", label: "Dashboard" },
    { to: "/owner/fee", label: "Monthly Fee" },
  ];
  const links = owner ? ownerLinks : studentLinks;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/" className="mr-2 flex items-center gap-2 text-ink no-underline">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint text-pine" aria-hidden="true">
            <HouseIcon />
          </span>
          <span>
            <span className="block text-sm font-extrabold leading-none tracking-tight">HostelFinder</span>
            <span className="block text-xs text-muted">{owner ? "Owner workspace" : "Student housing, made simple"}</span>
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
          {links.map((link) => {
            const on = pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={on ? "page" : undefined}
                className={
                  "inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold no-underline " +
                  (on ? "bg-mint text-pine" : "text-ink")
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {owner ? (
            <Link to="/explore" className="inline-flex min-h-10 items-center rounded-full bg-mint px-3 text-sm font-semibold text-pine no-underline">
              Student view
            </Link>
          ) : (
            <Link to="/universities" className="inline-flex min-h-10 items-center rounded-full bg-mint px-3 text-sm font-semibold text-pine no-underline">
              {campus.short}
            </Link>
          )}
          {account ? (
            owner ? (
              <Link to="/profile" className="inline-flex min-h-10 items-center rounded-full bg-pine px-4 text-sm font-semibold text-on-pine no-underline">
                Settings
              </Link>
            ) : (
              <button type="button" className="inline-flex min-h-10 items-center rounded-full bg-pine px-4 text-sm font-semibold text-on-pine" onClick={() => usePrototype.getState().open("theme")}>
                Theme
              </button>
            )
          ) : (
            <Link to="/login" className="inline-flex min-h-10 items-center rounded-full bg-pine px-4 text-sm font-semibold text-on-pine no-underline">
              Log in
            </Link>
          )}
        </div>
      </div>
      {crumb ? <p className="sr-only">{crumb}</p> : null}
    </header>
  );
}

export function Back({ to }: { to: string }) {
  return (
    <Link to={to} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink no-underline">
      ‹ Back
    </Link>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  const toast = usePrototype((state) => state.toast);
  return (
    <div className="min-h-screen bg-bg text-ink">
      <Chrome />
      <main className="mx-auto max-w-6xl px-4 py-5">{children}</main>
      <ModalHost />
      {toast ? (
        <p role="status" className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl bg-ink px-4 py-3 text-sm text-bg shadow-lg">
          {toast}
          <button type="button" className="ml-3 font-semibold underline" onClick={() => usePrototype.getState().say("")}>
            Dismiss
          </button>
        </p>
      ) : null}
    </div>
  );
}

export function Primary({ children, onClick, to, type = "button" }: { children: React.ReactNode; onClick?: () => void; to?: string; type?: "button" | "submit" }) {
  const className = "inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-pine px-4 text-sm font-semibold text-on-pine no-underline";
  if (to) return <Link to={to} className={className} onClick={onClick}>{children}</Link>;
  return <button type={type} className={className} onClick={onClick}>{children}</button>;
}

export function Secondary({ children, onClick, to }: { children: React.ReactNode; onClick?: () => void; to?: string }) {
  const className = "inline-flex min-h-12 items-center justify-center rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink no-underline";
  if (to) return <Link to={to} className={className} onClick={onClick}>{children}</Link>;
  return <button type="button" className={className} onClick={onClick}>{children}</button>;
}

function HouseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function ModalHost() {
  const modal = usePrototype((state) => state.modal);
  if (!modal) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-4" role="presentation" onMouseDown={() => usePrototype.getState().close()}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl bg-surface p-5 text-ink shadow-xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <ModalBody name={modal} />
      </div>
    </div>
  );
}

function ModalBody({ name }: { name: Exclude<ModalName, null> }) {
  const close = () => usePrototype.getState().close();
  if (name === "theme") return <ThemeModal />;
  if (name === "filters") return <FiltersModal />;
  if (name === "voice") return <VoiceModal />;
  if (name === "captcha" || name === "audio") return <CaptchaModal audio={name === "audio"} />;
  if (name === "call") return <CallModal />;
  if (name === "type") return <TypeModal />;
  if (name === "report") return <ReportModal />;
  if (name === "pay") return <PayModal />;
  if (name === "logout") return <ConfirmModal title="Log out?" body="You’ll return to the welcome screen." confirm="Log out" onConfirm={() => { sessionStorage.removeItem("grok-auth.bearer-token"); usePrototype.getState().signOut(); window.location.assign("/"); }} />;
  if (name === "delete-account") return <ConfirmModal title="Delete account?" body="This demo resets your profile and shortlist on this browser. It does not delete a real account." confirm="Delete demo account" danger onConfirm={() => usePrototype.getState().resetAccount()} />;
  if (name === "qr") return <QrModal />;
  if (name === "delete-listing") return <DeleteListingModal />;
  return <button type="button" onClick={close}>Close</button>;
}

function ConfirmModal({ title, body, confirm, onConfirm, danger }: { title: string; body: string; confirm: string; onConfirm: () => void; danger?: boolean }) {
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <p className="text-sm text-muted">{body}</p>
      <div className="grid grid-cols-2 gap-2">
        <Secondary onClick={() => usePrototype.getState().close()}>Cancel</Secondary>
        <button type="button" className={"min-h-12 rounded-2xl px-4 text-sm font-semibold " + (danger ? "bg-danger text-white" : "bg-pine text-on-pine")} onClick={onConfirm}>
          {confirm}
        </button>
      </div>
    </div>
  );
}

function ThemeModal() {
  const theme = usePrototype((state) => state.theme);
  const options: { id: ThemeName; label: string; note: string }[] = [
    { id: "light", label: "Light", note: "Slate text on a pale background." },
    { id: "dark", label: "Dark", note: "Pale text on a navy background." },
    { id: "contrast", label: "High contrast", note: "Black, white and yellow. Passes AAA for text." },
  ];
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Display theme</h2>
      <p className="text-sm text-muted">Choose the appearance that works best for you.</p>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={theme === option.id}
          className={"rounded-2xl border px-4 py-3 text-left " + (theme === option.id ? "border-pine bg-mint" : "border-line")}
          onClick={() => usePrototype.getState().setTheme(option.id)}
        >
          <span className="block font-semibold">{option.label}</span>
          <span className="block text-sm text-muted">{option.note}</span>
        </button>
      ))}
      <Primary onClick={() => usePrototype.getState().close()}>Done</Primary>
    </div>
  );
}

function FiltersModal() {
  const maxRent = usePrototype((state) => state.maxRent);
  const facilities = usePrototype((state) => state.facilities);
  const rents = [null, 20000, 15000, 35000] as const;
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Search filters</h2>
      <p className="text-sm text-muted">Narrow results by monthly rent and facilities.</p>
      <p className="text-sm font-semibold">Maximum rent</p>
      <div className="grid gap-2">
        {rents.map((rent) => (
          <button key={String(rent)} type="button" aria-pressed={maxRent === rent || (rent === 35000 && maxRent === 35000)} className={"min-h-11 rounded-2xl border px-3 text-left text-sm font-semibold " + (maxRent === rent ? "border-pine bg-mint text-pine" : "border-line")} onClick={() => usePrototype.getState().setMaxRent(rent)}>
            {rent === null ? "Any" : `Up to ${money(rent)}`}
          </button>
        ))}
      </div>
      <p className="text-sm font-semibold">Must have</p>
      <div className="flex flex-wrap gap-2">
        {["WiFi", "Mess", "AC"].map((name) => (
          <button key={name} type="button" aria-pressed={facilities.includes(name)} className={"min-h-11 rounded-full border px-4 text-sm font-semibold " + (facilities.includes(name) ? "border-pine bg-mint text-pine" : "border-line")} onClick={() => usePrototype.getState().toggleFacility(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Secondary onClick={() => usePrototype.getState().resetFilters()}>Clear filters</Secondary>
        <Primary to="/results" onClick={() => usePrototype.getState().close()}>Show results</Primary>
      </div>
    </div>
  );
}

function VoiceModal() {
  const heard = usePrototype((state) => state.voiceHeard);
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Voice search</h2>
      <p className="text-sm text-muted">The microphone is simulated. Nothing is recorded. Try a sample phrase or pick a campus.</p>
      <p className="rounded-2xl bg-mint px-4 py-6 text-center font-semibold text-pine">{heard || "Ready to listen. Try “hostels near NUST H-12”."}</p>
      <Secondary onClick={() => usePrototype.getState().setVoiceHeard("Heard: hostels near NUST H-12")}>Simulate voice search</Secondary>
      <Primary
        to="/results"
        onClick={() => {
          usePrototype.getState().setCampus("nust");
          usePrototype.getState().setVoiceHeard("");
          usePrototype.getState().close();
          usePrototype.getState().say("Voice search set the campus to NUST H-12. No audio was stored.");
        }}
      >
        Use result
      </Primary>
      <Secondary to="/universities" onClick={() => usePrototype.getState().close()}>Choose university manually</Secondary>
    </div>
  );
}

const TILES = [
  { id: "bed", label: "Bed", ok: true },
  { id: "bus", label: "Bus", ok: false },
  { id: "room", label: "Hostel room", ok: true },
  { id: "cup", label: "Teacup", ok: false },
];

function CaptchaModal({ audio }: { audio: boolean }) {
  const close = () => usePrototype.getState().close();
  return audio ? <AudioCheck /> : <TileCheck onAudio={() => usePrototype.getState().open("audio")} onClose={close} />;
}

function TileCheck({ onAudio, onClose }: { onAudio: () => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Human check</h2>
      <p className="text-sm text-muted">Choose the tiles that describe a place to sleep. This check stays in the browser.</p>
      <div className="grid grid-cols-2 gap-2">
        {TILES.map((tile) => (
          <button key={tile.id} type="button" aria-pressed={picked.includes(tile.id)} className={"min-h-16 rounded-2xl border font-semibold " + (picked.includes(tile.id) ? "border-pine bg-mint text-pine" : "border-line")} onClick={() => toggle(tile.id)}>
            {tile.label}
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <Secondary onClick={onAudio}>Try audio check</Secondary>
      <div className="grid grid-cols-2 gap-2">
        <Secondary onClick={onClose}>Cancel</Secondary>
        <button
          type="button"
          className="min-h-12 rounded-2xl bg-pine text-sm font-semibold text-on-pine"
          onClick={() => {
            const ok = picked.length === 2 && picked.includes("bed") && picked.includes("room");
            if (!ok) {
              setError("Select the bed and the hostel room, then verify.");
              return;
            }
            usePrototype.getState().setHumanOk(true);
            usePrototype.getState().close();
            usePrototype.getState().say("Human check complete.");
          }}
        >
          Verify selection
        </button>
      </div>
    </div>
  );
}

function AudioCheck() {
  const [played, setPlayed] = useState(false);
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Audio check</h2>
      <p className="text-sm text-muted">No microphone is used. The cue is written out so it works without sound.</p>
      <button type="button" className="min-h-12 rounded-2xl border border-line font-semibold" onClick={() => setPlayed(true)}>
        Play sample cue
      </button>
      {played ? <p className="rounded-2xl bg-mint px-4 py-3 text-sm">Caption: the matching code is 427.</p> : null}
      <div className="grid grid-cols-3 gap-2">
        {["427", "724", "247"].map((code) => (
          <button key={code} type="button" aria-pressed={choice === code} className={"min-h-12 rounded-2xl border font-semibold " + (choice === code ? "border-pine bg-mint" : "border-line")} onClick={() => setChoice(code)}>
            {code}
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <Secondary onClick={() => usePrototype.getState().open("captcha")}>Back to tiles</Secondary>
      <button
        type="button"
        className="min-h-12 rounded-2xl bg-pine text-sm font-semibold text-on-pine"
        onClick={() => {
          if (choice !== "427") {
            setError("Play the cue, then choose 427.");
            return;
          }
          usePrototype.getState().setHumanOk(true);
          usePrototype.getState().close();
          usePrototype.getState().say("Audio check complete.");
        }}
      >
        Verify code
      </button>
    </div>
  );
}

function CallModal() {
  const callState = usePrototype((state) => state.callState);
  const reportId = usePrototype((state) => state.reportHostelId);
  const hostel = hostelById(reportId);
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Call owner</h2>
      <p className="text-sm text-muted">This shows how a call would start. No real phone call is placed.</p>
      <p className="text-2xl font-extrabold">{hostel?.phone ?? "0300 000 0000"}</p>
      <p className="text-sm text-muted">Demo number · not a live contact{hostel ? ` · ${hostel.name}` : ""}</p>
      {callState ? <p role="status" className="rounded-2xl bg-mint px-4 py-3 text-sm">{callState}</p> : null}
      <Primary
        onClick={() => {
          usePrototype.getState().setCallState("Ringing the demo number…");
          window.setTimeout(() => usePrototype.getState().setCallState("Call ended. Nothing was dialed."), 900);
        }}
      >
        Simulate call
      </Primary>
      <Secondary to={hostel ? `/messages?hostel=${hostel.id}` : "/messages"} onClick={() => usePrototype.getState().close()}>
        Message instead
      </Secondary>
    </div>
  );
}

function TypeModal() {
  const choices = [
    { id: "boys" as const, label: "Boys hostel" },
    { id: "girls" as const, label: "Girls hostel" },
    { id: "any" as const, label: "All students" },
  ];
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Hostel type</h2>
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          className="min-h-12 rounded-2xl border border-line text-left px-4 font-semibold"
          onClick={() => {
            const account = usePrototype.getState().account;
            if (account) usePrototype.getState().signIn({ ...account, hostelType: choice.id });
            usePrototype.getState().say(`${choice.label} selected.`);
            usePrototype.getState().close();
          }}
        >
          {choice.label}
        </button>
      ))}
      <Secondary onClick={() => usePrototype.getState().close()}>Cancel</Secondary>
    </div>
  );
}

function ReportModal() {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const reasons = ["Incorrect details", "Safety concern", "Duplicate listing"];
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Report listing</h2>
      <p className="text-sm text-muted">Tell us what looks wrong. This report stays in the demo and is not sent to anyone.</p>
      {reasons.map((item) => (
        <button key={item} type="button" aria-pressed={reason === item} className={"min-h-12 rounded-2xl border px-4 text-left font-semibold " + (reason === item ? "border-pine bg-mint" : "border-line")} onClick={() => setReason(item)}>
          {item}
        </button>
      ))}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <Secondary onClick={() => usePrototype.getState().close()}>Cancel</Secondary>
        <button
          type="button"
          className="min-h-12 rounded-2xl bg-pine text-sm font-semibold text-on-pine"
          onClick={() => {
            if (!reason) {
              setError("Choose a reason, then submit.");
              return;
            }
            usePrototype.getState().close();
            usePrototype.getState().pushNote("Report saved", `${reason} was stored in this demo only.`);
            usePrototype.getState().say("Report recorded on this browser. It was not sent.");
          }}
        >
          Submit report
        </button>
      </div>
    </div>
  );
}

function PayModal() {
  const listings = usePrototype((state) => state.listings);
  const due = listings.find((listing) => !listing.paid) ?? listings[0];
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Submit payment reference</h2>
      <p className="text-sm text-muted">This stays pending until an administrator confirms it. An owner cannot mark a fee successful.</p>
      <p className="font-semibold">{due?.name}</p>
      <p>Rs 2,000 · 30 days</p>
      <div className="grid grid-cols-2 gap-2">
        <Secondary onClick={() => usePrototype.getState().close()}>Cancel</Secondary>
        <Primary onClick={() => { usePrototype.getState().close(); usePrototype.getState().say("Reference saved as pending. It is not paid until an administrator confirms it."); }}>Submit reference</Primary>
      </div>
    </div>
  );
}

function QrModal() {
  const id = usePrototype((state) => state.qrHostelId);
  const listing = usePrototype.getState().listings.find((item) => item.id === id);
  const hostel = hostelById(id);
  const code = hostel?.code ?? "HF-GREEN-VIEW";
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-extrabold">Listing QR</h2>
      <p className="text-sm text-muted">This sample code opens a listing. It is not a payment or a login.</p>
      <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center font-mono text-lg font-bold">{code}</p>
      <p className="text-sm">{listing?.name ?? hostel?.name ?? "Listing"}</p>
      <Primary to={`/hostels/${hostel?.id ?? "green"}`} onClick={() => usePrototype.getState().close()}>Test QR lookup</Primary>
      <Secondary onClick={() => usePrototype.getState().close()}>Close</Secondary>
    </div>
  );
}

function DeleteListingModal() {
  const id = usePrototype((state) => state.deleteListingId);
  const listing = usePrototype((state) => state.listings.find((item) => item.id === id));
  return (
    <ConfirmModal
      title="Delete listing?"
      body={`${listing?.name ?? "This listing"} will leave the owner dashboard in this demo.`}
      confirm="Delete demo listing"
      danger
      onConfirm={() => {
        usePrototype.getState().removeListing(id);
        usePrototype.getState().say("Listing removed from this demo.");
      }}
    />
  );
}

export function HostelCards() {
  const { hostels, status, message, radius } = useLiveSearch();
  const saved = usePrototype((state) => state.saved);
  const account = usePrototype((state) => state.account);
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">
        {status === "loading" ? "Searching the database…" : `${hostels.length} ${hostels.length === 1 ? "hostel matches" : "hostels match"}`} · {radius} km straight line
      </p>
      {message ? <p className="rounded-3xl border border-line bg-surface p-6">{message}</p> : null}
      {status === "ready" && hostels.length === 0 ? <p className="rounded-3xl border border-line bg-surface p-6">No paid listing is inside this radius. Try 5 km or another campus.</p> : null}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {hostels.map((hostel) => (
          <HostelCard key={hostel.id} hostel={hostel} saved={saved.includes(hostel.id)} account={Boolean(account)} />
        ))}
      </div>
    </div>
  );
}

function HostelCard({ hostel, saved, account }: { hostel: LiveHostel; saved: boolean; account: boolean }) {
  const photo = hostel.photos[0] || "/hostels/room.jpg";
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      <Link to="/hostels/$id" params={{ id: hostel.id }} className="block text-ink no-underline">
        <img src={photo} alt="" className="h-40 w-full object-cover" />
        <div className="grid gap-1 px-4 pt-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-pine">{typeLabel(hostel.audience).toUpperCase()}</span>
            {hostel.sample ? <span>Sample · not surveyed</span> : null}
          </div>
          <h3 className="text-lg font-extrabold">{hostel.title}</h3>
          <p className="text-sm text-muted">{hostel.address} · {hostel.distanceKm ?? "—"} km</p>
        </div>
      </Link>
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <p className="font-extrabold text-pine">{money(hostel.rentAmount)} <span className="text-sm font-semibold text-muted">/ mo</span></p>
        <button
          type="button"
          className={"min-h-10 rounded-full px-3 text-sm font-semibold " + (saved ? "bg-pine text-on-pine" : "bg-mint text-pine")}
          onClick={() => {
            if (!account) {
              usePrototype.getState().say("Log in as a student to keep a shortlist.");
              return;
            }
            usePrototype.getState().toggleSaved(hostel.id);
          }}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      <p className="px-4 pb-4 text-xs text-muted">{hostel.facilities.join(" · ") || "Facilities not listed"}</p>
    </article>
  );
}

export { CAMPUSES };
