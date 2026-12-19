// Live-call build settings. Everything is off until LIVE_CALL_MODE=on and the
// keys are set, so this can ship without changing the live site.
export const live = {
  enabled: () => process.env.LIVE_CALL_MODE === "on",
  githubToken: () => process.env.LIVE_GITHUB_TOKEN ?? "",
  callbackSecret: () => process.env.LIVE_CALLBACK_SECRET,
  ntfyTopic: () => process.env.NTFY_TOPIC ?? "",
  ntfyServer: () => process.env.NTFY_SERVER || "https://ntfy.sh",
  githubApi: () => process.env.LIVE_GITHUB_API || "https://api.github.com",
};
