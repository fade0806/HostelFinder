import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { vacancyFromInput } from "../vacancy.js";
import PointMap from "../PointMap.jsx";

const blank = {
  title: "",
  address: "",
  lat: "",
  lng: "",
  rentAmount: "",
  description: "",
  facilities: "",
  vacancies: "",
  contactPhone: "",
};

export default function DashboardPage({ user, ready }) {
  const [listings, setListings] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [notice, setNotice] = useState("");

  async function load() {
    const data = await api("/api/owner/listings");
    setListings(data.listings);
  }

  useEffect(() => {
    if (!user) return;
    load().catch((reason) => setError(reason.message));
  }, [user]);

  if (!ready) return <main className="page"><p className="empty">Loading.</p></main>;
  if (!user) {
    return (
      <main className="page narrow">
        <h1>Owner dashboard</h1>
        <p>Sign in with a hostel owner account to post a listing.</p>
        <Link to="/account">Owner sign in</Link>
      </main>
    );
  }
  if (user.role === "student") {
    return (
      <main className="page narrow">
        <h1>Owner dashboard</h1>
        <p>This account is a student. It can search and save hostels, not post them.</p>
        <Link to="/">Back to search</Link>
      </main>
    );
  }

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function createListing(event) {
    event.preventDefault();
    setError("");
    setFields({});
    setNotice("");
    try {
      await api("/api/owner/listings", {
        method: "POST",
        body: {
          title: form.title,
          address: form.address,
          lat: Number(form.lat),
          lng: Number(form.lng),
          rentAmount: Number(form.rentAmount),
          description: form.description,
          facilities: form.facilities,
          vacancies: form.vacancies === "" ? null : Number(form.vacancies),
          contactPhone: form.contactPhone,
        },
      });
      setForm(blank);
      setNotice("Saved. It stays hidden until an administrator confirms the monthly fee.");
      await load();
    } catch (reason) {
      setError(reason.message);
      setFields(reason.fields || {});
    }
  }

  async function runAction(work, success) {
    setError("");
    try {
      await work();
      if (success) setNotice(success);
      await load();
    } catch (reason) {
      setError(reason.message);
    }
  }

  function feeIsCurrent(listing) {
    return listing.paymentStatus === "paid" && listing.paidUntil && new Date(listing.paidUntil).getTime() > Date.now();
  }

  return (
    <main className="page">
      <h1>Your listings</h1>
      <p className="lede">Signed in as {user.email}. A listing is public only while its monthly fee is confirmed.</p>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      {notice ? <p className="note">{notice}</p> : null}

      {listings.length === 0 ? <p className="empty">You have not posted a hostel yet.</p> : null}
      <div className="list">
        {listings.map((listing) => (
          <article key={listing.id} className="card static">
            <div>
              <h3>{listing.title}</h3>
              <p>{feeIsCurrent(listing) ? "Fee current" : listing.paymentStatus === "paid" ? "Fee expired" : listing.paymentStatus} · {listing.status}</p>
              <p>{listing.rentAmount.toLocaleString("en-PK")} PKR / month · {listing.address}</p>
              <div className="row">
                <button type="button" onClick={() => runAction(() => api(`/api/owner/listings/${listing.id}`, { method: "PATCH", body: { status: listing.status === "published" ? "unpublished" : "published" } }))}>
                  {listing.status === "published" ? "Unpublish" : "Publish"}
                </button>
                <label>
                  Vacancies
                  <input
                    type="number"
                    min="0"
                    placeholder="Unknown"
                    defaultValue={listing.vacancies ?? ""}
                    onBlur={(event) => {
                      const parsed = vacancyFromInput(event.target.value);
                      if (parsed && typeof parsed === "object") {
                        setError(parsed.error);
                        return;
                      }
                      runAction(() => api(`/api/owner/listings/${listing.id}`, { method: "PATCH", body: { vacancies: parsed } }));
                    }}
                  />
                </label>
              </div>
              {feeIsCurrent(listing) ? (
                <p>Paid until {new Date(listing.paidUntil).toLocaleDateString()}. Days already paid are kept if you renew early.</p>
              ) : (
                <p>{listing.paymentStatus === "paid" ? "Expired. It is hidden until a new receipt is confirmed." : `${listing.paymentStatus} · not in public search`}</p>
              )}
              <form
                className="row"
                onSubmit={(event) => {
                  event.preventDefault();
                  const paymentReference = new FormData(event.currentTarget).get("paymentReference");
                  runAction(
                    () => api(`/api/owner/listings/${listing.id}`, { method: "PATCH", body: { paymentReference } }),
                    feeIsCurrent(listing)
                      ? "Renewal reference saved. The current paid days stay until an administrator confirms the new receipt."
                      : "Reference saved. It stays hidden until an administrator confirms it.",
                  );
                }}
              >
                <input name="paymentReference" placeholder="Receipt reference" required minLength={4} />
                <button type="submit">{feeIsCurrent(listing) ? "Renew" : "Submit reference"}</button>
              </form>
              <label className="file">
                Add photos
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) => {
                    const files = event.target.files;
                    if (!files || files.length === 0) return;
                    const body = new FormData();
                    for (const file of files) body.append("photos", file);
                    runAction(() => api(`/api/owner/listings/${listing.id}/photos`, { method: "POST", body }));
                  }}
                />
              </label>
            </div>
          </article>
        ))}
      </div>

      <h2>New listing</h2>
      <form className="stack" onSubmit={createListing}>
        <Field label="Title" name="title" value={form.title} onChange={update} error={fields.title} />
        <Field label="Address" name="address" value={form.address} onChange={update} error={fields.address} />
        <div className="row">
          <Field label="Latitude" name="lat" value={form.lat} onChange={update} error={fields.lat} />
          <Field label="Longitude" name="lng" value={form.lng} onChange={update} error={fields.lng} />
        </div>
        <p className="note">Or click the map. The pin must stay inside Rawalpindi or Islamabad.</p>
        <PointMap
          onPick={(lat, lng) => {
            setForm((current) => ({ ...current, lat, lng }));
          }}
        />
        <Field label="Rent in PKR per month" name="rentAmount" value={form.rentAmount} onChange={update} error={fields.rentAmount} />
        <label>
          Description
          <textarea name="description" value={form.description} onChange={update} required minLength={10} />
          {fields.description ? <span className="field-error">{fields.description}</span> : null}
        </label>
        <Field label="Facilities, separated by commas" name="facilities" value={form.facilities} onChange={update} error={fields.facilities} />
        <Field label="Vacancies" name="vacancies" value={form.vacancies} onChange={update} error={fields.vacancies} />
        <Field label="Contact phone" name="contactPhone" value={form.contactPhone} onChange={update} error={fields.contactPhone} />
        <button className="primary" type="submit">Save listing</button>
      </form>
    </main>
  );
}

function Field({ label, error, ...props }) {
  return (
    <label>
      {label}
      <input {...props} required={props.name !== "facilities" && props.name !== "vacancies"} />
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  );
}
