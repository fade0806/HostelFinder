import { Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchDesk, fetchReview, patchListing, postDecision, postDeleteListing, postListing } from "@/lib/hostels/api";
import { CAMPUSES, DAYS, HOSTELS, TIMES, campusById, hostelByCode, hostelById, money, typeLabel, type HostelType } from "./data";
import { useLiveHostel, useLiveSearch, useSavedHostels } from "./live";
import { loginAccount, loginDemo, registerAccount } from "./session";
import { usePrototype } from "./store";
import { Back, HostelCards, Page, Primary, Secondary, whenPrototypeReady } from "./ui";

function passwordOk(value: string) {
  return value.length >= 8 && /\d/.test(value);
}

export function WelcomePage() {
  return (
    <Page>
      <Back to="/explore" />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="relative min-h-80 overflow-hidden rounded-3xl bg-hero text-on-hero">
          <img src="/hostels/facade.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
          <div className="relative flex h-full flex-col justify-between gap-8 p-8">
            <div>
              <p className="text-xs font-semibold tracking-wide">ISLAMABAD / RAWALPINDI</p>
              <h1 className="mt-3 max-w-md text-4xl font-extrabold tracking-tight">Find your place near campus.</h1>
              <p className="mt-3 max-w-md text-sm">Search hostels within 1, 3 or 5 km of a university in Rawalpindi or Islamabad.</p>
            </div>
            <p className="max-w-xs rounded-2xl bg-hero/80 p-4 text-sm">HostelFinder / web prototype. Find student housing in Rawalpindi and Islamabad.</p>
          </div>
        </section>
        <section className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-xs font-semibold tracking-wide text-pine">GET STARTED</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight">How will you use HostelFinder?</h2>
          <p className="mt-2 text-sm text-muted">Choose a role to see the right tools for you.</p>
          <div className="mt-5 grid gap-3">
            <button type="button" className="rounded-2xl bg-mint px-4 py-3 text-left text-ink" onClick={() => { sessionStorage.setItem("hf-role", "student"); window.location.assign("/signup"); }}>
              <span className="block font-semibold">I’m a student</span>
              <span className="block text-sm text-muted">Browse student hostels and save a shortlist.</span>
            </button>
            <button type="button" className="rounded-2xl border border-line px-4 py-3 text-left" onClick={() => { sessionStorage.setItem("hf-role", "owner"); window.location.assign("/signup"); }}>
              <span className="block font-semibold">I’m a hostel owner</span>
              <span className="block text-sm text-muted">Publish a listing and manage your vacancies.</span>
            </button>
            <button type="button" className="rounded-2xl border border-line px-4 py-3 text-left" onClick={() => { sessionStorage.setItem("hf-role", "admin"); window.location.assign("/signup"); }}>
              <span className="block font-semibold">I’m the administrator</span>
              <span className="block text-sm text-muted">Confirm the monthly fee. This account cannot advertise.</span>
            </button>
            <Primary to="/login">I already have an account</Primary>
            <Secondary to="/explore">Browse as guest</Secondary>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded-full bg-mint px-4 text-sm font-semibold text-pine" onClick={() => usePrototype.getState().open("theme")}>Display settings</button>
              <Secondary to="/help">Help & safety</Secondary>
            </div>
          </div>
        </section>
      </div>
    </Page>
  );
}

export function SignupPage() {
  const role = useRoleQuery();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim() || !email.includes("@") || !passwordOk(password)) {
      setError("Add your name, a real email, and a password of 8 characters with a number.");
      return;
    }
    if (role === "owner" && !/^03\d{9}$/.test(phone.replace(/[\s-]/g, ""))) {
      setError("Enter the owner phone as 03001234567.");
      return;
    }
    setBusy(true);
    const result = await registerAccount({
      name,
      email,
      password,
      role,
      phone: role === "owner" ? phone : "03001234567",
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    window.location.assign(result.role === "student" ? "/universities" : "/owner");
  }

  return (
    <Page>
      <Back to="/" />
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <HeroCopy kicker="ACCOUNT / CREATE" title="Start with the right campus." body="Create an account to save listings. Searching does not require an account." />
        <form className="grid gap-3 rounded-3xl border border-line bg-surface p-6" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <p className="text-xs font-semibold text-pine">ACCOUNT SETUP</p>
          <h1 className="text-3xl font-extrabold">Create a {role} account</h1>
          <Field label="Full name" value={name} onChange={setName} placeholder="Your name" />
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@student.example" type="email" />
          <Field label="Password" value={password} onChange={setPassword} placeholder="At least 8 characters, 1 number" type="password" />
          {role === "owner" ? <Field label="Contact phone" value={phone} onChange={setPhone} placeholder="03001234567" /> : null}
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <Primary type="submit">{busy ? "Creating account…" : "Create account"}</Primary>
          <Secondary to="/login">Have an account? Log in</Secondary>
        </form>
      </div>
    </Page>
  );
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(nextEmail = email, nextPassword = password) {
    if (!nextEmail.includes("@") || !passwordOk(nextPassword)) {
      setError("Enter your email and a password of 8 characters with a number.");
      return;
    }
    setBusy(true);
    const result = await loginAccount(nextEmail, nextPassword);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    window.location.assign(result.role === "student" ? "/explore" : "/owner");
  }

  return (
    <Page>
      <Back to="/" />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <HeroCopy kicker="ACCOUNT / SIGN IN" title="Welcome back." body="Pick up a search, or open the hostels you saved." />
        <form className="grid gap-3 rounded-3xl border border-line bg-surface p-6" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); submit(String(data.get("email") ?? ""), String(data.get("password") ?? "")); }}>
          <p className="text-xs font-semibold text-pine">WELCOME BACK</p>
          <h1 className="text-3xl font-extrabold">Log in</h1>
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@student.example" type="email" name="email" />
          <label className="grid gap-1 text-sm font-semibold">
            Password
            <span className="flex gap-2">
              <input name="password" className="min-h-12 w-full rounded-2xl border border-line bg-surface px-3" type={show ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" />
              <button type="button" className="min-h-12 rounded-2xl border border-line px-3 text-sm" onClick={() => setShow((value) => !value)}>{show ? "Hide" : "Show"}</button>
            </span>
          </label>
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <Primary type="submit">Log in</Primary>
          <Secondary to="/forgot">Forgot password?</Secondary>
          <Secondary to="/signup">New student? Create account</Secondary>
          <div className="grid gap-2 sm:grid-cols-3">
            <button type="button" className="min-h-11 rounded-2xl bg-mint px-3 text-sm font-semibold text-pine" onClick={() => void loginDemo("student").then((result) => { if (result.ok) window.location.assign("/explore"); else setError(result.error); })}>Student demo</button>
            <button type="button" className="min-h-11 rounded-2xl bg-mint px-3 text-sm font-semibold text-pine" onClick={() => void loginDemo("owner").then((result) => { if (result.ok) window.location.assign("/owner"); else setError(result.error); })}>Owner demo</button>
            <button type="button" className="min-h-11 rounded-2xl bg-mint px-3 text-sm font-semibold text-pine" onClick={() => void loginDemo("admin").then((result) => { if (result.ok) window.location.assign("/owner"); else setError(result.error); })}>Admin demo</button>
          </div>
        </form>
      </div>
    </Page>
  );
}

