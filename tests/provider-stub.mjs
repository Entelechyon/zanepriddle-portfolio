// Loaded only into the local test server. No real provider requests leave it.
import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

// "off" runs the app with automatic follow-up email off; the stubs still catch every request.
if (!["test", "off"].includes(process.env.PIPELINE_EMAIL_MODE) || process.env.VERCEL_ENV || process.env.RESEND_API_KEY !== "local-stub" ||
  !process.env.PIPELINE_TEST_LOG) throw new Error("Provider stubs require a local test run.");
const realFetch = globalThis.fetch;
const mail = new Map();
if (existsSync(process.env.PIPELINE_TEST_LOG)) {
  for (const line of readFileSync(process.env.PIPELINE_TEST_LOG, "utf8").trim().split("\n").filter(Boolean)) {
    const event = JSON.parse(line);
    if (event.type === "resend") mail.set(event.key, { id: event.id, payload: event.payload });
  }
}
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
    log({ type: "resend-attempt", key });
    if (mail.has(key)) {
      assert.deepEqual(payload, mail.get(key).payload);
      log({ type: "resend-replay", key });
      return Response.json({ id: mail.get(key).id });
    }
    const id = String(mail.size + 1);
    mail.set(key, { id, payload });
    log({ type: "resend", key, payload, id });
    if (key.endsWith("/teardown") && payload.text.includes("ambiguous-send")) {
      // Simulate the provider creating the message but losing the response.
      return Response.json({}, { status: 503 });
    }
    return Response.json({ id });
  }
  if (url.hostname === "api.anthropic.com") {
    const headers = new Headers(init.headers);
    assert.ok(headers.get("x-api-key") === "local-stub" || headers.get("authorization") === "Bearer local-stub");
    const body = JSON.parse(init.body);
    const data = JSON.parse(body.messages[0].content);
    assert.equal(data.answers.email, undefined);
    assert.equal(data.answers.website, undefined);
    assert.equal(data.answers.name, undefined);
    assert.ok(!init.body.includes("@"), "no email address reaches the model");
    // Test websites are fictional, so no research tools are offered.
    assert.equal(data.website, null);
    assert.equal(body.tools, undefined);
    log({ type: "claude" });
    if (data.answers.task.includes("triage unavailable")) return Response.json({}, { status: 503 });
    return Response.json({
      id: "msg_stub", type: "message", role: "assistant", model: body.model,
      stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
      content: [{ type: "text", text: JSON.stringify({
        fitNote: "Good fit if the owner can show a typical enquiry.",
        firstFix: "Make a quote follow-up list.", suggestedWeek: data.availableMondays[0],
        improvements: ["Draft replies for approval", "Follow up quiet quotes", "A dashboard of open quotes"],
        oneWeek: "By Friday you'd have one list of open quotes with follow-up dates",
      }) }],
    });
  }
  if (url.hostname === "api.kit.com") {
    log({ type: "forbidden-kit" });
    throw new Error("Test requests must never reach Kit.");
  }
  return realFetch(input, init);
};
