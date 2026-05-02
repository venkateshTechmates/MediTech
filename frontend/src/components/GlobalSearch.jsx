// Global search (v2 §8). Triggered from the header search bar or ⌘/Ctrl+K.
// Searches records (via /api/search) AND navigation pages, modules, and actions.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const KIND_LABEL = {
  page:    "Pages",
  action:  "Quick actions",
  module:  "Modules",
  patient: "Patient",
  doctor:  "Doctor",
  bed:     "Bed",
  er_visit: "ER Visit",
  order:   "Order",
  invoice: "Invoice",
};

const KIND_TONE = {
  page:    "bg-slate-100 text-slate-700",
  action:  "bg-violet-50 text-violet-700",
  module:  "bg-slate-100 text-slate-700",
  patient: "bg-teal-50 text-primary",
  doctor:  "bg-emerald-50 text-emerald-700",
  bed:     "bg-blue-50 text-blue-700",
  er_visit: "bg-rose-50 text-rose-700",
  order:   "bg-amber-50 text-amber-700",
  invoice: "bg-indigo-50 text-indigo-700",
};

// Static catalog of pages, actions, and modules.
// keywords are matched case-insensitively against the user's query.
const NAV_ITEMS = [
  // Overview
  { kind: "page", label: "Dashboard", sub: "KPIs and live action queue", url: "/", icon: "dashboard", keywords: ["home", "overview", "kpi", "kpis"] },
  { kind: "page", label: "Operations Hub", sub: "Real-time operations dashboards", url: "/operations", icon: "monitoring", keywords: ["ops", "command", "real-time"] },
  // Clinical
  { kind: "page", label: "Patients", sub: "Search, admit, view records", url: "/patients", icon: "groups", keywords: ["patient", "people", "chart"] },
  { kind: "page", label: "Calendar", sub: "Appointments + surgeries on a single grid", url: "/calendar", icon: "calendar_month", keywords: ["schedule", "month", "week", "day", "events"] },
  { kind: "page", label: "Appointments", sub: "List + status transitions", url: "/appointments", icon: "event", keywords: ["appt", "appts", "booking"] },
  { kind: "page", label: "Beds & Wards", sub: "Bed grid, ward occupancy, EVS turn", url: "/beds", icon: "bed", keywords: ["bed", "ward", "room", "admit"] },
  { kind: "page", label: "ER Triage", sub: "Mission control for emergency", url: "/er", icon: "emergency", keywords: ["ed", "emergency", "triage", "esi"] },
  { kind: "page", label: "OR / Surgeries", sub: "Operating-room schedule", url: "/surgeries", icon: "surgical", keywords: ["or", "surgery", "case"] },
  { kind: "page", label: "Patient Transport", sub: "Inter-facility transfers and porter dispatch", url: "/transport", icon: "local_shipping", keywords: ["porter", "wheelchair", "stretcher"] },
  // Diagnostics & Rx
  { kind: "page", label: "Orders (CPOE)", sub: "Provider order entry with safety checks", url: "/orders", icon: "edit_note", keywords: ["cpoe", "order", "rx", "lab", "imaging"] },
  { kind: "page", label: "Lab Orders", sub: "Specimen lifecycle + critical results", url: "/lab", icon: "biotech", keywords: ["lab", "result", "specimen"] },
  { kind: "page", label: "Pharmacy", sub: "Inventory + dispensing", url: "/pharmacy", icon: "medication", keywords: ["drug", "med", "stock"] },
  { kind: "page", label: "Prescriptions", sub: "Active prescriptions and dispensing", url: "/prescriptions", icon: "prescriptions", keywords: ["rx", "script"] },
  { kind: "page", label: "Blood Bank", sub: "Component inventory + crossmatch", url: "/blood-bank", icon: "bloodtype", keywords: ["blood", "transfusion"] },
  // Finance
  { kind: "page", label: "Finance Dashboard", sub: "Revenue, AR, payer mix", url: "/billing", icon: "query_stats", keywords: ["finance", "revenue", "billing"] },
  { kind: "page", label: "Invoices", sub: "List, detail, mark paid", url: "/billing/invoices", icon: "receipt_long", keywords: ["invoice", "bill"] },
  { kind: "page", label: "Insurance Claims", sub: "Submission, denial, appeal", url: "/claims", icon: "verified_user", keywords: ["claim", "denial", "payer", "837", "835"] },
  // Workforce
  { kind: "page", label: "Staff Directory", sub: "Doctors, nurses, support staff", url: "/staff", icon: "badge", keywords: ["staff", "directory", "employee"] },
  { kind: "page", label: "Training", sub: "Compliance + completions", url: "/training", icon: "school", keywords: ["course", "compliance", "hipaa"] },
  { kind: "page", label: "Messages", sub: "Internal secure messaging", url: "/messages", icon: "forum", keywords: ["chat", "message", "inbox"] },
  // Resources
  { kind: "page", label: "Assets & Devices", sub: "Equipment, IoT, facility", url: "/assets", icon: "construction", keywords: ["asset", "device", "equipment"] },
  { kind: "page", label: "Referrals", sub: "Inbound + outbound, closed-loop", url: "/referrals", icon: "share", keywords: ["consult", "specialist"] },
  { kind: "module", label: "Specialty Units", sub: "180+ specialty modules", url: "/specialties", icon: "category", keywords: ["module", "specialty"] },
  { kind: "module", label: "All Modules", sub: "Module catalog", url: "/modules", icon: "apps", keywords: ["catalog", "module"] },
  // Compliance + Account
  { kind: "page", label: "Audit Log", sub: "Append-only, hash-chained", url: "/audit", icon: "policy", keywords: ["audit", "compliance", "trail"] },
  { kind: "page", label: "Settings", sub: "Profile, tenant, users, preferences", url: "/settings", icon: "settings", keywords: ["preferences", "account", "profile"] },

  // Quick actions
  { kind: "action", label: "Admit a patient", sub: "Open admit form", url: "/patients/new", icon: "person_add", keywords: ["admit", "register", "new patient"] },
  { kind: "action", label: "New appointment", sub: "Book an appointment", url: "/appointments/new", icon: "event_note", keywords: ["book", "schedule"] },
  { kind: "action", label: "New invoice", sub: "Create invoice with line items", url: "/billing/invoices/new", icon: "post_add", keywords: ["bill", "charge"] },
  { kind: "action", label: "Compliance audit", sub: "Audit log + chain verify", url: "/audit", icon: "verified", keywords: ["compliance", "verify", "investigate"] },
  { kind: "action", label: "Sign out", sub: "End your session", url: "__logout__", icon: "logout", keywords: ["logout", "exit"] },
];

