// Workflow phase chip (v3 §1.4 patient header).
const TONE = {
  OUTPATIENT:           "bg-slate-100 text-slate-700 border-slate-200",
  ARRIVED:              "bg-blue-50 text-blue-700 border-blue-200",
  TRIAGED:              "bg-amber-50 text-amber-800 border-amber-200",
  ROOMED:               "bg-teal-50 text-teal-800 border-teal-200",
  IN_TREATMENT:         "bg-teal-50 text-primary border-teal-200",
  DISPOSITION_PENDING:  "bg-amber-50 text-amber-800 border-amber-300",
  ADMIT_PENDING:        "bg-amber-50 text-amber-800 border-amber-300",
  ADMITTED:             "bg-emerald-50 text-emerald-700 border-emerald-200",
  DISCHARGE_PENDING:    "bg-amber-50 text-amber-800 border-amber-300",
  DISCHARGED:           "bg-slate-100 text-slate-600 border-slate-200",
  TRANSFERRED_OUT:      "bg-slate-100 text-slate-600 border-slate-200",
  LWOT:                 "bg-rose-50 text-rose-700 border-rose-200",
};

const LABEL = {
  OUTPATIENT: "Outpatient", ARRIVED: "Arrived", TRIAGED: "Triaged",
  ROOMED: "Roomed", IN_TREATMENT: "In treatment",
  DISPOSITION_PENDING: "Disposition pending", ADMIT_PENDING: "Admit pending",
  ADMITTED: "Admitted", DISCHARGE_PENDING: "Discharge pending",
  DISCHARGED: "Discharged", TRANSFERRED_OUT: "Transferred", LWOT: "LWOT",
};

function fmtDuration(ts) {
  if (!ts) return null;
  const m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d`;
}

export default function PhaseChip({ phase, since, compact }) {
  const cls = TONE[phase] || TONE.OUTPATIENT;
  const label = LABEL[phase] || phase;
  const dur = since ? fmtDuration(since) : null;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-bold ${cls}`}>
      <span className="material-symbols-outlined text-[14px]">timeline</span>
      <span>{label}</span>
      {dur && !compact && <span className="opacity-70 font-normal">· {dur}</span>}
    </span>
  );
}
