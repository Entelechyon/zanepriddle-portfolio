import type { Metadata } from "next";
import { readToken } from "@/lib/pipeline/security";
import { getEntry } from "@/lib/pipeline/store";
import { submitQuestionnaire } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Teardown questionnaire | Built-In Growth", robots: { index: false, follow: false } };

export default async function QuestionnairePage({ searchParams }: { searchParams: Promise<{ token?: string; issue?: string }> }) {
  const { token, issue } = await searchParams;
  const id = readToken(token, "questionnaire");
  const entry = id ? await getEntry(id).catch(() => undefined) : undefined;
  const open = entry && !entry.contact_stopped_at && !entry.questionnaire &&
    (entry.status === "Accepted" || (entry.status === "Teardown queued" && !entry.video_url));
  return <main className="mx-auto max-w-xl space-y-4 p-6">
    <h1 className="text-3xl font-bold">Built-In Growth teardown questionnaire</h1>
    {open ? <>
      <p>These questions are optional. Please don’t include passwords, customer records or anything confidential.</p>
      {issue && <p role="alert">{issue === "invalid" ? "Use an HTTPS recording link and keep each answer under 2,000 characters."
        : "Couldn’t save your answers. Try again or reply to your original email."}</p>}
      <form action={submitQuestionnaire} className="grid gap-4">
        <input type="hidden" name="token" value={token} />
        <label>What made you look at this now?<textarea name="whyNow" maxLength={2000} className="block w-full rounded border p-2" /></label>
        <label>What have you already tried, and what happened?<textarea name="tried" maxLength={2000} className="block w-full rounded border p-2" /></label>
        <label>If that task ran itself, what would you do with the time?<textarea name="freedTime" maxLength={2000} className="block w-full rounded border p-2" /></label>
        <label>Optional screen recording (HTTPS URL)<input type="url" name="recording" maxLength={2000} className="block w-full rounded border p-2" /></label>
        <button className="rounded border p-2">Send my answers</button>
      </form>
    </> : entry?.questionnaire ? <p>Thanks, your answers are saved.</p> : <p>This link is unavailable. If you have something to add, reply to your original email.</p>}
  </main>;
}
