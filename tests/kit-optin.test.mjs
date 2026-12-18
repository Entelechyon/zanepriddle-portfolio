import assert from "node:assert/strict";
import { test } from "node:test";
import { addToList } from "../lib/pipeline/kit.ts";

test("Kit retains the subscriber creation and teardown-optin tag flow", async (t) => {
  const original = { key: process.env.KIT_API_KEY, tag: process.env.KIT_TAG_NAME };
  process.env.KIT_API_KEY = "kit-local-stub";
  delete process.env.KIT_TAG_NAME;
  t.after(() => {
    if (original.key === undefined) delete process.env.KIT_API_KEY;
    else process.env.KIT_API_KEY = original.key;
    if (original.tag === undefined) delete process.env.KIT_TAG_NAME;
    else process.env.KIT_TAG_NAME = original.tag;
  });
  const history = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers["X-Kit-Api-Key"], "kit-local-stub");
    const p = new URL(url).pathname;
    history.push([p, options.method || "GET", options.body ? JSON.parse(options.body) : null]);
    if (p === "/v4/subscribers") return Response.json({ subscriber: { id: 17 } });
    if (p === "/v4/tags" && options.method === "POST") return Response.json({ tag: { id: 9 } });
    if (p === "/v4/tags") return Response.json({ tags: [] });
    return Response.json({});
  });
  await addToList({ name: "Fictional Applicant", email: "fake@example.test", updates: true });
  assert.deepEqual(history, [
    ["/v4/subscribers", "POST", { email_address: "fake@example.test", first_name: "Fictional" }],
    ["/v4/tags", "GET", null],
    ["/v4/tags", "POST", { name: "teardown-optin" }],
    ["/v4/tags/9/subscribers/17", "POST", {}],
  ]);
});
