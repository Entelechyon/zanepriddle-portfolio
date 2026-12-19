import { live } from "./config";
import type { Notice } from "./flow";

// Push to Zane's phone through ntfy (free, open source). The topic name is the
// only secret: make it long and random. Failure to notify never fails a build.
export async function notify(notice: Notice) {
  const topic = live.ntfyTopic();
  if (!topic) return;
  try {
    const res = await fetch(`${live.ntfyServer()}/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        Title: notice.title,
        Priority: notice.priority === "high" ? "4" : "3",
        ...(notice.click ? { Click: notice.click } : {}),
      },
      body: notice.message,
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) console.error(`ntfy answered ${res.status}`);
  } catch (error) {
    console.error("ntfy failed", String(error));
  }
}