export function ForgotPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  return (
    <Page>
      <Back to="/login" />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <HeroCopy kicker="ACCOUNT / RECOVERY" title="Get back to your search." body="Use a demo email. This prototype does not send a real message." />
        <form
          className="grid gap-3 rounded-3xl border border-line bg-surface p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!email.includes("@")) {
              setError("Enter your email so we know where the sample code would go.");
              return;
            }
            sessionStorage.setItem("hf-reset-email", email);
            window.location.assign("/verify");
          }}
        >
          <p className="text-xs font-semibold text-pine">STEP 1 OF 2</p>
          <h1 className="text-3xl font-extrabold">Forgot your password?</h1>
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@student.example" type="email" />
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <Primary type="submit">Send code</Primary>
        </form>
      </div>
    </Page>
  );
}

export function VerifyPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);
  return (
    <Page>
      <Back to="/forgot" />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <HeroCopy kicker="ACCOUNT / RECOVERY" title="One last step." body="No email is sent. The sample code is 482915." />
        <form
          className="grid gap-3 rounded-3xl border border-line bg-surface p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.replace(/\s/g, "") !== "482915") {
              setError("Enter the sample code 482915.");
              return;
            }
            usePrototype.getState().signIn({ name: "Ali Raza", email: sessionStorage.getItem("hf-reset-email") || "ali@student.example", role: "student", hostelType: "any" });
            window.location.assign("/explore");
          }}
        >
          <p className="text-xs font-semibold text-pine">STEP 2 OF 2</p>
          <h1 className="text-3xl font-extrabold">Verify your code</h1>
          <Field label="6-digit code" value={code} onChange={setCode} placeholder="482915" />
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          {resent ? <p role="status" className="text-sm text-pine">A new sample code is still 482915. Nothing was emailed.</p> : null}
          <Primary type="submit">Verify and log in</Primary>
          <Secondary onClick={() => setResent(true)}>Resend code</Secondary>
        </form>
      </div>
    </Page>
  );
}

export function UniversitiesPage() {
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3">
        <Back to="/explore" />
        <p className="text-sm text-muted">Campus directory / {CAMPUSES.length} universities</p>
      </div>
      <h1 className="text-3xl font-extrabold">Choose your university</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Hostel distances are measured as a straight line from the campus you select. These coordinates are sample points for the demo.</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {CAMPUSES.map((campus, index) => (
          <button
            key={campus.id}
            type="button"
            className="rounded-3xl border border-line bg-surface px-4 py-4 text-left"
            onClick={() => {
              usePrototype.getState().setCampus(campus.id);
              window.location.assign("/explore");
            }}
          >
            <p className="text-xs font-semibold text-pine">{String(index + 1).padStart(2, "0")} / {campus.city.toUpperCase()}</p>
            <p className="mt-1 text-lg font-extrabold">{campus.name}</p>
            <p className="text-sm text-muted">{campus.area}</p>
            <p className="mt-2 text-sm font-semibold text-pine">Select campus →</p>
          </button>
        ))}
      </div>
    </Page>
  );
}

export function ExplorePage() {
  const campus = campusById(usePrototype((state) => state.campusId));
  useEffect(() => {
    let stop = false;
    void whenPrototypeReady().then(() => {
      if (stop) return;
      if (new URLSearchParams(window.location.search).get("as") === "student" && usePrototype.getState().account?.role !== "student") {
        usePrototype.getState().signIn({ name: "Ali Raza", email: "ali@student.example", role: "student", hostelType: "any" });
      }
    });
    return () => {
      stop = true;
    };
  }, []);
  return (
    <Page>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Back to="/" />
        <p className="text-sm text-muted">Explore / Student hostels</p>
      </div>
      <section className="relative overflow-hidden rounded-3xl bg-hero text-on-hero">
        <img src="/hostels/facade.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="relative max-w-xl p-8">
          <p className="text-xs font-semibold">{campus.city.toUpperCase()}</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight">Find your place near campus.</h1>
          <p className="mt-3 text-sm">Explore student hostels within 1, 3 or 5 km of the campus you select.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/results" className="inline-flex min-h-11 items-center rounded-full bg-surface px-4 text-sm font-semibold text-ink no-underline">Browse hostels →</Link>
            <Link to="/map" className="inline-flex min-h-11 items-center rounded-full bg-mint px-4 text-sm font-semibold text-pine no-underline">Explore the map</Link>
          </div>
        </div>
      </section>
      <div className="mt-4 grid gap-4 lg:grid-cols-[16rem_1fr]">
        <FilterRail />
        <div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-pine">HOSTELS NEAR CAMPUS</p>
              <h2 className="text-2xl font-extrabold">Find your next hostel</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/results" className="inline-flex min-h-11 items-center rounded-full bg-pine px-4 text-sm font-semibold text-on-pine no-underline">See all results</Link>
            </div>
          </div>
          <HostelCards />
        </div>
      </div>
    </Page>
  );
}

export function ResultsPage() {
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3">
        <Back to="/explore" />
        <p className="text-sm text-muted">Explore / Search</p>
      </div>
      <h1 className="text-3xl font-extrabold">Hostels near campus</h1>
      <p className="mt-1 text-sm text-muted">Straight-line distance from the selected university. Not a walking or driving route.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[16rem_1fr]">
        <FilterRail />
        <HostelCards />
      </div>
    </Page>
  );
}

