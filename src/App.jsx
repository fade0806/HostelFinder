import { useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { api } from "./api.js";
import SearchPage from "./pages/SearchPage.jsx";
import ListingPage from "./pages/ListingPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import ShortlistPage from "./pages/ShortlistPage.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="top">
        <Link className="brand" to="/">HostelFinder</Link>
        <nav>
          <Link to="/">Search</Link>
          {user?.role === "student" ? <Link to="/shortlist">Saved</Link> : null}
          {user?.role === "owner" || user?.role === "admin" ? <Link to="/dashboard">Owner</Link> : null}
          {user?.role === "admin" ? <Link to="/admin">Admin</Link> : null}
          {ready && user ? (
            <button type="button" onClick={logout}>Sign out</button>
          ) : (
            <Link to="/account">Sign in</Link>
          )}
        </nav>
      </header>
      <div id="content">
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route path="/hostels/:id" element={<ListingPage user={user} />} />
          <Route path="/account" element={<AccountPage onUser={setUser} />} />
          <Route path="/dashboard" element={<DashboardPage user={user} ready={ready} />} />
          <Route path="/admin" element={<AdminPage user={user} ready={ready} />} />
          <Route path="/shortlist" element={<ShortlistPage user={user} ready={ready} />} />
        </Routes>
      </div>
    </>
  );
}
