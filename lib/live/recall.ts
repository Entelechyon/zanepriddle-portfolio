// Recall.ai notetaker. The bot joins with recording off; recording starts only
// when Zane presses "Consent given", with real-time transcript webhooks to the
// site. Recall keeps the video for at most 72 hours: the site copies it to
// Zane's own private storage and then deletes it from Recall.
import { live } from "./config";

async function recall(path: string, body?: unknown, ok = [200, 201, 204], method = "POST") {
  const key = live.recallApiKey();
  if (!key) throw new Error("RECALL_API_KEY is not set");
  const res = await fetch(`${live.recallApi()}/api/v1${path}`, {
    method,
    headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(20_000),
  });
  if (!ok.includes(res.status)) throw new Error(`Recall ${path.replace(/[0-9a-f-]{36}/, ":id")} answered ${res.status}`);
  return res.json().catch(() => null);
}

export async function createBot(meetingUrl: string, entryId: string): Promise<string> {
  const bot = (await recall("/bot/", {
    meeting_url: meetingUrl,
    bot_name: "Notetaker (Built-In Growth)",
    recording_config: null, // joins without recording until consent
    metadata: { entry_id: entryId },
  })) as { id: string };
  return bot.id;
}

export async function startRecording(botId: string, webhookUrl: string) {
  await recall(`/bot/${botId}/start_recording/`, {
    transcript: { provider: { recallai_streaming: { mode: "prioritize_low_latency", language_code: "en" } } },
    realtime_endpoints: [{ type: "webhook", url: webhookUrl, events: ["transcript.data"] }],
    retention: { type: "timed", hours: 72 }, // copied to Zane's storage, then deleted at Recall
  });
}

export const pauseRecording = (botId: string) => recall(`/bot/${botId}/pause_recording/`);
export const resumeRecording = (botId: string) => recall(`/bot/${botId}/resume_recording/`);
export const leaveCall = (botId: string) => recall(`/bot/${botId}/leave_call/`);

/** The mixed mp4's download link once Recall has finished processing, else null. */
export async function videoUrl(botId: string): Promise<string | null> {
  const bot = (await recall(`/bot/${botId}/`, undefined, [200], "GET")) as {
    recordings?: { media_shortcuts?: { video_mixed?: { data?: { download_url?: string | null } | null } | null } }[];
  };
  for (const r of bot.recordings ?? []) {
    const url = r.media_shortcuts?.video_mixed?.data?.download_url;
    if (typeof url === "string" && url.startsWith("https://")) return url;
  }
  return null;
}

export const deleteMedia = (botId: string) => recall(`/bot/${botId}/delete_media/`);
