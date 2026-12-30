import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import MapView from "../MapView.jsx";

export default function SearchPage() {
  const [universities, setUniversities] = useState([]);
  const [universityId, setUniversityId] = useState("");
  const [radiusKm, setRadiusKm] = useState(3);
  const [sort, setSort] = useState("distance");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api("/api/universities")
      .then((data) => setUniversities(data.universities))
      .catch((reason) => setError(reason.message));
  }, []);

  useEffect(() => {
    if (!universityId) return undefined;
    let ignore = false;
    setLoading(true);
    setError("");
    api(`/api/hostels?universityId=${encodeURIComponent(universityId)}&radiusKm=${radiusKm}&sort=${sort}`)
      .then((data) => {
        if (!ignore) setResult(data);
      })
      .catch((reason) => {
        if (!ignore) setError(reason.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [universityId, radiusKm, sort]);

  const islamabad = universities.filter((item) => item.city === "Islamabad");
  const rawalpindi = universities.filter((item) => item.city === "Rawalpindi");

  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">Rawalpindi and Islamabad</p>
        <h1>Where do you study?</h1>
        <p className="lede">
          Choose a university, then 1 km, 3 km, or 5 km. The distance is a straight line from the campus, not a walking route.
          HostelFinder does not inspect hostels. Students and owners use different accounts.
        </p>
      </section>

      {error ? <p className="banner" role="alert">{error}</p> : null}

      <section>
        <h2>Islamabad</h2>
        <CampusGrid items={islamabad} selected={universityId} onSelect={setUniversityId} />
        <h2>Rawalpindi</h2>
        <CampusGrid items={rawalpindi} selected={universityId} onSelect={setUniversityId} />
      </section>

      <section className="controls">
        <div className="radios" role="radiogroup" aria-label="Search radius">
          {[1, 3, 5].map((km) => (
            <label key={km} className={radiusKm === km ? "on" : ""}>
              <input
                type="radio"
                name="radius"
                checked={radiusKm === km}
                onChange={() => setRadiusKm(km)}
              />
              {km} km
            </label>
          ))}
        </div>
        <label className="sort">
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="distance">Nearest</option>
            <option value="rent">Rent</option>
          </select>
        </label>
      </section>

      {!universityId ? <p className="empty">Select a campus. The map stays empty until you do.</p> : null}
      {universityId && loading ? <p className="empty">Searching paid listings.</p> : null}
      <div className="split">
        <div className="list">
          {result && !loading && result.hostels.length === 0 ? (
            <p className="empty">No paid listing is inside this radius. Try 5 km or another campus.</p>
          ) : null}
          {result && !loading
            ? result.hostels.map((hostel) => (
                <Link key={hostel.id} className="card" to={`/hostels/${hostel.id}`}>
                  <img src={hostel.photos[0] || "/samples/court.svg"} alt="" />
                  <div>
                    <h3>{hostel.title}</h3>
                    <p>{hostel.rentAmount.toLocaleString("en-PK")} {hostel.rentCurrency} / {hostel.rentPeriod}</p>
                    <p>{hostel.distanceKm} km straight line · {hostel.vacancies === null ? "Vacancy not confirmed" : `${hostel.vacancies} vacancies`}</p>
                  </div>
                </Link>
              ))
            : null}
          {result && !loading ? (
            <p className="count">
              {result.total} active {result.total === 1 ? "listing" : "listings"} within {result.radiusKm} km of {result.university.name}.
              {result.total > result.hostels.length ? ` Showing ${result.hostels.length} on this page.` : ""}
            </p>
          ) : null}
        </div>
        {result && !loading ? (
          <MapView university={result.university} hostels={result.hostels} />
        ) : (
          <div className="map map-wait">The map loads from OpenStreetMap after you pick a campus. The list still works if the tiles do not.</div>
        )}
      </div>
    </main>
  );
}

function CampusGrid({ items, selected, onSelect }) {
  if (items.length === 0) return <p className="empty">Loading campuses.</p>;
  return (
    <div className="campuses">
      {items.map((campus) => (
        <button
          key={campus.id}
          type="button"
          className={selected === campus.id ? "campus on" : "campus"}
          onClick={() => onSelect(campus.id)}
          aria-pressed={selected === campus.id}
        >
          {campus.name}
        </button>
      ))}
    </div>
  );
}
