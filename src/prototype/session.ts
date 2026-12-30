import { authClient } from "@/lib/auth/client";
import { fetchAccount, postAccountRole } from "@/lib/hostels/api";
import { usePrototype } from "./store";

const BEARER_KEY = "grok-auth.bearer-token";

type Role = "student" | "owner" | "admin";

function rememberToken(response: Response) {
  const token = response.headers.get("set-auth-token");
  if (token) sessionStorage.setItem(BEARER_KEY, token);
}

function rememberAccount(account: { name: string; email: string; role: Role }) {
  usePrototype.getState().signIn({
    name: account.name,
    email: account.email,
    role: account.role === "admin" ? "owner" : account.role,
    hostelType: "any",
  });
  sessionStorage.setItem("hf-role", account.role);
}

export async function registerAccount(input: { name: string; email: string; password: string; role: Role; phone: string }) {
  const email = input.email.trim().toLowerCase();
  const created = await authClient.signUp.email({
    name: input.name.trim(),
    email,
    password: input.password,
    fetchOptions: { onSuccess(context) { rememberToken(context.response); } },
  });
  if (created.error) {
    const signed = await authClient.signIn.email({
      email,
      password: input.password,
      fetchOptions: { onSuccess(context) { rememberToken(context.response); } },
    });
    if (signed.error) {
      return { ok: false as const, error: "That email could not be used. If you already have an account, check the password." };
    }
  }
  const role = await postAccountRole({ data: { role: input.role, phone: input.phone } });
  if (!role || typeof role !== "object" || !("ok" in role) || !role.ok) {
    const message = role && typeof role === "object" && "error" in role ? String(role.error) : "The account was created, but the role was not saved.";
    return { ok: false as const, error: message };
  }
  rememberAccount(role);
  return { ok: true as const, role: role.role };
}

export async function loginAccount(email: string, password: string) {
  const signed = await authClient.signIn.email({
    email: email.trim().toLowerCase(),
    password,
    fetchOptions: { onSuccess(context) { rememberToken(context.response); } },
  });
  if (signed.error) return { ok: false as const, error: "Email or password is not correct." };
  const account = await fetchAccount();
  if (!account || typeof account !== "object" || !("ok" in account) || !account.ok) {
    return { ok: false as const, error: "Signed in, but the account could not be read." };
  }
  rememberAccount(account);
  return { ok: true as const, role: account.role };
}

export async function loginDemo(role: Role) {
  const people = {
    student: { name: "Ali Raza", email: "ali@student.example", password: "Hostel123", phone: "03001111111" },
    owner: { name: "Nasreen Khan", email: "owner@hostel.example", password: "Hostel123", phone: "03002222222" },
    admin: { name: "Hostel Admin", email: "admin@hostelfinder.local", password: "Hostel123", phone: "03003333333" },
  } as const;
  return registerAccount({ ...people[role], role });
}
