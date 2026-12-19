// Live-call settings. Everything is off until LIVE_CALL_MODE=on and the keys
// are set, so this can ship without changing the live site.
const env = (name: string) => process.env[name] ?? "";

export const live = {
  enabled: () => process.env.LIVE_CALL_MODE === "on",
  // GitHub: a token that can create repos from the template and set their
  // Actions secrets and variables (see delivery/WORKSPACE_RUNBOOK.md).
  githubToken: () => env("LIVE_GITHUB_TOKEN"),
  githubApi: () => env("LIVE_GITHUB_API") || "https://api.github.com",
  starterRepo: () => env("LIVE_STARTER_REPO") || "Entelechyon/built-in-growth-starter",
  repoOwner: () => env("LIVE_REPO_OWNER") || "Entelechyon",
  // Vercel: each client gets a project for the demo screen.
  vercelToken: () => env("LIVE_VERCEL_TOKEN"),
  vercelTeamId: () => env("LIVE_VERCEL_TEAM_ID"),
  vercelApi: () => env("LIVE_VERCEL_API") || "https://api.vercel.com",
  // Copied into each client repo for the build agent.
  claudeOauthToken: () => env("LIVE_CLAUDE_CODE_OAUTH_TOKEN"),
  anthropicKey: () => env("LIVE_ANTHROPIC_API_KEY") || env("ANTHROPIC_API_KEY"),
  anthropicApi: () => env("LIVE_ANTHROPIC_API") || "https://api.anthropic.com",
  callbackSecret: () => process.env.LIVE_CALLBACK_SECRET,
  siteOrigin: () => env("LIVE_SITE_ORIGIN") || "https://zanepriddle.com",
  calcomSecret: () => env("CALCOM_WEBHOOK_SECRET"),
  cronSecret: () => env("LIVE_CRON_SECRET"),
  ntfyTopic: () => env("NTFY_TOPIC"),
  ntfyServer: () => env("NTFY_SERVER") || "https://ntfy.sh",
};
