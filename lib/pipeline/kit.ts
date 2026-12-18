import type { TeardownRequest } from "./input";

async function kit(apiKey: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.kit.com/v4${path}`, {
    signal: AbortSignal.timeout(4000),
    ...init,
    headers: { "X-Kit-Api-Key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Kit responded ${res.status}`);
  return res.json();
}

// Adds someone who ticked the box to Kit, tagged so Zane can see where they came from.
export async function addToList(req: TeardownRequest) {
  const apiKey = process.env.KIT_API_KEY;
  const tagName = process.env.KIT_TAG_NAME || "teardown-optin";
  if (!apiKey) {
    console.warn("Mailing list opt-in not synced: KIT_API_KEY missing");
    return;
  }
  const { subscriber } = await kit(apiKey, "/subscribers", {
    method: "POST",
    body: JSON.stringify({ email_address: req.email, first_name: req.name.split(/\s+/)[0] }),
  });
  const { tags } = await kit(apiKey, "/tags?per_page=1000");
  let tag = (tags as { id: number; name: string }[]).find((t) => t.name === tagName);
  if (!tag) {
    tag = (await kit(apiKey, "/tags", { method: "POST", body: JSON.stringify({ name: tagName }) })).tag;
  }
  await kit(apiKey, `/tags/${tag!.id}/subscribers/${subscriber.id}`, { method: "POST", body: "{}" });
}
