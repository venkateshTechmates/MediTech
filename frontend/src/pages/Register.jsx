import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Button, Card, Field, Input, Select } from "../components/ui";
import { ROLES, ROLE_LABELS } from "../roles";

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [form, setForm] = useState({
    full_name: "", email: "", password: "",
    role: "doctor", tenant_slug: "central",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [user, nav]);

  useEffect(() => {
    api.get("/auth/tenants").then((r) => {
      setTenants(r.data);
      if (r.data.length) setForm((f) => ({ ...f, tenant_slug: r.data[0].slug }));
    }).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      await register(form);
      nav("/", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.detail || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold text-primary">Meditech</h1>
          <p className="text-xs text-slate-500 uppercase tracking-widest">Clinical Systems</p>
        </div>
        <Card>
          <h2 className="font-display text-xl font-bold mb-1">Create an account</h2>
          <p className="text-sm text-slate-500 mb-5">Join a hospital tenant.</p>

          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Full name">
              <Input required value={form.full_name} onChange={set("full_name")} placeholder="Dr. Jane Doe" />
            </Field>
            <Field label="Email">
              <Input type="email" required value={form.email} onChange={set("email")} placeholder="you@hospital.org" />
            </Field>
            <Field label="Password">
              <Input type="password" required minLength={6} value={form.password} onChange={set("password")} placeholder="At least 6 characters" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Hospital">
                <Select required value={form.tenant_slug} onChange={set("tenant_slug")}>
                  {tenants.map((t) => (
                    <option key={t.slug} value={t.slug}>{t.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Role">
                <Select required value={form.role} onChange={set("role")}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </Select>
              </Field>
            </div>

            {error && <div className="text-rose-600 text-sm">{error}</div>}

            <Button type="submit" disabled={loading}>
              {loading ? "Creating account…" : "Create account"}
            </Button>
            <p className="text-xs text-slate-500 text-center">
              Already have an account? <Link to="/login" className="text-primary font-semibold">Sign in</Link>
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
}
