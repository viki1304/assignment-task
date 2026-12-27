// Black-box tests for a running server, local or deployed:
//   BASE_URL=https://your-app.vercel.app npm test
// Set TEST_MODE=1 here as well if the server has it enabled.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const TEST_MODE = process.env.TEST_MODE === "1";

const post = (body) =>
  fetch(`${BASE}/api/pastes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const read = (id, headers = {}) => fetch(`${BASE}/api/pastes/${id}`, { headers });
const create = async (body) => {
  const res = await post(body);
  assert.equal(res.status, 201);
  return res.json();
};

test("health check reports database access", async () => {
  const res = await fetch(`${BASE}/api/healthz`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test("creates a paste and reads it back unchanged", async () => {
  const content = "  héllo 👋\n\tline two\n";
  const { id, url } = await create({ content });
  assert.equal(url, `${BASE}/p/${id}`);
  const res = await read(id);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await res.json(), { content, remaining_views: null, expires_at: null });
});

test("rejects invalid input with a JSON 400", async () => {
  const bad = [
    "{not json", "null", [], {}, { content: "" }, { content: "   " }, { content: 5 },
    { content: "a\0b" }, { content: "x".repeat(1024 * 1024 + 1) },
    ...[0, -1, 1.5, "60", 2 ** 31].flatMap((v) => [
      { content: "x", ttl_seconds: v },
      { content: "x", max_views: v },
    ]),
  ];
  for (const body of bad) {
    const res = await post(body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
    assert.equal(typeof (await res.json()).error, "string");
  }
});

test("unknown ids return 404", async () => {
  for (const id of ["does-not-exist", "%00", "a%20b"]) {
    const res = await read(id);
    assert.equal(res.status, 404, id);
    assert.equal(typeof (await res.json()).error, "string");
  }
  assert.equal((await fetch(`${BASE}/p/does-not-exist`)).status, 404);
});

test("view limit counts down, then 404s in both API and HTML", async () => {
  const { id, url } = await create({ content: "x", max_views: 2 });
  assert.equal((await (await read(id)).json()).remaining_views, 1);
  assert.equal((await (await read(id)).json()).remaining_views, 0);
  assert.equal((await read(id)).status, 404);
  assert.equal((await fetch(url)).status, 404);
});

test("an HTML page load spends exactly one view", async () => {
  const { id, url } = await create({ content: "x", max_views: 3 });
  const page = await fetch(url);
  assert.equal(page.status, 200);
  await page.text();
  assert.equal((await (await read(id)).json()).remaining_views, 1);
});

test("API HEAD requests do not spend a view", async () => {
  const { id } = await create({ content: "x", max_views: 1 });
  const head = await fetch(`${BASE}/api/pastes/${id}`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal((await read(id)).status, 200);
});

test("concurrent reads never exceed the view limit", async () => {
  const { id } = await create({ content: "x", max_views: 5 });
  const responses = await Promise.all(Array.from({ length: 40 }, () => read(id)));
  assert.equal(responses.filter((r) => r.status === 200).length, 5);
  assert.equal(responses.filter((r) => r.status === 404).length, 35);
});

test("expires in real time", async () => {
  const { id, url } = await create({ content: "x", ttl_seconds: 3 });
  const res = await read(id);
  assert.equal(res.status, 200);
  assert.match((await res.json()).expires_at, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
  await new Promise((r) => setTimeout(r, 3200));
  assert.equal((await read(id)).status, 404);
  assert.equal((await fetch(url)).status, 404);
});

test("whichever limit is hit first applies", async () => {
  const { id } = await create({ content: "x", ttl_seconds: 3600, max_views: 1 });
  assert.equal((await read(id)).status, 200);
  assert.equal((await read(id)).status, 404);
});

test("x-test-now-ms is honoured only in test mode", async () => {
  const { id, url } = await create({ content: "x", ttl_seconds: 60 });
  const { expires_at } = await (await read(id)).json();
  const at = (ms) => ({ "x-test-now-ms": String(Date.parse(expires_at) + ms) });
  const expired = TEST_MODE ? 404 : 200;
  assert.equal((await read(id, at(-1))).status, 200);
  assert.equal((await read(id, at(0))).status, expired);
  assert.equal((await fetch(url, { headers: at(0) })).status, expired);
});

test("paste content is escaped in HTML", async () => {
  const { url } = await create({ content: "<script>alert(1)</script>" });
  const html = await (await fetch(url)).text();
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!html.includes("<script>alert(1)"));
});
