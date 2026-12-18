import Link from "next/link";
import { redirect } from "next/navigation";
import { hasSession } from "@/lib/pipeline/auth";
import { listOpportunities, pipelineEnabled, TEARDOWNS_PER_WEEK } from "@/lib/pipeline/db";
import { STAGES, stage } from "@/lib/pipeline/stages";
import { isoDate, melbourneToday, nextMonday } from "@/lib/workdays";
import { card } from "./ui";

export const dynamic = "force-dynamic";

function dueLabel(due: string | null, today: string) {
  if (!due) return { text: "No due date", tone: "text-[#a7482f] font-medium" };
  if (due < today) return { text: `Overdue · ${due}`, tone: "text-[#a7482f] font-semibold" };
  if (due === today) return { text: "Due today", tone: "text-[#8a5a00] font-semibold" };
  return { text: due, tone: "text-[#3d3932]" };
}

export default async function PipelinePage() {
  if (!pipelineEnabled()) {
    return <p className={card}>The pipeline isn&apos;t set up yet: add a Postgres database (DATABASE_URL) in Vercel.</p>;
  }
  if (!(await hasSession())) redirect("/pipeline/login");

  const rows = await listOpportunities();
  const today = isoDate(melbourneToday());
  const open = rows.filter((r) => r.stage !== "closed");
  const closed = rows.filter((r) => r.stage === "closed");
  const overdue = open.filter((r) => !r.due_on || r.due_on < today).length;
  const thisWeek = isoDate(nextMonday(new Date(Date.now() - 7 * 864e5)));
  const nextWeek = isoDate(nextMonday());
  const booked = (week: string) => rows.filter((r) => r.teardown_week === week).length;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className={card}>
          <p className="text-3xl font-semibold">{open.length}</p>
          <p className="text-sm text-[#6b665c]">open</p>
        </div>
        <div className={card}>
          <p className={`text-3xl font-semibold ${overdue ? "text-[#a7482f]" : ""}`}>{overdue}</p>
          <p className="text-sm text-[#6b665c]">overdue</p>
        </div>
        <div className={card}>
          <p className="text-3xl font-semibold">{booked(thisWeek)} of {TEARDOWNS_PER_WEEK}</p>
          <p className="text-sm text-[#6b665c]">teardowns this week</p>
        </div>
        <div className={card}>
          <p className="text-3xl font-semibold">{booked(nextWeek)} of {TEARDOWNS_PER_WEEK}</p>
          <p className="text-sm text-[#6b665c]">teardowns next week</p>
        </div>
      </div>

      <section>
        <h1 className="text-xl font-semibold">Open, soonest due first</h1>
        {open.length === 0 ? (
          <p className="mt-3 text-[#6b665c]">Nothing open. New enquiries from the teardown form land here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#25231f]/10 rounded-xl border border-[#25231f]/15 bg-[#fbf8f2]">
            {open.map((r) => {
              const due = dueLabel(r.due_on, today);
              return (
                <li key={r.id}>
                  <Link href={`/pipeline/${r.id}`} className="grid gap-1 px-5 py-4 hover:bg-[#f2eee5] sm:grid-cols-[1.2fr_1fr_1.6fr_0.9fr] sm:gap-4">
                    <span>
                      <span className="font-medium">{r.name}</span>
                      <span className="block text-sm text-[#6b665c]">{r.website}</span>
                    </span>
                    <span className="text-sm">
                      {stage(r.stage).label}
                      {r.triage && <span className="block text-[#6b665c]">{r.triage.fit} fit</span>}
                    </span>
                    <span className="text-sm">{r.next_action}</span>
                    <span className={`text-sm ${due.tone}`}>{due.text}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">By stage</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {STAGES.map((s) => (
            <span key={s.key} className="rounded-full border border-[#25231f]/15 px-3 py-1">
              {s.label}: {rows.filter((r) => r.stage === s.key).length}
            </span>
          ))}
        </div>
      </section>

      {closed.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Closed</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {closed.map((r) => (
              <li key={r.id}>
                <Link href={`/pipeline/${r.id}`} className="hover:text-[#a7482f]">
                  {r.name} ({r.website}): {r.closed_reason}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
