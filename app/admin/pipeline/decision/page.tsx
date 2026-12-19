import type { Metadata } from "next";
import Link from "next/link";
import { decisionToken, isAdmin } from "@/lib/pipeline/security";
import { getEntry } from "@/lib/pipeline/store";
import { recordDecision } from "../actions";
import { Login } from "../login";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Teardown decision", robots: { index: false, follow: false } };

export default async function DecisionPage({ searchParams }: { searchParams: Promise<{ token?: string; login?: string }> }) {
  const { token, login } = await searchParams;
  const decision = decisionToken(token);
  if (!decision) return <main className="p-6">
    <h1>Invalid or expired decision link</h1><Link href="/admin/pipeline">Open the pipeline</Link>
  </main>;
  if (!await isAdmin()) return <main className="p-6"><h1>Sign in to review this decision</h1>
    <Login failed={login === "failed"} token={token} />
  </main>;
  const entry = await getEntry(decision.id).catch(() => null);
  return <main className="mx-auto max-w-2xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">Confirm teardown decision</h1>
    {entry?.status === "New" && !entry.contact_stopped_at ? <>
      <p>{entry.request.name}{entry.request.website ? ` · ${entry.request.website}` : ""}</p>
      <p>{decision.decision === "accept" ? "Reserve the first available week and email the questionnaire." :
        "Send a decline email and close this request."}</p>
      <form action={recordDecision}>
        <input type="hidden" name="token" value={token} />
        <button className="rounded border p-2">{decision.decision === "accept" ? "Confirm acceptance" : "Confirm not a fit"}</button>
      </form>
    </> : <p>This request cannot be acted on from this link. Check the pipeline.</p>}
    <Link href={`/admin/pipeline#${decision.id}`}>Back to the pipeline</Link>
  </main>;
}
