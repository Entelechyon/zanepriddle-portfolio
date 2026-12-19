import { live } from "@/lib/live/config";
import { videoStream } from "@/lib/live/recordings";
import { uuid } from "@/lib/pipeline/input";
import { isAdmin } from "@/lib/pipeline/security";

// The saved call video, for Zane only. Streamed from the private store; never cached.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!live.enabled() || !uuid.test(id) || !await isAdmin()) return new Response("Not found", { status: 404 });
  const result = await videoStream(id);
  if (!result) return new Response("Not found", { status: 404 });
  return new Response(result.stream, {
    headers: { "Content-Type": "video/mp4", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
