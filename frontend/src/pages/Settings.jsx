import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Button, Card, Field, Input, PageHeader, Select } from "../components/ui";
import { ROLES, ROLE_LABELS } from "../roles";

const TABS = [
  { id: "profile", label: "Profile", icon: "person" },
  { id: "preferences", label: "Preferences", icon: "tune" },
  { id: "tenant", label: "Tenant", icon: "domain" },
  { id: "users", label: "Users", icon: "group", adminOnly: true },
];

const PREFS_KEY = "meditech_prefs";

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function Settings() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";
  const [tab, setTab] = useState("profile");
  const visibleTabs = TABS.filter((t) => !t.adminOnly || isAdmin);

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Settings"
        subtitle="Manage your profile, preferences, and (if you're an admin) your hospital tenant."
      />
      <div className="grid lg:grid-cols-[220px,1fr] gap-6">
        <nav className="flex lg:flex-col gap-1">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
                tab === t.id
                  ? "bg-teal-50 text-primary font-semibold"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="material-symbols-outlined thin-icon text-[20px]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
          <button
            onClick={logout}
            className="mt-3 flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-rose-600 hover:bg-rose-50 text-left"
          >
            <span className="material-symbols-outlined thin-icon text-[20px]">logout</span>
            <span>Sign out</span>
          </button>
        </nav>

        <div className="space-y-6">
          {tab === "profile" && <ProfileTab user={user} />}
          {tab === "preferences" && <PreferencesTab />}
          {tab === "tenant" && <TenantTab user={user} />}
          {tab === "users" && isAdmin && <UsersTab currentUser={user} />}
        </div>
      </div>
    </>
  );
}


function ProfileTab({ user }) {
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { kind, text }

  if (!user) return null;

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (pwForm.new_password.length < 6) return setMsg({ kind: "err", text: "New password must be at least 6 characters" });
    if (pwForm.new_password !== pwForm.confirm) return setMsg({ kind: "err", text: "New passwords don't match" });
    setBusy(true);
    try {
      await api.post("/auth/change-password", {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: "", new_password: "", confirm: "" });
      setMsg({ kind: "ok", text: "Password updated." });
    } catch (err) {
      setMsg({ kind: "err", text: err?.response?.data?.detail || "Could not update password" });
    } finally { setBusy(false); }
  };

  return (
    <>
      <Card>
        <h3 className="font-display text-lg font-bold mb-4">Profile</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <ReadField label="Full name" value={user.full_name} />
          <ReadField label="Email" value={user.email} />
          <ReadField label="Role" value={ROLE_LABELS[user.role] || user.role} />
          <ReadField label="Tenant" value={user.tenant?.name} />
        </div>
      </Card>

      <Card>
        <h3 className="font-display text-lg font-bold mb-1">Change password</h3>
        <p className="text-sm text-slate-500 mb-4">You'll stay signed in after updating.</p>
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <Field label="Current password">
            <Input type="password" required value={pwForm.current_password}
                   onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} />
          </Field>
          <div />
          <Field label="New password">
            <Input type="password" required minLength={6} value={pwForm.new_password}
                   onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" required minLength={6} value={pwForm.confirm}
                   onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} />
          </Field>
          {msg && (
            <div className={`sm:col-span-2 text-sm ${msg.kind === "ok" ? "text-emerald-600" : "text-rose-600"}`}>
              {msg.text}
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button>
          </div>
        </form>
      </Card>
    </>
  );
}


function PreferencesTab() {
  const [prefs, setPrefs] = useState(() => ({
    notifications: true,
    compact: false,
    weekStart: "monday",
    ...loadPrefs(),
  }));

  const update = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  };

  return (
    <Card>
      <h3 className="font-display text-lg font-bold mb-1">Preferences</h3>
      <p className="text-sm text-slate-500 mb-4">Saved locally on this device.</p>

      <div className="divide-y divide-slate-100">
        <ToggleRow
          label="Desktop notifications"
          hint="Show alerts for new messages and stat lab results."
          checked={prefs.notifications}
          onChange={(v) => update({ notifications: v })}
        />
        <ToggleRow
          label="Compact density"
          hint="Reduce padding in tables and lists."
          checked={prefs.compact}
          onChange={(v) => update({ compact: v })}
        />
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">Week starts on</p>
            <p className="text-xs text-slate-500">Affects calendars and schedule views.</p>
          </div>
          <Select value={prefs.weekStart} onChange={(e) => update({ weekStart: e.target.value })}>
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </Select>
        </div>
      </div>
    </Card>
  );
}


