import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Banner, Field, controlClass, pkr } from "@/components/hostel-bits";
import { MapPane } from "@/components/map-pane";
import { fetchDesk, patchListing, postListing, postPhoto, postDeleteAccount } from "@/lib/hostels/api";
import { FACILITIES, UNIVERSITIES, type Audience } from "@/lib/hostels/catalog";
import { offsetKm } from "@/lib/hostels/geo";
import { signOut, authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { listingStanding } from "@/lib/hostels/standing";
import { RedirectToSignIn } from "@/lib/auth/gates";

type DeskData = Extract<Awaited<ReturnType<typeof fetchDesk>>, { ok: true }>;
type Listing = DeskData["listings"][number];

const blank = {
  title: "",
  address: "",
  lat: "",
  lng: "",
  rentAmount: "",
  description: "",
  facilities: [] as string[],
  vacancies: "",
  contactPhone: "",
  audience: "any" as Audience,
};

async function fileToJpeg(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP photo.");
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That photo could not be read."));
    image.src = dataUrl;
  });
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the photo.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let quality = 0.72;
  let url = canvas.toDataURL("image/jpeg", quality);
  while (url.length > 230_000 && quality > 0.42) {
    quality -= 0.08;
    url = canvas.toDataURL("image/jpeg", quality);
  }
  if (url.length > 250_000) throw new Error("That photo is still too large. Try a smaller one.");
  return url;
}

