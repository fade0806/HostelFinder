import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

export default function ListingPage() {
  const { id } = useParams();
  const [hostel, setHostel] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/hostels/${id}`)
      .then((data) => setHostel(data.hostel))
      .catch((reason) => setError(reason.message));
  }, [id]);

  if (error) {
    return (
      <main className="page">
        <p className="banner" role="alert">{error}</p>
        <Link to="/">Back to search</Link>
      </main>
    );
  }
  if (!hostel) return <main className="page"><p className="empty">Loading listing.</p></main>;

  return (
    <main className="page narrow">
      <Link to="/">Back to search</Link>
      <h1>{hostel.title}</h1>
      <p className="lede">{hostel.rentAmount.toLocaleString("en-PK")} {hostel.rentCurrency} per {hostel.rentPeriod}</p>
      <div className="photos">
        {(hostel.photos.length ? hostel.photos : ["/samples/room.svg"]).map((src) => (
          <img key={src} src={src} alt="" />
        ))}
      </div>
      <dl className="facts">
        <div><dt>Address</dt><dd>{hostel.address}</dd></div>
        <div><dt>Facilities</dt><dd>{hostel.facilities.length ? hostel.facilities.join(", ") : "Not listed"}</dd></div>
        <div><dt>Vacancies</dt><dd>{hostel.vacancies === null ? "Not confirmed by the owner" : hostel.vacancies}</dd></div>
        <div><dt>Contact</dt><dd><a href={`tel:${hostel.contactPhone}`}>{hostel.contactPhone}</a></dd></div>
      </dl>
      <p>{hostel.description}</p>
      <p className="note">
        This is an advertisement. HostelFinder has not inspected the building and does not guarantee the rent, the rooms, or the facilities.
        Confirm everything with the owner before you pay anyone.
      </p>
    </main>
  );
}