function FilterRail() {
  const campusId = usePrototype((state) => state.campusId);
  const radius = usePrototype((state) => state.radius);
  const sort = usePrototype((state) => state.sort) === "rent" ? "rent" : "distance";
  return (
    <aside className="h-fit rounded-3xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-extrabold">Search</h2>
        <button type="button" className="text-sm font-semibold text-pine" onClick={() => { usePrototype.getState().setRadius(3); usePrototype.getState().setSort("distance"); }}>Reset</button>
      </div>
      <label className="mt-3 grid gap-1 text-sm font-semibold">
        University
        <select className="min-h-11 rounded-2xl border border-line bg-surface px-3" value={campusId} onChange={(event) => usePrototype.getState().setCampus(event.target.value)}>
          {CAMPUSES.map((campus) => <option key={campus.id} value={campus.id}>{campus.short}</option>)}
        </select>
      </label>
      <p className="mt-3 text-sm font-semibold">Straight-line distance</p>
      <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Search radius">
        {[1, 3, 5].map((km) => (
          <button key={km} type="button" aria-pressed={radius === km} className={"min-h-11 flex-1 rounded-full text-sm font-semibold " + (radius === km ? "bg-mint text-pine" : "border border-line")} onClick={() => usePrototype.getState().setRadius(km as 1 | 3 | 5)}>
            {km} km
          </button>
        ))}
      </div>
      <label className="mt-3 grid gap-1 text-sm font-semibold">
        Sort
        <select className="min-h-11 rounded-2xl border border-line bg-surface px-3" value={sort} onChange={(event) => usePrototype.getState().setSort(event.target.value === "rent" ? "rent" : "distance")}>
          <option value="distance">Distance</option>
          <option value="rent">Rent</option>
        </select>
      </label>
    </aside>
  );
}

export function MapPage() {
  const campusId = usePrototype((state) => state.campusId);
  const radius = usePrototype((state) => state.radius);
  const campus = campusById(campusId);
  const { hostels, status } = useLiveSearch();
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3">
        <Back to="/explore" />
        <p className="text-sm text-muted">Explore / Map</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Map view</h1>
          <p className="text-sm text-muted">Pins use the same database search as the list. If this diagram fails, the list still works. Distance is a straight line.</p>
        </div>
        <Secondary to="/results">List view</Secondary>
      </div>
      <div className="relative mt-4 min-h-[28rem] overflow-hidden rounded-3xl border border-line bg-mint">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 500" role="img" aria-label={`Diagram of hostels near ${campus.short}`}>
          <rect width="800" height="500" fill="currentColor" className="text-mint" />
          <path d="M40 80 H760 M40 180 H760 M40 280 H760 M40 380 H760 M120 20 V480 M280 20 V480 M460 20 V480 M640 20 V480" stroke="currentColor" className="text-pine" strokeOpacity="0.25" />
          <circle cx="400" cy="250" r={radius * 48} fill="none" stroke="currentColor" className="text-pine" strokeWidth="3" />
          <text x="420" y="250" className="fill-pine" fontSize="14">{campus.short}</text>
        </svg>
        {hostels.map((hostel, index) => (
          <Link
            key={hostel.id}
            to="/hostels/$id"
            params={{ id: hostel.id }}
            className="absolute rounded-full bg-surface px-3 py-2 text-sm font-extrabold text-pine no-underline shadow"
            style={{ left: `${22 + (index % 4) * 18}%`, top: `${28 + (index % 3) * 16}%` }}
          >
            {money(hostel.rentAmount)}
            <span className="mt-0.5 block text-xs font-semibold text-muted">{hostel.distanceKm ?? "—"} km</span>
          </Link>
        ))}
        {status !== "loading" && hostels.length === 0 ? <p className="absolute inset-x-0 bottom-6 text-center text-sm">Nothing is inside {radius} km. Try a wider radius.</p> : null}
      </div>
    </Page>
  );
}

export function HostelPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { hostel, status } = useLiveHostel(id);
  const [photo, setPhoto] = useState(0);
  const saved = usePrototype((state) => state.saved.includes(id));
  const account = usePrototype((state) => state.account);
  if (status === "loading") {
    return <Page><p>Loading the listing…</p></Page>;
  }
  if (!hostel) {
    return (
      <Page>
        <Back to="/results" />
        <h1 className="mt-4 text-3xl font-extrabold">Listing not available</h1>
        <p className="mt-2 text-sm text-muted">It is not published, the fee is not current, or the id is unknown. Unpaid and expired listings stay out of public view.</p>
      </Page>
    );
  }
  const photos = hostel.photos.length > 0 ? hostel.photos : ["/hostels/room.jpg"];
  const index = Math.min(photo, photos.length - 1);
  const vacancy = hostel.vacancies === null ? "Vacancies not reported" : `${hostel.vacancies} vacancies`;
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3">
        <Back to="/results" />
        <p className="text-sm text-muted">Explore / Hostel details</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-4">
          <section className="rounded-3xl border border-line bg-surface p-3">
            <img src={photos[index]} alt={`${hostel.title} photo ${index + 1}`} className="h-72 w-full rounded-2xl object-cover" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {photos.map((src, photoIndex) => (
                <button key={src + photoIndex} type="button" aria-pressed={index === photoIndex} className={"min-h-10 rounded-full px-3 text-sm font-semibold " + (index === photoIndex ? "bg-mint text-pine" : "border border-line")} onClick={() => setPhoto(photoIndex)}>
                  Photo {photoIndex + 1}
                </button>
              ))}
              <span className="ml-auto text-sm text-muted">{index + 1} / {photos.length}</span>
            </div>
          </section>
          <section className="rounded-3xl border border-line bg-surface p-5">
            <h2 className="text-xl font-extrabold">About this listing</h2>
            <p className="mt-2">{hostel.description}</p>
            <p className="mt-2 text-sm text-muted">{vacancy}. {hostel.sample ? "Sample coordinates. Not surveyed." : "Coordinates come from the owner."}</p>
            <div className="mt-4 flex gap-2">
              <Secondary to="/map">Show on map</Secondary>
            </div>
          </section>
        </div>
        <section className="h-fit rounded-3xl border border-line bg-surface p-6">
          <p className="text-xs font-semibold text-pine">{typeLabel(hostel.audience).toUpperCase()} HOSTEL</p>
          <h1 className="mt-1 text-3xl font-extrabold">{hostel.title}</h1>
          <p className="text-sm text-muted">{hostel.distanceKm ?? "—"} km straight-line from campus · {hostel.address}</p>
          <p className="mt-3 text-2xl font-extrabold text-pine">{money(hostel.rentAmount)} / month</p>
          <h2 className="mt-4 font-extrabold">Facilities</h2>
          <p className="mt-2 rounded-2xl bg-mint px-4 py-3 text-sm font-semibold text-pine">{hostel.facilities.join(" · ") || "Not listed"}</p>
          <div className="mt-4 grid gap-2">
            <p className="text-sm font-semibold">Owner contact</p>
            <p className="text-lg font-extrabold">{hostel.contactPhone}</p>
            <button type="button" className="min-h-12 rounded-2xl bg-mint text-sm font-semibold text-pine" onClick={() => account ? usePrototype.getState().toggleSaved(hostel.id) : usePrototype.getState().say("Log in as a student to save this hostel.")}>{saved ? "Saved" : "Save hostel"}</button>
          </div>
          <p className="mt-3 text-xs text-muted">Confirm the rent, vacancy and address with the owner. HostelFinder has not inspected this hostel. The distance is a straight line, not a walking or driving route.</p>
        </section>
      </div>
    </Page>
  );
}

