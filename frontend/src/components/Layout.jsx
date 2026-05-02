import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { canAccess, ROLE_LABELS } from "../roles";
import NotificationBell from "./NotificationBell";
import GlobalSearch from "./GlobalSearch";

const sections = [
  {
    title: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: "dashboard" },
      { to: "/operations", label: "Operations Hub", icon: "monitoring" },
    ],
  },
  {
    title: "Clinical",
    items: [
      { to: "/patients", label: "Patients", icon: "groups" },
      { to: "/calendar", label: "Calendar", icon: "calendar_month" },
      { to: "/appointments", label: "Appointments", icon: "event" },
      { to: "/beds", label: "Beds & Wards", icon: "bed" },
      { to: "/er", label: "ER Triage", icon: "emergency" },
      { to: "/surgeries", label: "OR / Surgeries", icon: "surgical" },
      { to: "/transport", label: "Patient Transport", icon: "local_shipping" },
    ],
  },
  {
    title: "Diagnostics & Rx",
    items: [
      { to: "/orders", label: "Orders (CPOE)", icon: "edit_note" },
      { to: "/lab", label: "Lab Orders", icon: "biotech" },
      { to: "/pharmacy", label: "Pharmacy", icon: "medication" },
      { to: "/prescriptions", label: "Prescriptions", icon: "prescriptions" },
      { to: "/blood-bank", label: "Blood Bank", icon: "bloodtype" },
    ],
  },
  {
    title: "Finance",
    items: [
      { to: "/billing", label: "Finance Dashboard", icon: "query_stats" },
      { to: "/billing/invoices", label: "Invoices", icon: "receipt_long" },
      { to: "/claims", label: "Insurance Claims", icon: "verified_user" },
    ],
  },
  {
    title: "Workforce",
    items: [
      { to: "/staff", label: "Staff Directory", icon: "badge" },
      { to: "/training", label: "Training", icon: "school" },
      { to: "/messages", label: "Messages", icon: "forum" },
    ],
  },
  {
    title: "Resources",
    items: [
      { to: "/assets", label: "Assets & Devices", icon: "construction" },
      { to: "/referrals", label: "Referrals", icon: "share" },
      { to: "/specialties", label: "Specialty Units", icon: "category" },
      { to: "/modules", label: "All Modules", icon: "apps" },
    ],
  },
  {
    title: "Compliance",
    items: [
      { to: "/audit", label: "Audit Log", icon: "policy" },
    ],
  },
];

