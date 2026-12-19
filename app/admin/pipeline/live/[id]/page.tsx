import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { live } from "@/lib/live/config";
import { host } from "@/lib/live/docs";
import { uuid } from "@/lib/pipeline/input";
import { isAdmin } from "@/lib/pipeline/security";
import { getEntry } from "@/lib/pipeline/store";
import { LiveCall } from "./live-call";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live call | Built-In Growth", robots: { index: false, follow: false } };

export default async function LiveCallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!await isAdmin()) redirect("/admin/pipeline");
  if (!live.enabled() || !uuid.test(id)) notFound();
  const entry = await getEntry(id);
  if (!entry) notFound();
  return <LiveCall id={id} client={host(entry.request.website) || "Client"} />;
}