export function VisitPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const hostel = hostelById(id) ?? HOSTELS[0];
  const [day, setDay] = useState(DAYS[0]);
  const [time, setTime] = useState(TIMES[1]);
  const account = usePrototype((state) => state.account);
  if (!account) {
    return (
      <Page>
        <h1 className="text-3xl font-extrabold">Book a visit</h1>
        <p className="mt-2">Log in as a student before sending a visit request.</p>
        <div className="mt-4 max-w-xs"><Primary to="/login">Log in</Primary></div>
      </Page>
    );
  }
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to={`/hostels/${hostel.id}`} /><p className="text-sm text-muted">Visits / Schedule</p></div>
      <h1 className="text-3xl font-extrabold">Book a visit</h1>
      <p className="text-sm text-muted">{hostel.name}. Pick a day and time. The owner sees it as a request, not a confirmed booking.</p>
      <div className="mt-4 grid max-w-xl gap-4 rounded-3xl border border-line bg-surface p-5">
        <p className="font-semibold">1. Pick a day</p>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((item) => <button key={item} type="button" aria-pressed={day === item} className={"min-h-11 rounded-full px-4 text-sm font-semibold " + (day === item ? "bg-pine text-on-pine" : "border border-line")} onClick={() => setDay(item)}>{item}</button>)}
        </div>
        <p className="font-semibold">2. Pick a time</p>
        <div className="flex flex-wrap gap-2">
          {TIMES.map((item) => <button key={item} type="button" aria-pressed={time === item} className={"min-h-11 rounded-full px-4 text-sm font-semibold " + (time === item ? "bg-pine text-on-pine" : "border border-line")} onClick={() => setTime(item)}>{item}</button>)}
        </div>
        <Primary
          to="/visit-confirmed"
          onClick={() => usePrototype.getState().bookVisit({ hostelId: hostel.id, day, time })}
        >
          Send visit request
        </Primary>
      </div>
    </Page>
  );
}

export function VisitConfirmedPage() {
  const visit = usePrototype((state) => state.visits[0]);
  const hostel = hostelById(visit?.hostelId ?? "margalla");
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/saved" /><p className="text-sm text-muted">Visits / Status</p></div>
      <h1 className="text-3xl font-extrabold">Visit request status</h1>
      <section className="mt-4 max-w-xl rounded-3xl border border-line bg-surface p-6">
        <p className="text-sm font-semibold text-pine">Visit requested</p>
        <h2 className="mt-1 text-2xl font-extrabold">{hostel?.name}</h2>
        <p className="mt-2">{visit ? `${visit.day} at ${visit.time}` : "No visit yet"} · {visit?.status ?? "Pending"}</p>
        <p className="mt-2 text-sm text-muted">The owner confirms by message in this demo. You can cancel the request here.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Secondary to="/messages">Open messages</Secondary>
          <button type="button" className="min-h-12 rounded-2xl border border-line px-4 text-sm font-semibold" onClick={() => { if (visit) usePrototype.getState().setVisitStatus(visit.id, "Cancelled"); usePrototype.getState().say("Visit request cancelled."); }}>Cancel request</button>
        </div>
      </section>
    </Page>
  );
}