function initialsOf(name) {
  return (name || "?")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false); // desktop-only narrow rail
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const role = user?.role || "admin";

  // Close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [loc.pathname]);

  // "g + key" navigation shortcuts (vim/GitHub-style). Skip if user is typing in an input.
  useEffect(() => {
    let waitingForG = false;
    let timer = null;
    const map = {
      d: "/", h: "/", o: "/operations",
      p: "/patients", a: "/appointments", c: "/calendar",
      b: "/beds", e: "/er", s: "/settings",
      r: "/orders", l: "/lab", m: "/messages", u: "/audit",
      i: "/billing/invoices", k: "/blood-bank",
    };
    const isTyping = (e) => {
      const t = e.target;
      return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    };
    const onKey = (e) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!waitingForG) {
        if (e.key === "g") {
          waitingForG = true;
          timer = setTimeout(() => { waitingForG = false; }, 1000);
        }
      } else {
        const target = map[e.key.toLowerCase()];
        waitingForG = false;
        if (timer) { clearTimeout(timer); timer = null; }
        if (target) { e.preventDefault(); nav(target); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); if (timer) clearTimeout(timer); };
  }, [nav]);

  const visibleSections = sections
    .map((sec) => ({ ...sec, items: sec.items.filter((i) => canAccess(role, i.to)) }))
    .filter((sec) => sec.items.length > 0);

  const sidebarWidth = collapsed ? "lg:w-16" : "lg:w-60";
  const mainOffset = collapsed ? "lg:ml-16" : "lg:ml-60";
  const railOnly = collapsed && !mobileOpen; // desktop collapsed view

  return (
    <div className="min-h-screen flex">
      {/* Backdrop for mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full bg-white border-r border-slate-200 z-50 flex flex-col py-4 transition-all
          w-72 ${sidebarWidth}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        <div className={`px-4 mb-4 flex items-center justify-between ${railOnly ? "lg:px-2 lg:justify-center" : ""}`}>
          {!railOnly && (
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-primary font-display">Meditech</h1>
              <p className="text-[10px] text-slate-500 truncate">
                {user?.tenant?.name || "Clinical Systems"}
              </p>
            </div>
          )}
          {/* Desktop collapse toggle */}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:block text-slate-400 hover:text-slate-700 p-1"
            title={collapsed ? "Expand" : "Collapse"}
          >
            <span className="material-symbols-outlined text-[20px]">{collapsed ? "menu" : "menu_open"}</span>
          </button>
          {/* Mobile close button */}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-slate-700 p-1"
            title="Close menu"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 space-y-4 custom-scroll">
          {visibleSections.map((sec) => (
            <div key={sec.title}>
              {!railOnly && (
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                  {sec.title}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {sec.items.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === "/"}
                    title={n.label}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${
                        isActive
                          ? "bg-teal-50 text-primary font-semibold"
                          : "text-slate-600 hover:bg-slate-50 hover:text-primary"
                      }`
                    }
                  >
                    <span className="material-symbols-outlined thin-icon text-[20px]">{n.icon}</span>
                    {!railOnly && <span className="truncate">{n.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {user && !railOnly && (
          <div className="mt-auto px-4 pt-3 border-t border-slate-100">
            <Link to="/settings" className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                {initialsOf(user.full_name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate group-hover:text-primary">{user.full_name}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider truncate">
                  {ROLE_LABELS[user.role] || user.role}
                </p>
              </div>
              <span className="material-symbols-outlined text-slate-400 group-hover:text-primary text-[20px]">settings</span>
            </Link>
          </div>
        )}
      </aside>

      <main className={`flex-1 ml-0 ${mainOffset} min-h-screen transition-all`}>
        <header className="sticky top-0 bg-white/90 backdrop-blur-md z-30 border-b border-slate-200 flex justify-between items-center px-4 sm:px-6 h-16 shadow-card gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-50 rounded-lg"
              title="Open menu"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>

            {/* Brand on mobile only */}
            <div className="lg:hidden">
              <h1 className="text-base font-bold text-primary font-display leading-tight">Meditech</h1>
              {user?.tenant && <p className="text-[10px] text-slate-500 leading-tight truncate max-w-[140px]">{user.tenant.name}</p>}
            </div>

            {/* Global search (v2 §8) — hidden below md */}
            <div className="hidden md:block ml-2 flex-1 max-w-xl">
              <GlobalSearch />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to="/settings" className="p-2 text-slate-500 hover:bg-slate-50 rounded-lg hidden sm:inline-flex" title="Settings">
              <span className="material-symbols-outlined">settings</span>
            </Link>
            {user && (
              <UserMenu
                user={user}
                onSettings={() => nav("/settings")}
                onSwitch={logout}
                onSignOut={logout}
              />
            )}
          </div>
        </header>
        <div className="p-4 sm:p-6 max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}


function UserMenu({ user, onSettings, onSwitch, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-50"
      >
        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs">
          {initialsOf(user.full_name)}
        </div>
        <div className="hidden md:block text-left leading-tight max-w-[140px]">
          <p className="text-sm font-semibold truncate">{user.full_name}</p>
          <p className="text-[10px] text-slate-500 uppercase tracking-wider truncate">
            {ROLE_LABELS[user.role] || user.role}
          </p>
        </div>
        <span className="material-symbols-outlined text-slate-400 text-[18px]">expand_more</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-bold truncate">{user.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-primary font-bold">
                {ROLE_LABELS[user.role] || user.role}
              </span>
              {user.tenant && (
                <span className="text-[10px] text-slate-500 truncate">{user.tenant.name}</span>
              )}
            </div>
          </div>
          <MenuItem icon="settings" label="Settings" onClick={() => { setOpen(false); onSettings(); }} />
          <MenuItem icon="swap_horiz" label="Switch account" onClick={() => { setOpen(false); onSwitch(); }} />
          <div className="border-t border-slate-100" />
          <MenuItem icon="logout" label="Sign out" tone="danger" onClick={() => { setOpen(false); onSignOut(); }} />
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, onClick, tone }) {
  const toneCls = tone === "danger"
    ? "text-rose-600 hover:bg-rose-50"
    : "text-slate-700 hover:bg-slate-50";
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left ${toneCls}`}
    >
      <span className="material-symbols-outlined text-[20px]">{icon}</span>
      <span>{label}</span>
    </button>
  );
}
