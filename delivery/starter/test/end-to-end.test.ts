import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { GET, POST } from "../api/run.ts";

// The whole path: request in through the webhook, decision, record delivered to
// a safe destination (a local server standing in for the client's sheet or CRM).

type Received = { key: string | undefined; body: Record<string, unknown> };
const received: Received[] = [];
const destination = createServer(async (req: IncomingMessage, res) => {
  let data = "";
  for await (const chunk of req) data += chunk;
  received.push({ key: req.headers["idempotency-key"] as string | undefined, body: JSON.parse(data) });
  res.writeHead(201).end();
});
destination.listen(0, "127.0.0.1");
await once(destination, "listening");
const address = destination.address();
assert.ok(address && typeof address === "object");
process.env.JOB_DESTINATION_URL = `http://127.0.0.1:${address.port}/records`;
process.env.JOB_WEBHOOK_SECRET = "s".repeat(40);
test.after(() => destination.close());

const call = (body: unknown, secret = "s".repeat(40)) => POST(new Request("http://local/api/run", {
  method: "POST", headers: { "x-job-secret": secret, "Content-Type": "application/json" }, body: JSON.stringify(body),
}));
const enquiry = { id: "e2e-1", from: "customer@example.test", message: "How much for two kayaks?" };

test("rejects a wrong secret and a bad body", async () => {
  assert.equal((await call(enquiry, "wrong")).status, 403);
  assert.equal((await call({ id: 1 })).status, 400);
  assert.equal(received.length, 0);
});

test("shadow mode decides but delivers nothing", async () => {
  process.env.JOB_MODE = "shadow";
  const res = await call(enquiry);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).acted, false);
  assert.equal(received.length, 0);
});

test("live mode delivers one record to the destination, with a stable idempotency key", async () => {
  process.env.JOB_MODE = "live";
  assert.equal((await call(enquiry)).status, 200);
  assert.equal((await call(enquiry)).status, 200); // a duplicated trigger
  assert.equal(received.length, 2);
  assert.deepEqual(received[0].body, { id: "e2e-1", from: "customer@example.test", kind: "quote", reply: "quote-template" });
  assert.equal(received[0].key, "e2e-1");
  assert.equal(received[1].key, received[0].key, "the destination can drop the duplicate");
});

test("assisted mode holds an uncertain case for a person", async () => {
  process.env.JOB_MODE = "assisted";
  const before = received.length;
  const res = await call({ id: "e2e-2", from: "c@example.test", message: "How much is it, and can I book Saturday?" });
  const out = await res.json();
  assert.equal(out.acted, false);
  assert.equal(out.needsPerson, true);
  assert.equal(received.length, before);
});

test("a destination failure is reported, not hidden", async () => {
  process.env.JOB_MODE = "live";
  process.env.JOB_DESTINATION_URL = "http://127.0.0.1:1/unreachable";
  assert.equal((await call({ ...enquiry, id: "e2e-3" })).status, 500);
});

test("health check shows the mode only", async () => {
  process.env.JOB_MODE = "off";
  assert.deepEqual(await GET().json(), { ok: true, mode: "off" });
});