export function DeskScreen() {
  const { user, isPending } = useCurrentUserState();
  const [desk, setDesk] = useState<DeskData | null>(null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "" });

  async function load() {
    const data = await fetchDesk();
    if (!data.ok) {
      setError(data.error);
      return;
    }
    setDesk(data);
  }

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user]);

  if (isPending) return <p className="text-muted">Loading account.</p>;
  if (!user) return <RedirectToSignIn />;

  function fillFromCampus(universityId: string) {
    const campus = UNIVERSITIES.find((item) => item.id === universityId);
    if (!campus) return;
    const point = offsetKm(campus.lat, campus.lng, 0.4, 0);
    setForm((current) => ({
      ...current,
      lat: point.lat.toFixed(6),
      lng: point.lng.toFixed(6),
      address: current.address || `Near ${campus.name}`,
    }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFields({});
    setNotice("");
    const body = {
      title: form.title,
      address: form.address,
      lat: Number(form.lat),
      lng: Number(form.lng),
      rentAmount: Number(form.rentAmount),
      description: form.description,
      facilities: form.facilities,
      vacancies: form.vacancies === "" ? null : Number(form.vacancies),
      contactPhone: form.contactPhone,
      audience: form.audience,
    };
    const result = editing
      ? await patchListing({ data: { id: editing, patch: body } })
      : await postListing({ data: body });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      const fieldErrors =
        "fields" in result && result.fields ? (result.fields as Record<string, string>) : {};
      setFields(fieldErrors);
      return;
    }
    setNotice("notice" in result && result.notice ? result.notice : "Saved.");
    if (!editing) setForm(blank);
    setEditing(null);
    await load();
  }

  async function run(work: () => Promise<{ ok: boolean; error?: string; notice?: string }>) {
    setError("");
    setNotice("");
    const result = await work();
    if (!result.ok) setError(result.error || "Could not save that change.");
    else if (result.notice) setNotice(result.notice);
    await load();
  }

  const pins =
    form.lat && form.lng && Number.isFinite(Number(form.lat)) && Number.isFinite(Number(form.lng))
      ? [{ id: "draft", lat: Number(form.lat), lng: Number(form.lng), label: form.title || "New pin", kind: "hostel" as const }]
      : [];

  return (
    <div className="grid gap-8">
      <header className="max-w-2xl">
        <h1 className="text-4xl">Your listings</h1>
        <p className="mt-2 text-muted">
          Signed in as {user.primaryEmail ?? user.displayName ?? "owner"}. The monthly advertisement fee is{" "}
          <span className="tabular-nums">{desk ? pkr(desk.feePkr) : "2,000 PKR"}</span>. Pay the operator outside the
          app, then enter the receipt reference. A different reviewer has to confirm it. Confirmation lasts 30 days.
        </p>
        {desk?.isReviewer ? (
          <Link to="/review" className="mt-3 inline-flex min-h-11 items-center font-semibold text-copper no-underline">
            Open the review desk
          </Link>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {desk?.reviewerExists
              ? "A reviewer is already appointed. This account cannot confirm its own advertisement."
              : "No reviewer is appointed yet. Listings cannot be posted until the operator claims that seat from a separate account."}
            {" "}
            <Link to="/review" className="font-semibold text-copper">
              Review desk
            </Link>
          </p>
        )}
      </header>

      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="ok">{notice}</Banner> : null}
      {desk?.listings.some((listing) => listingStanding(listing).expiring) ? (
        <Banner tone="ok">At least one listing expires within 7 days. It leaves search when the 30 days end unless the fee is confirmed again.</Banner>
      ) : null}

      <section className="grid gap-2 border border-line bg-surface p-4 text-sm">
        <h2 className="text-2xl">How a listing becomes public</h2>
        <ol className="grid list-decimal gap-1 pl-5 text-muted">
          <li>Save the listing. A receipt reference alone does not publish it.</li>
          <li>Pay 2,000 PKR to the operator by bank transfer or wallet. The app does not take the money.</li>
          <li>Enter the receipt reference here. Status stays “Pending payment”.</li>
          <li>The reviewer confirms it. Status becomes “Active” for 30 days. Failed, expired, unpublished, and suspended listings stay out of search.</li>
        </ol>
      </section>

      <section className="grid gap-3">
        {desk && desk.listings.length === 0 ? <p className="text-muted">You have not posted a hostel yet.</p> : null}
        {desk?.listings.map((listing) => (
          <OwnerCard
            key={listing.id}
            listing={listing}
            onEdit={() => {
              setEditing(listing.id);
              setForm({
                title: listing.title,
                address: listing.address,
                lat: String(listing.lat),
                lng: String(listing.lng),
                rentAmount: String(listing.rentAmount),
                description: listing.description,
                facilities: listing.facilities,
                vacancies: listing.vacancies === null ? "" : String(listing.vacancies),
                contactPhone: listing.contactPhone,
                audience: listing.audience,
              });
              setNotice("");
              setError("");
            }}
            onStatus={() =>
              void run(() =>
                patchListing({
                  data: { id: listing.id, patch: { status: listing.status === "published" ? "unpublished" : "published" } },
                }),
              )
            }
            onReference={(paymentReference) => void run(() => patchListing({ data: { id: listing.id, patch: { paymentReference } } }))}
            onPhoto={async (file) => {
              try {
                const dataUrl = await fileToJpeg(file);
                await run(() => postPhoto({ data: { id: listing.id, dataUrl } }));
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Could not add that photo.");
              }
            }}
          />
        ))}
      </section>

      <section className="grid gap-4 border border-line bg-surface p-4">
        <h2 className="text-2xl">{editing ? "Edit listing" : "New listing"}</h2>
        <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
          <Field label="Title" error={fields.title}>
            <input className={controlClass} required minLength={3} maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </Field>
          <Field label="Address" error={fields.address}>
            <input className={controlClass} required minLength={5} maxLength={200} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </Field>
          <label className="grid gap-1 text-sm font-semibold">
            Start 400 m north of a campus
            <select
              id="campus-nudge"
              className={controlClass}
              defaultValue=""
              onChange={(event) => fillFromCampus(event.target.value)}
            >
              <option value="">Choose a campus</option>
              {UNIVERSITIES.map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.city}: {campus.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Latitude" error={fields.lat}>
              <input className={controlClass} required inputMode="decimal" value={form.lat} onChange={(event) => setForm({ ...form, lat: event.target.value })} />
            </Field>
            <Field label="Longitude" error={fields.lng}>
              <input className={controlClass} required inputMode="decimal" value={form.lng} onChange={(event) => setForm({ ...form, lng: event.target.value })} />
            </Field>
          </div>
          <MapPane
            label="Pin for this listing"
            pins={pins}
            onPick={(lat, lng) => setForm((current) => ({ ...current, lat: String(lat), lng: String(lng) }))}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Rent in PKR per month" error={fields.rentAmount}>
              <input className={controlClass} required inputMode="numeric" value={form.rentAmount} onChange={(event) => setForm({ ...form, rentAmount: event.target.value })} />
            </Field>
            <Field label="Vacancies" error={fields.vacancies}>
              <input className={controlClass} inputMode="numeric" value={form.vacancies} onChange={(event) => setForm({ ...form, vacancies: event.target.value })} />
            </Field>
            <Field label="Who it is for" error={fields.audience}>
              <select className={controlClass} value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value as Audience })}>
                <option value="any">Anyone</option>
                <option value="boys">Boys</option>
                <option value="girls">Girls</option>
              </select>
            </Field>
          </div>
          <Field label="Description" error={fields.description}>
            <textarea className={`${controlClass} min-h-32 py-2`} required minLength={10} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </Field>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-semibold">Facilities</legend>
            <div className="flex flex-wrap gap-2">
              {FACILITIES.map((item) => {
                const on = form.facilities.includes(item);
                return (
                  <label key={item} className={"inline-flex min-h-11 items-center gap-2 border px-3 text-sm " + (on ? "border-pine bg-ok-bg" : "border-line")}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setForm((current) => ({
                          ...current,
                          facilities: on ? current.facilities.filter((entry) => entry !== item) : [...current.facilities, item],
                        }))
                      }
                    />
                    {item}
                  </label>
                );
              })}
            </div>
            {fields.facilities ? <p className="text-sm text-danger">{fields.facilities}</p> : null}
          </fieldset>
          <Field label="Contact phone" error={fields.contactPhone}>
            <input className={controlClass} required autoComplete="tel" value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="min-h-11 bg-pine px-4 font-semibold text-on-pine disabled:opacity-60">
              {editing ? "Save changes" : "Save listing"}
            </button>
            {editing ? (
              <button
                type="button"
                className="min-h-11 border border-line px-4 font-semibold"
                onClick={() => {
                  setEditing(null);
                  setForm(blank);
                }}
              >
                Cancel edit
              </button>
            ) : null}
          </div>
        </form>
      </section>
      <section className="grid gap-3 border border-line p-4">
        <h2 className="text-2xl">Change password</h2>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            setNotice("");
            if (passwords.next.length < 10 || !/[A-Za-z]/.test(passwords.next) || !/[0-9]/.test(passwords.next)) {
              setError("Use at least 10 characters, with a letter and a number.");
              return;
            }
            setBusy(true);
            void authClient
              .changePassword({ currentPassword: passwords.current, newPassword: passwords.next, revokeOtherSessions: true })
              .then((result) => {
                setBusy(false);
                if (result.error) {
                  setError(result.error.message || "Could not change the password.");
                  return;
                }
                setPasswords({ current: "", next: "" });
                setNotice("Password changed. Other sessions were signed out.");
              })
              .catch(() => {
                setBusy(false);
                setError("Could not change the password.");
              });
          }}
        >
          <label className="grid gap-1 text-sm font-semibold">
            Current password
            <input className={controlClass} type="password" autoComplete="current-password" required value={passwords.current} onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            New password
            <input className={controlClass} type="password" autoComplete="new-password" required minLength={10} maxLength={72} value={passwords.next} onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))} />
          </label>
          <button type="submit" disabled={busy} className="min-h-11 justify-self-start border border-line px-4 font-semibold disabled:opacity-60 sm:col-span-2">
            Change password
          </button>
        </form>
      </section>
      <section className="grid gap-3 border border-line p-4">
        <h2 className="text-2xl">Delete this account</h2>
        {desk?.isReviewer ? (
          <p className="text-sm text-muted">Transfer the review seat before this account can be deleted.</p>
        ) : (
          <>
            <p className="text-sm text-muted">This deletes the login and every listing on this account. It cannot be undone.</p>
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} />
              I understand the listings will be deleted
            </label>
            <button
              type="button"
              disabled={!confirmDelete || busy}
              className="min-h-11 justify-self-start border border-danger px-4 font-semibold text-danger disabled:opacity-60"
              onClick={() => {
                setBusy(true);
                void postDeleteAccount({ data: {} })
                  .then(async (result) => {
                    if (!result.ok) {
                      setError(result.error);
                      setBusy(false);
                      return;
                    }
                    await signOut("/");
                  })
                  .catch(() => {
                    setError("Could not delete the account.");
                    setBusy(false);
                  });
              }}
            >
              Delete account
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function OwnerCard({
  listing,
  onEdit,
  onStatus,
  onReference,
  onPhoto,
}: {
  listing: Listing;
  onEdit: () => void;
  onStatus: () => void;
  onReference: (reference: string) => void;
  onPhoto: (file: File) => void;
}) {
  return (
    <article className="grid gap-3 border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl">{listing.title}</h3>
          <p className="text-sm font-semibold">{listingStanding(listing).label}</p>
          <p className="text-sm text-muted">
            {listingStanding(listing).detail} · {pkr(listing.rentAmount)} / month
          </p>
          <p className="text-sm">{listing.address}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-11 border border-line px-3 text-sm font-semibold" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="min-h-11 border border-line px-3 text-sm font-semibold" onClick={onStatus} disabled={listing.status === "removed"}>
            {listing.status === "published" ? "Unpublish" : listing.status === "removed" ? "Removed" : "Publish"}
          </button>
        </div>
      </div>
      {listing.paymentStatus === "paid" ? (
        <p className="text-sm text-pine">
          Paid until {listing.paidUntil ? new Date(listing.paidUntil).toLocaleDateString("en-PK") : "the recorded date"}.
          Moving the pin more than 200 m sends it back to pending.
        </p>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const reference = String(new FormData(event.currentTarget).get("paymentReference") ?? "");
            onReference(reference);
          }}
        >
          <label className="grid min-w-56 flex-1 gap-1 text-sm font-semibold">
            Receipt reference
            <input name="paymentReference" className={controlClass} required minLength={4} maxLength={80} defaultValue={listing.paymentReference ?? ""} />
          </label>
          <button type="submit" className="min-h-11 border border-pine px-3 text-sm font-semibold text-pine">
            Submit reference
          </button>
        </form>
      )}
      <label className="grid gap-1 text-sm font-semibold">
        Add a photo (JPEG, PNG, or WebP, re-saved as JPEG)
        <input
          className="font-normal"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPhoto(file);
          }}
        />
      </label>
      {listing.photos.length > 0 ? (
        <div className="grid grid-cols-4 gap-2">
          {listing.photos.map((src, index) => (
            <img key={`${listing.id}-${index}`} src={src} alt="" className="h-16 w-full border border-line object-cover" />
          ))}
        </div>
      ) : null}
    </article>
  );
}