function TenantTab({ user }) {
  const [tenant, setTenant] = useState(user?.tenant || null);
  const [name, setName] = useState(user?.tenant?.name || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    api.get("/tenants/me").then((r) => {
      setTenant(r.data);
      setName(r.data.name);
    }).catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const { data } = await api.patch("/tenants/me", { name });
      setTenant(data);
      setMsg({ kind: "ok", text: "Tenant updated." });
    } catch (err) {
      setMsg({ kind: "err", text: err?.response?.data?.detail || "Update failed" });
    } finally { setBusy(false); }
  };

  if (!tenant) return null;

  return (
    <Card>
      <h3 className="font-display text-lg font-bold mb-1">Hospital tenant</h3>
      <p className="text-sm text-slate-500 mb-4">
        {isAdmin
          ? "Rename your hospital tenant. The slug is fixed."
          : "Read-only — only admins can edit tenant settings."}
      </p>

      <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
        <ReadField label="Slug" value={tenant.slug} />
        <ReadField label="Tenant ID" value={`#${tenant.id}`} />
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isAdmin} />
        </Field>
        {msg && (
          <div className={`sm:col-span-2 text-sm ${msg.kind === "ok" ? "text-emerald-600" : "text-rose-600"}`}>
            {msg.text}
          </div>
        )}
        {isAdmin && (
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy || name === tenant.name}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}


function UsersTab({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = () => {
    setBusy(true);
    api.get("/users")
      .then((r) => setUsers(r.data))
      .catch((err) => setMsg({ kind: "err", text: err?.response?.data?.detail || "Failed to load users" }))
      .finally(() => setBusy(false));
  };

  useEffect(load, []);

  const changeRole = async (id, role) => {
    setMsg(null);
    try {
      const { data } = await api.patch(`/users/${id}`, { role });
      setUsers((us) => us.map((u) => (u.id === id ? data : u)));
    } catch (err) {
      setMsg({ kind: "err", text: err?.response?.data?.detail || "Failed to change role" });
    }
  };

  const removeUser = async (id) => {
    if (!confirm("Delete this user? This cannot be undone.")) return;
    setMsg(null);
    try {
      await api.delete(`/users/${id}`);
      setUsers((us) => us.filter((u) => u.id !== id));
    } catch (err) {
      setMsg({ kind: "err", text: err?.response?.data?.detail || "Failed to delete" });
    }
  };

  return (
    <Card>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-display text-lg font-bold">Users in your tenant</h3>
          <p className="text-sm text-slate-500">{users.length} user{users.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {msg && (
        <div className={`text-sm mb-3 ${msg.kind === "ok" ? "text-emerald-600" : "text-rose-600"}`}>
          {msg.text}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-200">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2 pr-3 w-px" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {busy && <tr><td colSpan={4} className="py-6 text-slate-400">Loading…</td></tr>}
            {!busy && users.map((u) => {
              const isSelf = u.id === currentUser.id;
              return (
                <tr key={u.id}>
                  <td className="py-3 pr-3 font-semibold">
                    {u.full_name}
                    {isSelf && <span className="ml-2 text-[10px] uppercase tracking-wider text-primary">you</span>}
                  </td>
                  <td className="py-3 pr-3 text-slate-600">{u.email}</td>
                  <td className="py-3 pr-3">
                    <Select
                      value={u.role}
                      disabled={isSelf}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                    </Select>
                  </td>
                  <td className="py-3 pr-3 text-right">
                    <button
                      onClick={() => removeUser(u.id)}
                      disabled={isSelf}
                      className="text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:hover:text-slate-400 p-1"
                      title={isSelf ? "Can't delete yourself" : "Delete user"}
                    >
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}


function ReadField({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      <p className="text-sm font-semibold mt-1">{value || "—"}</p>
    </div>
  );
}

function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <div className="py-4 flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${checked ? "bg-primary" : "bg-slate-200"}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}
