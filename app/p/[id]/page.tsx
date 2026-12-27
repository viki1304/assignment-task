import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getNow } from "@/lib/clock";
import { isPasteId } from "@/lib/http";
import { viewPaste } from "@/lib/pastes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paste | Pastebin Lite" };

export default async function PastePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paste = isPasteId(id) ? await viewPaste(id, getNow(await headers())) : null;
  if (!paste) notFound();

  const { remainingViews, expiresAt } = paste;
  return (
    <>
      <h1>Paste</h1>
      {(remainingViews !== null || expiresAt) && (
        <p className="meta">
          {remainingViews !== null && (
            <span>
              {remainingViews === 0
                ? "This was the last view. The link no longer works."
                : `Views left: ${remainingViews}`}
            </span>
          )}
          {expiresAt && (
            <span>
              Expires{" "}
              <time dateTime={expiresAt.toISOString()}>
                {expiresAt.toISOString().slice(0, 16).replace("T", " ")} UTC
              </time>
            </span>
          )}
        </p>
      )}
      {/* React escapes this, so HTML or scripts in a paste show as plain text. */}
      <pre>{paste.content}</pre>
    </>
  );
}
