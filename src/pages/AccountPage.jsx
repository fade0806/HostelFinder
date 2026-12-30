import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

const empty = { name: "", email: "", password: "", phone: "" };

export default function AccountPage({ onUser }) {
  const navigate = useNavigate();
  const [role, setRole] = useState("student");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setFields({});
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "register" ? { ...form, role } : form;
      const data = await api(path, { method: "POST", body });
      onUser(data.user);
      if (data.user.role === "admin") navigate("/admin");
      else if (data.user.role === "owner") navigate("/dashboard");
      else navigate("/shortlist");
    } catch (reason) {
      setError(reason.message);
      setFields(reason.fields || {});
    }
  }

  return (
    <main className="page narrow">
      <p className="eyebrow">Two different accounts</p>
      <h1>Who is signing in?</h1>
      <div className="doors" role="radiogroup" aria-label="Account type">
        <button type="button" className={role === "student" ? "door on" : "door"} onClick={() => setRole("student")} aria-pressed={role === "student"}>
          <strong>Student</strong>
          <span>Search and save hostels. You cannot post one.</span>
        </button>
        <button type="button" className={role === "owner" ? "door on" : "door"} onClick={() => setRole("owner")} aria-pressed={role === "owner"}>
          <strong>Hostel owner</strong>
          <span>Post a listing and submit the monthly fee.</span>
        </button>
      </div>
      <div className="radios">
        <button type="button" className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Sign in</button>
        <button type="button" className={mode === "register" ? "on" : ""} onClick={() => setMode("register")}>Create account</button>
      </div>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      <form className="stack" onSubmit={submit}>
        {mode === "register" ? <Field label="Name" name="name" value={form.name} onChange={update} error={fields.name} /> : null}
        <Field label="Email" name="email" type="email" value={form.email} onChange={update} error={fields.email} />
        <Field label="Password" name="password" type="password" value={form.password} onChange={update} error={fields.password} />
        {mode === "register" ? <Field label="Phone" name="phone" value={form.phone} onChange={update} error={fields.phone} /> : null}
        <button className="primary" type="submit">{mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="note">An administrator is an owner account that has been promoted. There is no public admin registration.</p>
    </main>
  );
}

function Field({ label, error, ...props }) {
  return (
    <label>
      {label}
      <input {...props} required />
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  );
}