function matchNav(items, q) {
  const needle = q.toLowerCase();
  return items
    .map((it) => {
      const hay = [it.label, it.sub, ...(it.keywords || [])].join(" ").toLowerCase();
      if (!hay.includes(needle)) return null;
      // Score: prefer prefix matches on label.
      const score = it.label.toLowerCase().startsWith(needle) ? 3
                  : it.label.toLowerCase().includes(needle) ? 2
                  : 1;
      return { ...it, _score: score };
    })
    .filter(Boolean)
    .sort((a, b) => b._score - a._score);
}

export default function GlobalSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [apiResults, setApiResults] = useState([]);
  const [hover, setHover] = useState(0);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const nav = useNavigate();

  // Nav matches are computed locally — instant, even before the API responds.
  const navResults = useMemo(() => (q.trim() ? matchNav(NAV_ITEMS, q.trim()) : []), [q]);
  const results = useMemo(() => {
    // Dedup by url so an identical action+page doesn't double-list.
    const out = [];
    const seen = new Set();
    for (const r of [...navResults, ...apiResults]) {
      const key = r.url || `${r.kind}-${r.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(r);
    }
    return out;
  }, [navResults, apiResults]);

  // Cmd/Ctrl + K to focus search.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Click-outside to close.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  // Debounced API query (records).
  useEffect(() => {
    if (!q.trim()) { setApiResults([]); setHover(0); return; }
    const t = setTimeout(() => {
      api.get("/search", { params: { q: q.trim() } })
        .then((r) => { setApiResults(r.data.results || []); })
        .catch(() => setApiResults([]));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  // Reset hover when results shrink.
  useEffect(() => { setHover(0); }, [q]);

  const choose = (r) => {
    if (!r) return;
    setOpen(false); setQ("");
    if (r.url === "__logout__") {
      // Special action: clear token + redirect to login
      localStorage.removeItem("meditech_token");
      localStorage.removeItem("meditech_user");
      window.location.href = "/login";
      return;
    }
    if (r.url) nav(r.url);
  };

  const onKey = (e) => {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHover((h) => Math.min(h + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHover((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(results[hover]); }
    else if (e.key === "Escape") { setOpen(false); }
  };

  // Group by kind for visual structure.
  const grouped = results.reduce((acc, r) => {
    (acc[r.kind] = acc[r.kind] || []).push(r);
    return acc;
  }, {});

  return (
    <div ref={wrapRef} className="relative w-full max-w-md md:max-w-xl">
      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">
        search
      </span>
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        placeholder="Search patients, beds, orders, invoices… (⌘K)"
        className="w-full bg-slate-50 border-none rounded-lg py-2 pl-10 pr-12 text-sm focus:ring-2 focus:ring-primary/20 placeholder:text-slate-400 outline-none"
      />
      <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden md:inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400 px-1.5 py-0.5 rounded border border-slate-200 bg-white">
        ⌘K
      </kbd>

      {open && q.trim() && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50 max-h-[70vh] overflow-y-auto">
          {results.length === 0 ? (
            <p className="text-sm text-slate-400 px-4 py-6 text-center">No matches for "{q}"</p>
          ) : (
            <>
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400">
                  {results.length} result{results.length === 1 ? "" : "s"}
                </p>
                <p className="text-[10px] text-slate-400">↑↓ navigate · ↵ open · esc close</p>
              </div>
              {Object.entries(grouped).map(([kind, items]) => (
                <div key={kind}>
                  <p className="px-4 py-1.5 text-[10px] uppercase tracking-widest font-bold text-slate-400 bg-slate-50">
                    {KIND_LABEL[kind] || kind}
                  </p>
                  {items.map((r) => {
                    const i = results.indexOf(r);
                    const sel = i === hover;
                    return (
                      <button
                        key={`${kind}-${r.id}`}
                        onMouseEnter={() => setHover(i)}
                        onClick={() => choose(r)}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm ${sel ? "bg-teal-50" : "hover:bg-slate-50"}`}
                      >
                        <span className={`p-1.5 rounded ${KIND_TONE[r.kind] || "bg-slate-100 text-slate-600"}`}>
                          <span className="material-symbols-outlined text-[18px]">{r.icon || "circle"}</span>
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate">{r.label}</p>
                          <p className="text-xs text-slate-500 truncate">{r.sub}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
