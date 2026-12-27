export const MAX_CONTENT_BYTES = 1024 * 1024;
export const MAX_INT = 2_147_483_647; // Postgres integer; about 68 years as a TTL

export type NewPaste = { content: string; ttlSeconds: number | null; maxViews: number | null };
type Result = { ok: true; value: NewPaste } | { ok: false; error: string };

const isPositiveInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MAX_INT;

export function parseNewPaste(body: unknown): Result {
  const fail = (error: string): Result => ({ ok: false, error });

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return fail("Request body must be a JSON object");
  }
  const { content, ttl_seconds, max_views } = body as Record<string, unknown>;

  if (typeof content !== "string" || content.trim() === "") {
    return fail("content is required and must be a non-empty string");
  }
  if (content.includes("\0")) {
    return fail("content must not contain NUL characters"); // Postgres text cannot store them
  }
  if (Buffer.byteLength(content) > MAX_CONTENT_BYTES) {
    return fail("content must be at most 1 MB");
  }
  if (ttl_seconds != null && !isPositiveInt(ttl_seconds)) {
    return fail(`ttl_seconds must be an integer between 1 and ${MAX_INT}`);
  }
  if (max_views != null && !isPositiveInt(max_views)) {
    return fail(`max_views must be an integer between 1 and ${MAX_INT}`);
  }
  return {
    ok: true,
    value: { content, ttlSeconds: ttl_seconds ?? null, maxViews: max_views ?? null },
  };
}
