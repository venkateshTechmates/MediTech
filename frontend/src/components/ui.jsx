import { useEffect, useRef, useState } from "react";
import { EXPORTERS } from "../export";

export function Card({ className = "", children }) {
  return (
    <div className={`bg-white p-5 rounded-xl border border-slate-200 shadow-card ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
      <div>
        {eyebrow && (
          <p className="text-xs font-medium text-primary uppercase tracking-widest mb-1">{eyebrow}</p>
        )}
        <h1 className="font-display text-3xl font-bold text-on-surface">{title}</h1>
        {subtitle && <p className="text-sm text-on-surface-variant mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </div>
  );
}

export function StatusChip({ status }) {
  const map = {
    available: ["bg-teal-50 text-primary", "bg-primary"],
    occupied: ["bg-tertiary-fixed text-tertiary", "bg-tertiary"],
    maintenance: ["bg-slate-100 text-slate-600", "bg-slate-500"],
    active: ["bg-teal-50 text-primary", "bg-primary"],
    discharged: ["bg-slate-100 text-slate-600", "bg-slate-500"],
    outpatient: ["bg-blue-50 text-blue-700", "bg-blue-500"],
    scheduled: ["bg-blue-50 text-blue-700", "bg-blue-500"],
    checked_in: ["bg-amber-50 text-amber-700", "bg-amber-500"],
    completed: ["bg-emerald-50 text-emerald-700", "bg-emerald-500"],
    cancelled: ["bg-rose-50 text-rose-700", "bg-rose-500"],
    issued: ["bg-amber-50 text-amber-700", "bg-amber-500"],
    paid: ["bg-emerald-50 text-emerald-700", "bg-emerald-500"],
    void: ["bg-slate-100 text-slate-600", "bg-slate-500"],
    draft: ["bg-slate-100 text-slate-600", "bg-slate-500"],
  };
  const [cls, dotCls] = map[status] || ["bg-slate-100 text-slate-600", "bg-slate-500"];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
      {String(status).replace("_", " ")}
    </span>
  );
}

export function Button({ variant = "primary", className = "", children, ...rest }) {
  const base =
    "px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50";
  const styles =
    variant === "primary"
      ? "bg-primary text-on-primary hover:bg-primary-container shadow-sm"
      : variant === "ghost"
      ? "bg-transparent text-slate-600 hover:bg-slate-100"
      : "bg-white border border-outline-variant hover:bg-surface-container";
  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">{label}</span>
      {children}
    </label>
  );
}

export function Input(props) {
  return (
    <input
      {...props}
      className={`bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none ${
        props.className || ""
      }`}
    />
  );
}

export function Select(props) {
  return (
    <select
      {...props}
      className={`bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none ${
        props.className || ""
      }`}
    />
  );
}


/**
 * <ExportMenu> — dropdown that exports the given rows to CSV / Excel / PDF.
 *
 * Props:
 *   filename: string ("patients") — date is appended automatically
 *   columns: [{ key, header, get?(row) }]
 *   rows:    array of records
 *   title?:  string (used as PDF title and Excel sheet name)
 *   formats?: subset of ["csv","xlsx","pdf"] (default: all three)
 */
export function ExportMenu({ filename, columns, rows, title, formats = ["csv", "xlsx", "pdf"] }) {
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

  const disabled = !rows || rows.length === 0;

  const run = (fmt) => {
    const exp = EXPORTERS[fmt];
    if (!exp) return;
    exp.fn({ filename, columns, rows, title });
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative inline-block">
      <Button
        variant="secondary"
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title={disabled ? "No rows to export" : "Export"}
      >
        <span className="material-symbols-outlined text-[18px]">file_download</span>
        Export
        <span className="material-symbols-outlined text-[16px]">expand_more</span>
      </Button>
      {open && (
        <div className="absolute right-0 mt-2 w-44 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
          {formats.map((fmt) => {
            const e = EXPORTERS[fmt];
            if (!e) return null;
            return (
              <button
                key={fmt}
                onClick={() => run(fmt)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left text-slate-700 hover:bg-slate-50"
              >
                <span className="material-symbols-outlined text-[20px]">{e.icon}</span>
                <span>Download {e.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
