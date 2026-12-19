import type { Entry, MailRow } from "@/lib/pipeline/store";
import { handDraft } from "@/lib/pipeline/mail";
import { mailto } from "@/lib/pipeline/delivery-copy";
import { manageEntry } from "./actions";
import { CopyButton } from "./copy-button";

const button = "rounded border border-stone-500 px-3 py-2 hover:bg-stone-100";
const label: Record<string, string> = { accepted: "acceptance email", declined: "not-a-fit email", teardown: "review email" };

// While automatic follow-up email is off (or a send failed before it started),
// Zane sends the client's email from his own mail app and records it here.
export function HandSend({ entry, mail }: { entry: Entry; mail: MailRow[] }) {
  const unsent = mail.filter((m) => !m.sent_at && !m.first_attempt_at && m.kind in label);
  return <>{unsent.map((m) => {
    const draft = handDraft(entry, m.kind);
    return <section key={m.kind} className="space-y-2 rounded border-2 border-amber-600 bg-amber-50 p-3">
      <p className="font-semibold">The {label[m.kind]} hasn&apos;t been sent. Automatic email is off, so send it yourself.</p>
      {draft ? <>
        <p className="text-sm">To: {draft.to} · Subject: {draft.subject}</p>
        <details><summary className="cursor-pointer text-sm">Show the email</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded border bg-white p-2 font-sans text-sm">{draft.text}</pre>
        </details>
        <div className="flex flex-wrap gap-2">
          <a className={button} href={mailto(draft.to, { subject: draft.subject, body: draft.text })}>Open in my mail app</a>
          <CopyButton className={button} text={`Subject: ${draft.subject}\n\n${draft.text}`} />
        </div>
      </> : <p className="text-sm">The draft can&apos;t be built here (the site address or signing key isn&apos;t set). Write it yourself.</p>}
      <form action={manageEntry}>
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="kind" value={m.kind} />
        <input type="hidden" name="op" value="hand-sent" />
        <button className={button}>I&apos;ve sent it</button>
      </form>
    </section>;
  })}</>;
}
