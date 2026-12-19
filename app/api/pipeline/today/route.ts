import { db } from "@/lib/pipeline/db";
import { pipeline } from "@/lib/pipeline/config";
import { buildToday, type TodaySource } from "@/lib/pipeline/today";

export const dynamic = "force-dynamic";

/**
 * Read-only "Today" summary for Zane's Home Screen widget. No login: the
 * widget cannot hold a secret, so this returns no client details at all
 * (see lib/pipeline/today.ts). Set PIPELINE_TODAY_FEED=off to turn it off.
 */
export async function GET() {
  if (process.env.PIPELINE_TODAY_FEED === "off") return new Response("Not found", { status: 404 });
  try {
    const rows = (await db().query<TodaySource>(`
      SELECT e.id, e.status, e.next_action, e.due_date::text, e.created_at, e.contact_stopped_at, w.call_at
      FROM teardown_entries e LEFT JOIN live_workspaces w ON w.entry_id = e.id
      WHERE e.status NOT IN ('Declined','Closed') AND e.contact_stopped_at IS NULL`)).rows;
    return Response.json(buildToday(rows, new Date(), pipeline.timeZone), {
      headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
    });
  } catch {
    return Response.json({ error: "Pipeline unavailable" }, { status: 503 });
  }
}
