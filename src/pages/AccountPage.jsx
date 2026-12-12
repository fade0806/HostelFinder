import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

const empty = { name: "", email: "", password: "", phone: "" };

export default function AccountPage({ onUser }) {
  const navigate = useNavigate();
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
      const data = await api(path, { method: "POST", body: form });
      onUser(data.user);
      navigate("/dashboard");
    } catch (reason) {
      setError(reason.message);
      setFields(reason.fields || {});
    }
  }

  return (
    <main className="page narrow">
      <h1>{mode === "login" ? "Owner sign in" : "Owner registration"}</h1>
      <p className="lede">Students can search without an account. Only hostel owners sign in.</p>
      <div className="radios">
        <button type="button" className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Sign in</button>
        <button type="button" className={mode === "register" ? "on" : ""} onClick={() => setMode("register")}>Register</button>
      </div>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      <form className="stack" onSubmit={submit}>
        {mode === "register" ? (
          <Field label="Name" name="name" value={form.name} onChange={update} error={fields.name} />
        ) : null}
        <Field label="Email" name="email" type="email" value={form.email} onChange={update} error={fields.email} />
        <Field label="Password" name="password" type="password" value={form.password} onChange={update} error={fields.password} />
        {mode === "register" ? (
          <Field label="Phone" name="phone" value={form.phone} onChange={update} error={fields.phone} />
        ) : null}
        <button className="primary" type="submit">{mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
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
