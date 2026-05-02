import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Button, Card, Field, Input } from "../components/ui";
import { ROLE_LABELS } from "../roles";

const TEST_ACCOUNTS = [
  { tenant: "central", email: "admin@meditech.org",        password: "admin123",     role: "admin" },
  { tenant: "central", email: "doctor@meditech.org",       password: "doctor123",    role: "doctor" },
  { tenant: "central", email: "nurse@meditech.org",        password: "nurse123",     role: "nurse" },
  { tenant: "central", email: "receptionist@meditech.org", password: "reception123", role: "receptionist" },
  { tenant: "central", email: "pharmacist@meditech.org",   password: "pharmacy123",  role: "pharmacist" },
  { tenant: "central", email: "labtech@meditech.org",      password: "lab123",       role: "lab_tech" },
  { tenant: "central", email: "billing@meditech.org",      password: "billing123",   role: "billing" },
  { tenant: "north",   email: "admin.north@meditech.org",  password: "admin123",     role: "admin" },
  { tenant: "north",   email: "doctor.north@meditech.org", password: "doctor123",    role: "doctor" },
];

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) nav(loc.state?.from?.pathname || "/", { replace: true });
  }, [user, nav, loc.state]);

  useEffect(() => {
    api.get("/auth/tenants").then((r) => setTenants(r.data)).catch(() => {});
  }, []);

  const tenantName = (slug) => tenants.find((t) => t.slug === slug)?.name || slug;

  const submit = async (e) => {
    e?.preventDefault?.();
    setLoading(true); setError("");
    try {
      await login(email.trim(), password);
      nav(loc.state?.from?.pathname || "/", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.detail || "Login failed");
    } finally { setLoading(false); }
  };

  const quickLogin = async (acc) => {
    setEmail(acc.email); setPassword(acc.password);
    setLoading(true); setError("");
    try {
      await login(acc.email, acc.password);
      nav("/", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.detail || "Quick login failed");
    } finally { setLoading(false); }
  };

  const grouped = tenants.length
    ? tenants.map((t) => ({ ...t, accounts: TEST_ACCOUNTS.filter((a) => a.tenant === t.slug) }))
    : [];

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-teal-600 to-teal-800 text-white">
        <div>
          <h1 className="font-display text-4xl font-bold">Meditech</h1>
          <p className="text-teal-100 mt-1 text-sm tracking-wider uppercase">Clinical Systems</p>
        </div>
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight">
            Modern hospital operations,<br />unified for every team.
          </h2>
          <p className="text-teal-100 mt-3 text-sm">
            Multi-tenant. Role-aware. From admissions to billing.
          </p>
        </div>
        <div className="text-xs text-teal-200">© Meditech demo build</div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">
              Use your hospital credentials, or pick a demo account below.
            </p>
          </div>

          <Card>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <Field label="Email">
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@hospital.org" autoFocus />
              </Field>
              <Field label="Password">
                <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </Field>
              {error && <div className="text-rose-600 text-sm">{error}</div>}
              <Button type="submit" disabled={loading}>
                {loading ? "Signing in…" : "Sign in"}
              </Button>
              <p className="text-xs text-slate-500 text-center">
                No account? <Link to="/register" className="text-primary font-semibold">Register</Link>
              </p>
            </form>
          </Card>

          <div>
            <p className="text-[11px] uppercase tracking-widest font-bold text-slate-400 mb-2">
              Demo accounts — click to sign in
            </p>
            <div className="space-y-3">
              {grouped.map((t) => (
                <Card key={t.slug} className="!p-3">
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    {t.name} <span className="text-slate-400">/ {t.slug}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {t.accounts.map((a) => (
                      <button
                        key={a.email}
                        type="button"
                        onClick={() => quickLogin(a)}
                        disabled={loading}
                        className="text-left text-xs px-2 py-1.5 rounded-md border border-slate-200 hover:border-primary hover:bg-teal-50 transition-colors disabled:opacity-50"
                      >
                        <div className="font-semibold text-slate-700">{ROLE_LABELS[a.role]}</div>
                        <div className="text-slate-500 truncate">{a.email}</div>
                      </button>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