export function ComparePage() {
  const ids = usePrototype((state) => state.compare);
  const rows = ids.map((id) => hostelById(id)).filter((item) => item !== undefined);
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/results" /><p className="text-sm text-muted">Shortlist / Compare</p></div>
      <h1 className="text-3xl font-extrabold">Compare hostels</h1>
      <p className="text-sm text-muted">Compare rent, campus distance and facilities side by side. Choose up to three.</p>
      {rows.length === 0 ? <p className="mt-4 rounded-3xl border border-line bg-surface p-6">No hostels selected. Use Compare on a card.</p> : (
        <div className="mt-4 overflow-auto rounded-3xl border border-line bg-surface">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="p-4"> </th>
                {rows.map((hostel) => <th key={hostel.id} className="p-4">{hostel.name}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr><td className="p-4 font-semibold">Type</td>{rows.map((hostel) => <td key={hostel.id} className="p-4">{typeLabel(hostel.type)}</td>)}</tr>
              <tr><td className="p-4 font-semibold">Monthly rent</td>{rows.map((hostel) => <td key={hostel.id} className="p-4">{money(hostel.rent)}</td>)}</tr>
              <tr><td className="p-4 font-semibold">Distance</td>{rows.map((hostel) => <td key={hostel.id} className="p-4">{hostel.km} km</td>)}</tr>
              <tr><td className="p-4 font-semibold">Facilities</td>{rows.map((hostel) => <td key={hostel.id} className="p-4">{hostel.facilities.join(", ")}</td>)}</tr>
              <tr><td className="p-4 font-semibold"> </td>{rows.map((hostel) => <td key={hostel.id} className="p-4"><Link to="/hostels/$id" params={{ id: hostel.id }} className="font-semibold text-pine">Open</Link></td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4"><Secondary to="/results">Add more hostels</Secondary></div>
    </Page>
  );
}

export function SavedPage() {
  const saved = usePrototype((state) => state.saved);
  const account = usePrototype((state) => state.account);
  const { hostels, status } = useSavedHostels(saved);
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/explore" /><p className="text-sm text-muted">Your shortlist</p></div>
      <h1 className="text-3xl font-extrabold">Saved hostels</h1>
      {!account ? <p className="mt-2">Guests can look, but saving needs a student login.</p> : null}
      {status === "loading" ? <p className="mt-4">Loading saved listings…</p> : null}
      {status === "ready" && hostels.length === 0 ? <p className="mt-4">Nothing saved is currently public. Unpaid or expired listings are hidden.</p> : null}
      {hostels.length > 0 ? (
        <div className="mt-4 grid gap-3">
          {hostels.map((hostel) => (
            <article key={hostel.id} className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-surface p-3">
              <img src={hostel.photos[0] || "/hostels/room.jpg"} alt="" className="h-20 w-28 rounded-2xl object-cover" />
              <div className="min-w-40 flex-1">
                <p className="text-xs font-semibold text-pine">{typeLabel(hostel.audience).toUpperCase()}{hostel.sample ? " · Sample" : ""}</p>
                <h2 className="text-lg font-extrabold">{hostel.title}</h2>
                <p className="text-sm text-muted">{money(hostel.rentAmount)} / mo · {hostel.distanceKm ?? "—"} km straight line</p>
              </div>
              <Secondary to={`/hostels/${hostel.id}`}>Open</Secondary>
              <button type="button" className="min-h-12 rounded-2xl border border-line px-4 text-sm font-semibold" onClick={() => usePrototype.getState().toggleSaved(hostel.id)}>Remove</button>
            </article>
          ))}
        </div>
      ) : null}
      <div className="mt-4"><Secondary to="/explore">Explore more hostels</Secondary></div>
    </Page>
  );
}

export function ScanPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  function go(value: string) {
    const hostel = hostelByCode(value);
    if (!hostel) {
      setError("That code is not in the demo. Try HF-GREEN-VIEW.");
      return;
    }
    window.location.assign(`/hostels/${hostel.id}`);
  }
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/explore" /><p className="text-sm text-muted">Discover / QR</p></div>
      <h1 className="text-3xl font-extrabold">Scan a listing QR</h1>
      <p className="max-w-xl text-sm text-muted">The camera is simulated. A listing code opens the hostel. It is not a payment code.</p>
      <div className="mt-4 grid max-w-lg gap-3 rounded-3xl border border-line bg-surface p-5">
        <div className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-line bg-mint text-center text-sm text-pine">Align a listing QR inside the frame</div>
        <Primary onClick={() => go("HF-GREEN-VIEW")}>Simulate scan</Primary>
        <Field label="Camera unavailable? Enter a code" value={code} onChange={setCode} placeholder="HF-GREEN-VIEW" />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Secondary onClick={() => go(code)}>Look up code</Secondary>
      </div>
    </Page>
  );
}

export function AlertsPage() {
  const notes = usePrototype((state) => state.notes);
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/explore" /><p className="text-sm text-muted">Your account / Alerts</p></div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Notifications</h1>
          <p className="text-sm text-muted">{notes.filter((note) => !note.read).length} unread</p>
        </div>
        <Secondary onClick={() => usePrototype.getState().markNotesRead()}>Mark all as read</Secondary>
      </div>
      <ol className="mt-4 grid gap-3">
        {notes.map((note, index) => (
          <li key={note.id} className="rounded-3xl border border-line bg-surface p-4">
            <p className="text-xs font-semibold text-pine">{String(index + 1).padStart(2, "0")} {note.read ? "· Read" : "· New"}</p>
            <h2 className="font-extrabold">{note.title}</h2>
            <p className="text-sm text-muted">{note.body}</p>
          </li>
        ))}
      </ol>
    </Page>
  );
}

export function ProfilePage() {
  const account = usePrototype((state) => state.account);
  const [name, setName] = useState(account?.name ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  if (!account) {
    return (
      <Page>
        <h1 className="text-3xl font-extrabold">Profile & settings</h1>
        <p className="mt-2">You are browsing as a guest.</p>
        <div className="mt-4 flex gap-2"><Primary to="/login">Log in</Primary><Secondary to="/signup">Create account</Secondary></div>
      </Page>
    );
  }
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/explore" /><p className="text-sm text-muted">Your account / Settings</p></div>
      <h1 className="text-3xl font-extrabold">Profile & settings</h1>
      <form
        className="mt-4 grid max-w-lg gap-3 rounded-3xl border border-line bg-surface p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || !email.includes("@")) {
            usePrototype.getState().say("Keep a name and an email on the profile.");
            return;
          }
          usePrototype.getState().signIn({ ...account, name: name.trim(), email: email.trim() });
          usePrototype.getState().say("Profile updated on this browser.");
        }}
      >
        <Field label="Full name" value={name} onChange={setName} />
        <Field label="Email address" value={email} onChange={setEmail} type="email" />
        <p className="text-sm text-muted">Role: {account.role}. Hostel type: {typeLabel(account.hostelType)}.</p>
        <Primary type="submit">Save profile</Primary>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-full bg-mint px-4 text-sm font-semibold text-pine" onClick={() => usePrototype.getState().open("theme")}>Display theme</button>
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold" onClick={() => usePrototype.getState().open("type")}>Hostel type</button>
        <Secondary to="/help">Help & safety</Secondary>
        <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold" onClick={() => usePrototype.getState().open("logout")}>Log out</button>
        <button type="button" className="min-h-11 rounded-full border border-danger px-4 text-sm font-semibold text-danger" onClick={() => usePrototype.getState().open("delete-account")}>Delete demo account</button>
      </div>
    </Page>
  );
}

export function HelpPage() {
  const [open, setOpen] = useState(0);
  const items = [
    ["What should I check before a visit?", "Confirm the address, visiting hours and who will meet you. Share the plan with someone you trust."],
    ["Does HostelFinder inspect hostels?", "No. Photos, rents and reviews in this prototype are sample data."],
    ["What if a listing looks wrong?", "Ask the owner to confirm the details. HostelFinder does not inspect hostels and does not take reports."],
    ["Is the phone number real?", "No. Every number on this prototype is 0300 000 0000 and cannot be called."],
  ];
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/profile" /><p className="text-sm text-muted">Resources / Student safety</p></div>
      <h1 className="text-3xl font-extrabold">Help & safety</h1>
      <div className="mt-4 grid max-w-2xl gap-2">
        {items.map(([title, body], index) => (
          <div key={title} className="rounded-3xl border border-line bg-surface">
            <button type="button" className="flex min-h-12 w-full items-center justify-between px-4 text-left font-semibold" aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}>
              {title}<span>{open === index ? "⌃" : "⌄"}</span>
            </button>
            {open === index ? <p className="px-4 pb-4 text-sm text-muted">{body}</p> : null}
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Secondary to="/privacy">Privacy note</Secondary>
        <Secondary to="/terms">Terms</Secondary>
      </div>
    </Page>
  );
}

export function PrinciplesPage() {
  const items = [
    ["Visibility of system status", "Filters, visit status and listing progress stay on screen."],
    ["Match between system and the world", "1, 3 and 5 km are straight-line distances, and the copy says so."],
    ["User control", "You can cancel a visit, remove a save, and log out without losing the shortlist."],
    ["Consistency", "Student and owner tools use the same pine buttons and the same back control."],
    ["Error prevention", "Password, hostel type and the human check are required before an account exists."],
    ["Recognition rather than recall", "Campus, radius and price stay visible while you compare."],
    ["Flexibility", "List, map, voice phrase and QR code all reach the same hostel."],
  ];
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/help" /><p className="text-sm text-muted">Blueprint / Usability</p></div>
      <h1 className="text-3xl font-extrabold">HCI principles</h1>
      <ol className="mt-4 grid gap-3 md:grid-cols-2">
        {items.map(([title, body], index) => (
          <li key={title} className="rounded-3xl border border-line bg-surface p-4">
            <p className="text-xs font-semibold text-pine">{String(index + 1).padStart(2, "0")}</p>
            <h2 className="font-extrabold">{title}</h2>
            <p className="text-sm text-muted">{body}</p>
          </li>
        ))}
      </ol>
    </Page>
  );
}

