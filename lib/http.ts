export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function serverError(err: unknown): Response {
  console.error(err);
  return json({ error: "Internal server error" }, 500);
}

/** Path segments that cannot be one of our ids never need to reach the database. */
export const isPasteId = (id: string) => /^[\w-]{1,64}$/.test(id);
