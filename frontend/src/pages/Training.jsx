import { useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, ExportMenu } from "../components/ui";

const COMPLETION_COLUMNS = [
  { key: "course_code", header: "Course Code" },
  { key: "course_title", header: "Course" },
  { key: "learner", header: "Learner" },
  { key: "score", header: "Score" },
  { key: "completed_at", header: "Completed", get: (c) => c.completed_at ? new Date(c.completed_at).toLocaleString() : "" },
];

export default function Training() {
  const [courses, setCourses] = useState([]);
  const [completions, setCompletions] = useState([]);

  useEffect(() => {
    api.get("/training/courses").then((r) => setCourses(r.data));
    api.get("/training/completions").then((r) => setCompletions(r.data));
  }, []);

  const byCourse = (id) => completions.filter((c) => c.course_id === id);

  return (
    <>
      <PageHeader
        eyebrow="Workforce"
        title="Training & Compliance"
        subtitle={`${courses.length} courses · ${completions.length} completions logged`}
        actions={
          <ExportMenu
            filename="training-completions"
            title="Training Completions"
            columns={COMPLETION_COLUMNS}
            rows={completions.map((c) => {
              const course = courses.find((x) => x.id === c.course_id);
              return { ...c, course_code: course?.code || "", course_title: course?.title || "" };
            })}
          />
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {courses.map((c) => {
          const cs = byCourse(c.id);
          const avg = cs.length ? Math.round(cs.reduce((s, x) => s + x.score, 0) / cs.length) : 0;
          return (
            <Card key={c.id}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{c.code}</p>
                  <h3 className="font-display text-lg font-semibold">{c.title}</h3>
                  <p className="text-xs text-slate-500 capitalize">{c.category} · {c.duration_minutes} min</p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-primary">
                  {cs.length} done
                </span>
              </div>
              {cs.length > 0 && (
                <>
                  <div className="text-xs text-slate-500 mb-2">Avg score: <span className="font-semibold text-on-surface">{avg}</span></div>
                  <ul className="space-y-1 text-sm">
                    {cs.slice(0, 4).map((x) => (
                      <li key={x.id} className="flex justify-between text-slate-600">
                        <span>{x.learner}</span>
                        <span className="text-xs">{x.score} · {fmtDate(x.completed_at)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