export function MessagesPage() {
  const messages = usePrototype((state) => state.messages);
  const account = usePrototype((state) => state.account);
  const [text, setText] = useState("");
  const replies = ["Is breakfast included?", "Can I visit on Saturday?", "How many beds are free?"];
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to={account?.role === "owner" ? "/owner" : "/explore"} /><p className="text-sm text-muted">Communication / Inbox</p></div>
      <h1 className="text-3xl font-extrabold">Messages</h1>
      <p className="text-sm text-muted">Demo conversation about Green View Hostel. Nothing is delivered to a phone.</p>
      <div className="mt-4 grid max-w-xl gap-2 rounded-3xl border border-line bg-surface p-4">
        {messages.map((message, index) => (
          <p key={index} className={"max-w-[80%] rounded-2xl px-3 py-2 text-sm " + (message.from === "owner" ? "bg-mint text-ink" : "ml-auto bg-pine text-on-pine")}>
            <span className="block text-xs font-semibold">{message.from === "owner" ? "Owner" : "Student"}</span>
            {message.text}
          </p>
        ))}
      </div>
      <div className="mt-3 flex max-w-xl flex-wrap gap-2">
        {replies.map((reply) => (
          <button key={reply} type="button" className="min-h-10 rounded-full border border-line px-3 text-sm" onClick={() => usePrototype.getState().sendMessage(account?.role === "owner" ? "owner" : "student", reply)}>{reply}</button>
        ))}
      </div>
      <form className="mt-3 flex max-w-xl gap-2" onSubmit={(event) => { event.preventDefault(); if (!text.trim()) return; usePrototype.getState().sendMessage(account?.role === "owner" ? "owner" : "student", text.trim()); setText(""); }}>
        <input className="min-h-12 flex-1 rounded-2xl border border-line bg-surface px-3" value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a sample message" />
        <button type="submit" className="min-h-12 rounded-2xl bg-pine px-4 text-sm font-semibold text-on-pine">Send</button>
      </form>
    </Page>
  );
}

type DeskListing = {
  id: string;
  title: string;
  vacancies: number | null;
  paymentStatus: "pending" | "paid" | "failed";
  paymentReference: string | null;
  paidUntil: string | null;
  status: string;
  photos: string[];
  rentAmount: number;
  address: string;
  contactPhone: string;
  description: string;
  audience: HostelType;
};

