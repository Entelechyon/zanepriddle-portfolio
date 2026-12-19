import type { Metadata } from "next";
import { readToken } from "@/lib/pipeline/security";
import { getEntry } from "@/lib/pipeline/store";
import SiteFrame from "@/app/components/SiteFrame";
import { submitQuestionnaire } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review questionnaire | Built-In Growth", robots: { index: false, follow: false } };

export default async function QuestionnairePage({ searchParams }: { searchParams: Promise<{ token?: string; issue?: string }> }) {
  const { token, issue } = await searchParams;
  const id = readToken(token, "questionnaire");
  const entry = id ? await getEntry(id).catch(() => undefined) : undefined;
  const open = entry && !entry.contact_stopped_at && !entry.questionnaire &&
    (entry.status === "Accepted" || (entry.status === "Teardown queued" && !entry.video_url));
  return <SiteFrame><div className="mx-auto max-w-xl space-y-5 px-5 py-14 sm:py-20">
    <p className="label text-orange-text">Free review · optional</p>
    <h1 className="display text-4xl sm:text-5xl">Built-In Growth review questionnaire</h1>
    {open ? <>
      <p className="text-lg text-ink-soft">These questions are optional. Please don’t include passwords, customer records or anything confidential.</p>
      {issue && <p role="alert" className="sheet border-l-[6px] !border-l-orange p-3 font-semibold">{issue === "invalid" ? "Use an HTTPS recording link and keep each answer under 2,000 characters."
        : "Couldn’t save your answers. Try again or reply to your original email."}</p>}
      <form action={submitQuestionnaire} className="grid gap-6 pt-2">
        <input type="hidden" name="token" value={token} />
        <label className="font-semibold">What made you look at this now?<textarea name="whyNow" rows={3} maxLength={2000} className="field block font-normal" /></label>
        <label className="font-semibold">What have you already tried, and what happened?<textarea rows={3} name="tried" maxLength={2000} className="field block font-normal" /></label>
        <label className="font-semibold">If that task ran itself, what would you do with the time?<textarea rows={3} name="freedTime" maxLength={2000} className="field block font-normal" /></label>
        <label className="font-semibold">Optional screen recording (HTTPS URL)<input type="url" name="recording" maxLength={2000} className="field block font-normal" /></label>
        <button className="btn btn-lift justify-self-start">Send my answers</button>
      </form>
    </> : entry?.questionnaire ? <p>Thanks, your answers are saved.</p> : <p>This link is unavailable. If you have something to add, reply to your original email.</p>}
  </div></SiteFrame>;
}
