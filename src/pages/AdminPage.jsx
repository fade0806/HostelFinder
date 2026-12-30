import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function AdminPage({ user, ready }) {
  const [listings, setListings] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [payments, campuses] = await Promise.all([api("/api/admin/listings"), api("/api/admin/universities")]);
    setListings(payments.listings);
    setUniversities(campuses.universities);
  }

  useEffect(() => {
    if (user?.role !== "admin") return;
    load().catch((reason) => setError(reason.message));
  }, [user]);

  if (!ready) return <main className="page"><p className="empty">Loading.</p></main>;
  if (user?.role !== "admin") {
    return (
      <main className="page narrow">
        <h1>Administrator</h1>
        <p>This screen is only for an administrator.</p>
        <Link to="/account">Sign in</Link>
      </main>
    );
  }

  async function decide(id, action) {
    setError("");
    try {
      await api(`/api/admin/listings/${id}/payment`, { method: "POST", body: { action } });
      setNotice(action === "confirm" ? "Payment confirmed for 30 days." : "Payment rejected.");
      await load();
    } catch (reason) {
      setError(reason.message);
    }
  }

  async function toggleUniversity(id, active) {
    setError("");
    try {
      await api(`/api/admin/universities/${id}`, { method: "PATCH", body: { active } });
      await load();
    } catch (reason) {
      setError(reason.message);
    }
  }

  return (
    <main className="page">
      <p className="eyebrow">Administrator</p>
      <h1>Review the desk</h1>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      {notice ? <p className="note">{notice}</p> : null}
      <h2>Payments</h2>
      {listings.length === 0 ? <p className="empty">No listing is waiting for a payment decision.</p> : null}
      <div className="list">
        {listings.map((listing) => (
          <article key={listing.id} className="card static">
            <div>
              <h3>{listing.title}</h3>
              <p>{listing.ownerEmail} · {listing.paymentStatus} · {listing.paymentReference || "No reference"}</p>
              <p>{listing.address}</p>
              <div className="row">
                <button type="button" className="primary" onClick={() => decide(listing.id, "confirm")}>Confirm 30 days</button>
                <button type="button" onClick={() => decide(listing.id, "reject")}>Reject</button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <h2>Universities</h2>
      <ul className="uni-list">
        {universities.map((campus) => (
          <li key={campus.id}>
            <span>{campus.name} · {campus.city}</span>
            <button type="button" onClick={() => toggleUniversity(campus.id, !campus.active)}>
              {campus.active ? "Deactivate" : "Activate"}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