export function OwnerPage() {
  const [listings, setListings] = useState<DeskListing[]>([]);
  const [queue, setQueue] = useState<Array<DeskListing & { ownerEmail?: string | null }>>([]);
  const [admin, setAdmin] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      const desk = await fetchDesk();
      if (!desk || typeof desk !== "object" || !("ok" in desk) || !desk.ok) {
        setDenied(true);
        return;
      }
      setListings(desk.listings as DeskListing[]);
      setAdmin(Boolean(desk.isReviewer));
      if (desk.isReviewer) {
        const review = await fetchReview();
        if (review && typeof review === "object" && "ok" in review && review.ok && "listings" in review) {
          setQueue(review.listings as Array<DeskListing & { ownerEmail?: string | null }>);
        }
      }
    } catch {
      setDenied(true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (denied) return <NeedOwner />;
  const beds = listings.reduce((sum, listing) => sum + (listing.vacancies ?? 0), 0);
  const due = listings.some((listing) => listing.paymentStatus !== "paid");
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/explore" /><p className="text-sm text-muted">Owner workspace / Overview</p></div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{admin ? "Administrator" : "Owner dashboard"}</h1>
          <p className="text-sm text-muted">{admin ? "Confirm fees. This account cannot advertise." : "Draft listings stay hidden until the fee is confirmed."}</p>
        </div>
        {admin ? null : <Primary to="/owner/new">+ Add listing</Primary>}
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="My listings" value={String(admin ? queue.length : listings.length)} note={admin ? "Fees waiting" : "Drafts and public listings"} />
        <Stat label="Vacant beds" value={String(beds)} note="Blank vacancies are not counted as zero" />
        <Stat label="Monthly fee" value={due ? "Due" : "Active"} note="PKR 2,000 for 30 days" />
      </div>
      {admin ? (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4">
          <h2 className="text-xl font-extrabold">Fees to confirm</h2>
          <div className="mt-3 grid gap-3">
            {queue.length === 0 ? <p>No reference is waiting.</p> : queue.map((listing) => (
              <article key={listing.id} className="grid items-center gap-3 rounded-2xl bg-bg p-3 md:grid-cols-[1.4fr_auto_auto]">
                <div>
                  <h3 className="font-extrabold">{listing.title}</h3>
                  <p className="text-sm text-muted">{listing.ownerEmail || "Owner"} · {listing.paymentReference || "No reference yet"}</p>
                </div>
                <p className="font-semibold text-danger">Pending</p>
                <button
                  type="button"
                  className="min-h-10 rounded-2xl bg-pine px-3 text-sm font-semibold text-on-pine disabled:opacity-50"
                  disabled={!listing.paymentReference}
                  onClick={() => {
                    void postDecision({ data: { id: listing.id, action: "confirm" } }).then((result) => {
                      if (result && typeof result === "object" && "ok" in result && result.ok) void load();
                      else setError(result && typeof result === "object" && "error" in result ? String(result.error) : "Could not confirm that fee.");
                    });
                  }}
                >
                  Confirm fee
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4">
          <h2 className="text-xl font-extrabold">My listings</h2>
          <div className="mt-3 grid gap-3">
            {listings.length === 0 ? <p>No listings yet. Add one. It stays a draft until the fee is confirmed.</p> : listings.map((listing) => (
              <article key={listing.id} className="grid items-center gap-3 rounded-2xl bg-bg p-3 md:grid-cols-[1.4fr_auto_auto_auto]">
                <div className="flex items-center gap-3">
                  <img src={listing.photos[0] || "/hostels/room.jpg"} alt="" className="h-14 w-16 rounded-xl object-cover" />
                  <div>
                    <h3 className="font-extrabold">{listing.title}</h3>
                    <p className="text-sm text-muted">{listing.status === "published" && listing.paymentStatus === "paid" ? "Public" : "Draft · hidden from search"}</p>
                  </div>
                </div>
                <p>{listing.vacancies === null ? "Vacancy not reported" : `${listing.vacancies} beds`}</p>
                <p className={listing.paymentStatus === "paid" ? "font-semibold text-pine" : "font-semibold text-danger"}>{listing.paymentStatus === "paid" ? "Fee current" : listing.paymentReference ? "Waiting for admin" : "Fee due"}</p>
                <div className="flex flex-wrap gap-2">
                  <Secondary to={`/owner/edit/${listing.id}`}>Edit</Secondary>
                  {listing.paymentStatus === "paid" ? null : <Secondary to="/owner/fee">Submit reference</Secondary>}
                  <button type="button" className="min-h-10 rounded-2xl border border-line px-3 text-sm font-semibold" onClick={() => { void postDeleteListing({ data: { id: listing.id } }).then(() => load()); }}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}

export function BookingsPage() {
  const account = usePrototype((state) => state.account);
  const visits = usePrototype((state) => state.visits);
  if (account?.role !== "owner") return <NeedOwner />;
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/owner" /><p className="text-sm text-muted">Owner workspace / Visits</p></div>
      <h1 className="text-3xl font-extrabold">Booking requests</h1>
      <div className="mt-4 grid gap-3">
        {visits.length === 0 ? <p>No visit requests.</p> : visits.map((visit) => {
          const hostel = hostelById(visit.hostelId);
          return (
            <article key={visit.id} className="rounded-3xl border border-line bg-surface p-4">
              <p className="font-extrabold">Demo Student</p>
              <p>{hostel?.name ?? "Hostel"} · {visit.day} · {visit.time}</p>
              <p className="text-sm font-semibold text-pine">{visit.status}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="min-h-11 rounded-2xl bg-pine px-4 text-sm font-semibold text-on-pine" onClick={() => { usePrototype.getState().setVisitStatus(visit.id, "Accepted"); usePrototype.getState().pushNote("Visit accepted", `${hostel?.name ?? "A hostel"} accepted ${visit.day}.`); }}>Accept</button>
                <button type="button" className="min-h-11 rounded-2xl border border-line px-4 text-sm font-semibold" onClick={() => usePrototype.getState().setVisitStatus(visit.id, "Rejected")}>Reject</button>
              </div>
            </article>
          );
        })}
      </div>
    </Page>
  );
}

export function FeePage() {
  const [due, setDue] = useState<DeskListing | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    void fetchDesk().then((desk) => {
      if (!desk || typeof desk !== "object" || !("ok" in desk) || !desk.ok) return;
      const waiting = (desk.listings as DeskListing[]).find((listing) => listing.paymentStatus !== "paid");
      setDue(waiting ?? null);
      if (waiting?.paymentReference) setReference(waiting.paymentReference);
    }).catch(() => setError("Log in as an owner to submit a fee reference."));
  }, []);
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/owner" /><p className="text-sm text-muted">Owner workspace / Monthly fee</p></div>
      <h1 className="text-3xl font-extrabold">Monthly fee</h1>
      <p className="max-w-xl text-sm text-muted">The fee is PKR 2,000 for 30 days. Enter the receipt reference. An administrator confirms it. An owner cannot mark it paid.</p>
      <section className="mt-4 max-w-lg rounded-3xl border border-line bg-surface p-5">
        <h2 className="text-xl font-extrabold">{due?.title ?? "No listing is waiting for a fee"}</h2>
        <p className="mt-1 text-2xl font-extrabold text-pine">Rs 2,000</p>
        <p className="text-sm text-muted">Per advertisement · 30 days · manual confirmation</p>
        {due ? <Field label="Receipt reference" value={reference} onChange={setReference} placeholder="For example RCPT-8841" /> : null}
        {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
        {notice ? <p role="status" className="mt-3 text-sm text-pine">{notice}</p> : null}
        <div className="mt-4">
          <button
            type="button"
            className="min-h-12 w-full rounded-2xl bg-pine text-sm font-semibold text-on-pine"
            onClick={() => {
              if (!due) return;
              void patchListing({ data: { id: due.id, patch: { paymentReference: reference } } }).then((result) => {
                if (result && typeof result === "object" && "ok" in result && result.ok) {
                  setNotice("notice" in result ? String(result.notice) : "Reference saved.");
                  setError("");
                } else {
                  setError(result && typeof result === "object" && "error" in result ? String(result.error) : "The reference was not saved.");
                }
              });
            }}
          >
            Submit reference
          </button>
        </div>
      </section>
    </Page>
  );
}

export function PaidPage() {
  const listing = usePrototype((state) => state.listings.find((item) => item.paid));
  return (
    <Page>
      <div className="mb-4"><Back to="/owner" /></div>
      <section className="max-w-lg rounded-3xl border border-line bg-surface p-6">
        <p className="text-sm font-semibold text-pine">Fee</p>
        <h1 className="mt-1 text-3xl font-extrabold">Waiting for an administrator</h1>
        <p className="mt-2">A reference is not paid until an administrator confirms it. An owner cannot mark it paid.</p>
        <p className="mt-2 font-semibold">{listing?.name ?? "Listing"} · Rs 2,000 · 30 days (sample)</p>
        <div className="mt-4"><Primary to="/owner">Back to dashboard</Primary></div>
      </section>
    </Page>
  );
}

export function NewListingPage() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [lat, setLat] = useState("33.6462");
  const [lng, setLng] = useState("72.9904");
  const [description, setDescription] = useState("");
  const [rent, setRent] = useState("15000");
  const [vacancies, setVacancies] = useState("");
  const [type, setType] = useState<HostelType>("boys");
  const [facilities, setFacilities] = useState<string[]>(["Wi-Fi"]);
  const [error, setError] = useState("");
  const steps = ["Details", "Photos", "Facilities", "Review"];
  const facilityChoices = ["Wi-Fi", "Mess", "Laundry", "Study room"];
  function next() {
    if (step === 0 && (name.trim().length < 3 || address.trim().length < 5 || description.trim().length < 10)) {
      setError("Add a name, an address, and a description of at least 10 characters.");
      return;
    }
    setError("");
    setStep((value) => Math.min(3, value + 1));
  }
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/owner" /><p className="text-sm text-muted">Owner workspace / Create listing</p></div>
      <h1 className="text-3xl font-extrabold">{steps[step] === "Details" ? "Add listing details" : steps[step] === "Photos" ? "Add listing photos" : steps[step] === "Facilities" ? "Set facilities and rent" : "Review your listing"}</h1>
      <ol className="mt-3 flex flex-wrap gap-2">
        {steps.map((label, index) => <li key={label}><button type="button" className={"min-h-10 rounded-full px-3 text-sm font-semibold " + (step === index ? "bg-pine text-on-pine" : "bg-mint text-pine")} onClick={() => setStep(index)}>{index + 1} {label}</button></li>)}
      </ol>
      <div className="mt-4 max-w-xl rounded-3xl border border-line bg-surface p-5">
        {step === 0 ? (
          <div className="grid gap-3">
            <Field label="Hostel name" value={name} onChange={setName} />
            <Field label="Street address" value={address} onChange={setAddress} />
            <Field label="Description" value={description} onChange={setDescription} placeholder="What a student should know" />
            <Field label="Contact phone" value={phone} onChange={setPhone} placeholder="03001234567" />
            <Field label="Latitude" value={lat} onChange={setLat} />
            <Field label="Longitude" value={lng} onChange={setLng} />
            <p className="text-xs text-muted">Coordinates are what you enter. They are not surveyed.</p>
          </div>
        ) : null}
        {step === 1 ? (
          <div className="grid gap-3">
            <p className="text-sm text-muted">Photos can be added after the draft is saved. The listing is not public yet.</p>
          </div>
        ) : null}
        {step === 2 ? (
          <div className="grid gap-3">
            <Field label="Monthly rent (PKR)" value={rent} onChange={setRent} />
            <Field label="Vacant beds (leave blank if unknown)" value={vacancies} onChange={setVacancies} />
            <button type="button" className="min-h-11 rounded-2xl border border-line text-sm font-semibold" onClick={() => setType((current) => (current === "boys" ? "girls" : current === "girls" ? "any" : "boys"))}>Hostel type: {typeLabel(type)}</button>
            <div className="flex flex-wrap gap-2">
              {facilityChoices.map((item) => (
                <button key={item} type="button" aria-pressed={facilities.includes(item)} className={"min-h-10 rounded-full px-3 text-sm font-semibold " + (facilities.includes(item) ? "bg-pine text-on-pine" : "border border-line")} onClick={() => setFacilities((current) => current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item])}>{item}</button>
              ))}
            </div>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="grid gap-2 text-sm">
            <p className="text-lg font-extrabold">{name || "Untitled hostel"}</p>
            <p>{address}</p>
            <p>{money(Number(rent) || 0)} / month · {vacancies === "" ? "vacancy not reported" : `${vacancies} beds`} · {typeLabel(type)}</p>
            <p>{facilities.join(" · ") || "No facilities selected"}</p>
            <p className="text-muted">This saves a draft. Students will not see it until an administrator confirms the fee.</p>
          </div>
        ) : null}
        {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
        <div className="mt-4 flex gap-2">
          {step > 0 ? <Secondary onClick={() => setStep((value) => value - 1)}>Previous</Secondary> : null}
          {step < 3 ? <button type="button" className="min-h-12 flex-1 rounded-2xl bg-pine text-sm font-semibold text-on-pine" onClick={next}>Continue</button> : (
            <button
              type="button"
              className="min-h-12 flex-1 rounded-2xl bg-pine text-sm font-semibold text-on-pine"
              onClick={() => {
                void postListing({
                  data: {
                    title: name.trim(),
                    address: address.trim(),
                    description: description.trim(),
                    contactPhone: phone,
                    lat: Number(lat),
                    lng: Number(lng),
                    rentAmount: Number(rent),
                    vacancies: vacancies === "" ? null : Number(vacancies),
                    audience: type,
                    facilities,
                  },
                }).then((result) => {
                  if (result && typeof result === "object" && "ok" in result && result.ok) {
                    window.location.assign("/owner/fee");
                    return;
                  }
                  const fields = result && typeof result === "object" && "fields" in result ? result.fields as Record<string, string> : null;
                  setError(fields ? Object.values(fields).join(" ") : result && typeof result === "object" && "error" in result ? String(result.error) : "The draft was not saved. Log in as an owner first.");
                }).catch(() => setError("The draft was not saved. Log in as an owner first."));
              }}
            >
              Save draft
            </button>
          )}
        </div>
      </div>
    </Page>
  );
}

export function EditListingPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [rent, setRent] = useState("");
  const [vacancies, setVacancies] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void fetchDesk().then((desk) => {
      if (!desk || typeof desk !== "object" || !("ok" in desk) || !desk.ok) return;
      const listing = (desk.listings as DeskListing[]).find((item) => item.id === id);
      if (!listing) return;
      setName(listing.title);
      setAddress(listing.address);
      setRent(String(listing.rentAmount));
      setVacancies(listing.vacancies === null ? "" : String(listing.vacancies));
      setReady(true);
    }).catch(() => setError("Log in as the owner of this listing."));
  }, [id]);
  if (!ready && !error) return <Page><p>Loading the listing…</p></Page>;
  if (!ready) return <Page><p>{error || "That listing is not on this dashboard."}</p><Secondary to="/owner">Back to dashboard</Secondary></Page>;
  return (
    <Page>
      <div className="mb-4 flex items-center gap-3"><Back to="/owner" /><p className="text-sm text-muted">Owner workspace / Edit</p></div>
      <h1 className="text-3xl font-extrabold">Edit listing</h1>
      <form
        className="mt-4 grid max-w-lg gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void patchListing({
            data: {
              id,
              patch: {
                title: name,
                address,
                rentAmount: Number(rent),
                vacancies: vacancies === "" ? null : Number(vacancies),
              },
            },
          }).then((result) => {
            if (result && typeof result === "object" && "ok" in result && result.ok) {
              window.location.assign("/owner");
              return;
            }
            setError(result && typeof result === "object" && "error" in result ? String(result.error) : "The listing was not saved.");
          });
        }}
      >
        <Field label="Hostel name" value={name} onChange={setName} />
        <Field label="Street address" value={address} onChange={setAddress} />
        <Field label="Monthly rent (PKR)" value={rent} onChange={setRent} />
        <Field label="Vacant beds (blank if unknown)" value={vacancies} onChange={setVacancies} />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Primary type="submit">Save changes</Primary>
      </form>
    </Page>
  );
}

