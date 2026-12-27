import { getNow } from "@/lib/clock";
import { json, serverError } from "@/lib/http";
import { createPaste } from "@/lib/pastes";
import { parseNewPaste } from "@/lib/validation";

function baseUrl(request: Request): string {
  const configured = process.env.APP_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.slice(0, -1);
  return `${proto.split(",")[0].trim()}://${host}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Request body must be valid JSON" }, 400);
  }

  const parsed = parseNewPaste(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  try {
    const id = await createPaste(parsed.value, getNow(request.headers));
    return json({ id, url: `${baseUrl(request)}/p/${id}` }, 201);
  } catch (err) {
    return serverError(err);
  }
}
