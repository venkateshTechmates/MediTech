// Unified calendar (v3 §3.3 + §3.2) — appointments + surgeries on one grid.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, fmtDate } from "../api";
import { Button, Card, ExportMenu, PageHeader, Select, StatusChip } from "../components/ui";
import { useRealtime } from "../realtime";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const TYPE_TONE = {
  appointment: "bg-blue-100 text-blue-700 border-blue-200",
  surgery:     "bg-rose-100 text-rose-700 border-rose-200",
};

const STATUS_DOT = {
  scheduled:   "bg-blue-500",
  checked_in:  "bg-amber-500",
  completed:   "bg-emerald-500",
  cancelled:   "bg-rose-500",
  in_progress: "bg-amber-500",
};

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function fmtTime(s) {
  return new Date(s).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

const COLUMNS = [
  { key: "type", header: "Type" },
  { key: "when", header: "When", get: (e) => e.when ? new Date(e.when).toLocaleString() : "" },
  { key: "title", header: "Title" },
  { key: "patient", header: "Patient" },
  { key: "doctor", header: "Doctor" },
  { key: "status", header: "Status" },
];

export default function Calendar() {
  const [params] = useSearchParams();
  const [view, setView] = useState("month"); // month | week | day
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [filter, setFilter] = useState("all"); // all | appointment | surgery
  const [appts, setAppts] = useState([]);
  const [surgeries, setSurgeries] = useState([]);

  // Optional ?date= deeplink
  useEffect(() => {
    const d = params.get("date");
    if (d) setCursor(startOfDay(new Date(d)));
  }, [params]);

  const load = async () => {
    const [a, s] = await Promise.all([
      // No date filter — pull broadly so the month view has everything
      api.get("/appointments"),
      api.get("/surgeries"),
    ]);
    setAppts(a.data || []);
    setSurgeries(s.data || []);
  };
  useEffect(() => { load(); }, []);
  useRealtime("meditech.adt", load);
  useRealtime("meditech.patient.workflow.changed", load);

  const events = useMemo(() => {
    const out = [];
    if (filter === "all" || filter === "appointment") {
      for (const a of appts) {
        out.push({
          id: `appt-${a.id}`, type: "appointment", when: a.scheduled_at,
          title: a.reason || "Appointment",
          status: a.status,
          patient: a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "",
          patient_id: a.patient?.id,
          doctor: a.doctor?.full_name || "",
          link: a.patient ? `/patients/${a.patient.id}` : "/appointments",
        });
      }
    }
    if (filter === "all" || filter === "surgery") {
      for (const s of surgeries) {
        out.push({
          id: `surg-${s.id}`, type: "surgery", when: s.scheduled_at,
          title: s.procedure,
          status: s.status,
          patient: s.patient ? `${s.patient.first_name} ${s.patient.last_name}` : "",
          patient_id: s.patient?.id,
          doctor: s.surgeon?.full_name || "",
          link: "/surgeries",
          duration: s.duration_minutes,
        });
      }
    }
    out.sort((a, b) => new Date(a.when).getTime() - new Date(b.when).getTime());
    return out;
  }, [appts, surgeries, filter]);

  // Group events by yyyy-mm-dd for fast lookup.
  const eventsByDay = useMemo(() => {
    const m = new Map();
    for (const e of events) {
      const d = new Date(e.when);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(e);
    }
    return m;
  }, [events]);
  const eventsForDay = (d) => eventsByDay.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`) || [];

  const today = startOfDay(new Date());
  const stepBack = () => setCursor(view === "month" ? new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1) : addDays(cursor, view === "week" ? -7 : -1));
  const stepForward = () => setCursor(view === "month" ? new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1) : addDays(cursor, view === "week" ? 7 : 1));
  const goToday = () => setCursor(today);

  const exportRows = events.map((e) => ({ ...e, when: e.when }));

  return (
    <>
      <PageHeader
        eyebrow="Schedule"
        title="Calendar"
        subtitle={`${events.length} event${events.length === 1 ? "" : "s"} loaded`}
        actions={
          <>
            <ExportMenu filename="calendar" title="Calendar" columns={COLUMNS} rows={exportRows} />
            <Link to="/appointments/new"><Button>+ New Appointment</Button></Link>
          </>
        }
      />

      <Card className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={stepBack}>
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </Button>
          <Button variant="secondary" onClick={goToday}>Today</Button>
          <Button variant="secondary" onClick={stepForward}>
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </Button>
        </div>
        <h2 className="font-display text-xl font-bold ml-2">
          {view === "month"
            ? `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`
            : view === "week"
              ? `Week of ${cursor.toLocaleDateString()}`
              : cursor.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </h2>
        <div className="ml-auto flex items-center gap-3">
          <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All events</option>
            <option value="appointment">Appointments</option>
            <option value="surgery">Surgeries only</option>
          </Select>
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            {["month", "week", "day"].map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 text-xs font-semibold capitalize ${view === v ? "bg-primary text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {view === "month" && (
        <MonthGrid cursor={cursor} today={today} eventsForDay={eventsForDay} onPick={(d) => { setCursor(d); setView("day"); }} />
      )}
      {view === "week" && (
        <WeekStrip cursor={cursor} today={today} eventsForDay={eventsForDay} onPick={(d) => { setCursor(d); setView("day"); }} />
      )}
      {view === "day" && (
        <DayList day={cursor} events={eventsForDay(cursor)} />
      )}
    </>
  );
}


function MonthGrid({ cursor, today, eventsForDay, onPick }) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = addDays(first, -first.getDay()); // back to the most recent Sunday
  const cells = [];
  for (let i = 0; i < 42; i++) cells.push(addDays(start, i));

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200">
        {DAY_LABELS.map((d) => (
          <div key={d} className="px-3 py-2 text-[10px] uppercase tracking-widest font-bold text-slate-500">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const inMonth = d.getMonth() === cursor.getMonth();
          const isToday = sameDay(d, today);
          const items = eventsForDay(d);
          return (
            <button
              key={i}
              onClick={() => onPick(d)}
              className={`text-left min-h-[100px] border-r border-b border-slate-100 px-2 py-1.5 transition-colors hover:bg-teal-50/50 ${
                inMonth ? "bg-white" : "bg-slate-50/50 text-slate-400"
              }`}
            >
              <div className={`text-xs font-semibold mb-1 ${
                isToday ? "text-white bg-primary inline-flex items-center justify-center w-6 h-6 rounded-full" :
                inMonth ? "text-slate-700" : "text-slate-400"
              }`}>
                {d.getDate()}
              </div>
              <div className="space-y-0.5">
                {items.slice(0, 3).map((e) => (
                  <div key={e.id} className={`text-[10px] truncate px-1.5 py-0.5 rounded border ${TYPE_TONE[e.type]}`}>
                    <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle ${STATUS_DOT[e.status] || "bg-slate-400"}`} />
                    {fmtTime(e.when)} · {e.title}
                  </div>
                ))}
                {items.length > 3 && (
                  <div className="text-[10px] text-slate-500">+{items.length - 3} more</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}


function WeekStrip({ cursor, today, eventsForDay, onPick }) {
  const start = addDays(cursor, -cursor.getDay());
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
      {days.map((d) => {
        const items = eventsForDay(d);
        const isToday = sameDay(d, today);
        return (
          <Card key={d.toDateString()} className={`!p-3 cursor-pointer hover:border-primary ${isToday ? "border-primary" : ""}`} onClick={() => onPick(d)}>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400">
              {DAY_LABELS[d.getDay()]} {d.getDate()}
            </p>
            <p className="text-xs text-slate-500 mb-2">{items.length} event{items.length === 1 ? "" : "s"}</p>
            <div className="space-y-1">
              {items.slice(0, 5).map((e) => (
                <div key={e.id} className={`text-[10px] truncate px-1.5 py-0.5 rounded border ${TYPE_TONE[e.type]}`}>
                  {fmtTime(e.when)} · {e.title}
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}


function DayList({ day, events }) {
  return (
    <Card className="!p-0">
      <div className="px-5 py-3 border-b border-slate-100">
        <p className="text-sm font-semibold">
          {day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} — {events.length} event{events.length === 1 ? "" : "s"}
        </p>
      </div>
      {events.length === 0 ? (
        <p className="text-sm text-slate-400 px-5 py-12 text-center">No events for this day.</p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {events.map((e) => (
            <li key={e.id} className="px-5 py-3 flex items-start gap-4 hover:bg-slate-50">
              <div className="text-xs text-slate-500 w-16 flex-shrink-0 font-mono">{fmtTime(e.when)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold border ${TYPE_TONE[e.type]}`}>
                    {e.type}
                  </span>
                  <p className="font-semibold text-sm truncate">{e.title}</p>
                </div>
                <p className="text-xs text-slate-500">
                  {e.patient && <>👤 {e.patient}{" · "}</>}
                  {e.doctor && <>{e.doctor}{" · "}</>}
                  {e.duration && <>{e.duration}m · </>}
                  <StatusChip status={e.status} />
                </p>
              </div>
              {e.link && (
                <Link to={e.link} className="text-primary text-xs font-semibold hover:underline self-center">
                  Open →
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