function NeedOwner() {
  return (
    <Page>
      <h1 className="text-3xl font-extrabold">Owner workspace</h1>
      <p className="mt-2 max-w-lg">This desk is for a hostel owner account. Students stay on the search side.</p>
      <div className="mt-4 flex max-w-sm gap-2">
        <Primary to="/login">Log in as owner</Primary>
        <Secondary to="/signup">Create owner account</Secondary>
      </div>
    </Page>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-3xl font-extrabold text-pine">{value}</p>
      <p className="text-sm text-muted">{note}</p>
    </div>
  );
}

function HeroCopy({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <section className="rounded-3xl bg-hero p-8 text-on-hero">
      <p className="text-xs font-semibold">{kicker}</p>
      <h2 className="mt-3 text-4xl font-extrabold tracking-tight">{title}</h2>
      <p className="mt-3 max-w-md text-sm">{body}</p>
    </section>
  );
}

function Field({ label, value, onChange, placeholder, type = "text", name }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; name?: string }) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      <input name={name} className="min-h-12 rounded-2xl border border-line bg-surface px-3 font-normal" type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function useClientFlag(key: string, value: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(new URLSearchParams(window.location.search).get(key) === value);
  }, [key, value]);
  return on;
}

function useRoleQuery(): "student" | "owner" | "admin" {
  const [role, setRole] = useState<"student" | "owner" | "admin">("student");
  useEffect(() => {
    const stored = sessionStorage.getItem("hf-role");
    if (stored === "owner" || stored === "admin") setRole(stored);
  }, []);
  return role;
}
