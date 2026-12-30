import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function ShortlistPage({ user, ready }) {
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    const data = await api("/api/student/shortlist");
    setListings(data.listings);
  }

  useEffect(() => {
    if (user?.role !== "student") return;
    load().catch((reason) => setError(reason.message));
  }, [user]);

  if (!ready) return <main className="page"><p className="empty">Loading.</p></main>;
  if (user?.role !== "student") {
    return (
      <main className="page narrow">
        <h1>Saved hostels</h1>
        <p>Create a student account to save listings. An owner account cannot use this list.</p>
        <Link to="/account">Student sign in</Link>
      </main>
    );
  }

  return (
    <main className="page">
      <p className="eyebrow">Student</p>
      <h1>Saved hostels</h1>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      {listings.length === 0 ? <p className="empty">You have not saved a hostel yet.</p> : null}
      <div className="list">
        {listings.map((listing) => (
          <article key={listing.id} className="card static">
            <div>
              <h3><Link to={`/hostels/${listing.id}`}>{listing.title}</Link></h3>
              <p>{listing.rentAmount.toLocaleString("en-PK")} {listing.rentCurrency} / {listing.rentPeriod}</p>
              <p>{listing.address}</p>
              <button
                type="button"
                onClick={() => api(`/api/student/shortlist/${listing.id}`, { method: "DELETE" }).then(load).catch((reason) => setError(reason.message))}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
