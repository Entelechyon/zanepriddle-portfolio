// Loaded only into the local test server. No real provider requests leave it.
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";

if (process.env.PIPELINE_EMAIL_MODE !== "test" || process.env.RESEND_API_KEY !== "local-stub" ||
  !process.env.PIPELINE_TEST_LOG) throw new Error("Provider stubs require a local test run.");
const realFetch = globalThis.fetch;
const mail = new Map();
const log = (event) => appendFileSync(process.env.PIPELINE_TEST_LOG, JSON.stringify(event) + "\n");

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname === "api.resend.com") {
    const payload = JSON.parse(init.body);
    assert.deepEqual(payload.to, ["delivered@resend.dev"]);
    assert.equal(payload.reply_to, undefined);
    assert.equal(payload.from, "Built-In Growth Test <onboarding@resend.dev>");
    const key = new Headers(init.headers).get("Idempotency-Key");
    assert.ok(key);
    if (mail.has(key)) {
      assert.deepEqual(payload, mail.get(key).payload);
      log({ type: "resend-replay", key });
      return Response.json({ id: mail.get(key).id });
    }
    const id = String(mail.size + 1);
    mail.set(key, { id, payload });
    log({ type: "resend", key, payload });
    if (key.endsWith("/teardown") && payload.text.includes("ambiguous-send")) {
      // Simulate the provider creating the message but losing the response.
      return Response.json({}, { status: 503 });
    }
    return Response.json({ id });
  }
  if (url.hostname === "api.anthropic.com") {
    assert.equal(new Headers(init.headers).get("x-api-key"), "local-stub");
    const body = JSON.parse(init.body);
    const data = JSON.parse(body.messages[0].content);
    assert.equal(data.answers.email, undefined);
    assert.equal(data.answers.website, undefined);
    assert.equal(data.answers.name, undefined);
    log({ type: "claude" });
    if (data.answers.task.includes("triage unavailable")) return Response.json({}, { status: 503 });
    return Response.json({
      content: [{ type: "text", text: JSON.stringify({
        fitNote: "Good fit if the owner can show a typical enquiry.",
        firstFix: "Make a quote follow-up list.", suggestedWeek: data.availableMondays[0],
      }) }],
    });
  }
  if (url.hostname === "api.kit.com") {
    log({ type: "forbidden-kit" });
    throw new Error("Test requests must never reach Kit.");
  }
  return realFetch(input, init);
};
