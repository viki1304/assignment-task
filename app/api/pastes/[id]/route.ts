import { getNow } from "@/lib/clock";
import { isPasteId, json, serverError } from "@/lib/http";
import { pasteExists, viewPaste } from "@/lib/pastes";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const paste = isPasteId(id) ? await viewPaste(id, getNow(request.headers)) : null;
    if (!paste) return json({ error: "Paste not found" }, 404);
    return json({
      content: paste.content,
      remaining_views: paste.remainingViews,
      expires_at: paste.expiresAt?.toISOString() ?? null,
    });
  } catch (err) {
    return serverError(err);
  }
}

// Next.js would otherwise answer HEAD by running GET, which would spend a view.
export async function HEAD(request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const found = isPasteId(id) && (await pasteExists(id, getNow(request.headers)));
    return new Response(null, {
      status: found ? 200 : 404,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error(err);
    return new Response(null, { status: 500 });
  }
}
