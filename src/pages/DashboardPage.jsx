import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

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
        <p>Sign in to post a hostel.</p>
        <Link to="/account">Owner sign in</Link>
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

  async function setStatus(id, status) {
    await api(`/api/owner/listings/${id}`, { method: "PATCH", body: { status } });
    await load();
  }

  async function saveVacancy(id, value) {
    await api(`/api/owner/listings/${id}`, { method: "PATCH", body: { vacancies: Number(value) } });
    await load();
  }

  async function saveReference(id, paymentReference) {
    await api(`/api/owner/listings/${id}`, { method: "PATCH", body: { paymentReference } });
    setNotice("Reference saved. Payment is still pending until an administrator confirms it.");
    await load();
  }

  async function uploadPhotos(id, fileList) {
    const body = new FormData();
    for (const file of fileList) body.append("photos", file);
    await api(`/api/owner/listings/${id}/photos`, { method: "POST", body });
    await load();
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
              <p>{listing.paymentStatus} · {listing.status}</p>
              <p>{listing.rentAmount.toLocaleString("en-PK")} PKR / month · {listing.address}</p>
              <div className="row">
                <button type="button" onClick={() => setStatus(listing.id, listing.status === "published" ? "unpublished" : "published")}>
                  {listing.status === "published" ? "Unpublish" : "Publish"}
                </button>
                <label>
                  Vacancies
                  <input
                    type="number"
                    min="0"
                    defaultValue={listing.vacancies ?? 0}
                    onBlur={(event) => saveVacancy(listing.id, event.target.value)}
                  />
                </label>
              </div>
              {listing.paymentStatus !== "paid" ? (
                <form
                  className="row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveReference(listing.id, new FormData(event.currentTarget).get("paymentReference"));
                  }}
                >
                  <input name="paymentReference" placeholder="Receipt reference" required minLength={4} />
                  <button type="submit">Submit reference</button>
                </form>
              ) : (
                <p>Paid until {listing.paidUntil ? new Date(listing.paidUntil).toLocaleDateString() : "the recorded date"}.</p>
              )}
              <label className="file">
                Add photos
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) => uploadPhotos(listing.id, event.target.files)}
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
