import { randomBytes } from "node:crypto";
import { query } from "./db";
import type { NewPaste } from "./validation";

export type PasteView = {
  content: string;
  remainingViews: number | null;
  expiresAt: Date | null;
};

type Row = {
  content: string;
  max_views: number | null;
  view_count: number;
  expires_at: Date | null;
};

export async function createPaste(input: NewPaste, now: Date): Promise<string> {
  // 72 random bits: the link is the only access control, so it must be unguessable.
  const id = randomBytes(9).toString("base64url");
  const expiresAt =
    input.ttlSeconds === null ? null : new Date(now.getTime() + input.ttlSeconds * 1000);
  await query(
    `INSERT INTO pastes (id, content, created_at, expires_at, max_views)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, input.content, now, expiresAt, input.maxViews],
  );
  return id;
}

/**
 * Fetches a paste and spends one view, or returns null if it is missing,
 * expired or used up.
 *
 * The check and the increment are a single UPDATE. Concurrent requests queue on
 * the row lock and re-check the WHERE clause against the updated row, so a
 * paste can never be served more than max_views times.
 */
export async function viewPaste(id: string, now: Date): Promise<PasteView | null> {
  const { rows } = await query<Row>(
    `UPDATE pastes
        SET view_count = view_count + 1
      WHERE id = $1
        AND (expires_at IS NULL OR expires_at > $2)
        AND (max_views IS NULL OR view_count < max_views)
      RETURNING content, max_views, view_count, expires_at`,
    [id, now],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    content: row.content,
    remainingViews: row.max_views === null ? null : row.max_views - row.view_count,
    expiresAt: row.expires_at,
  };
}

/** Whether a paste is available, without spending a view. */
export async function pasteExists(id: string, now: Date): Promise<boolean> {
  const { rowCount } = await query(
    `SELECT 1 FROM pastes
      WHERE id = $1
        AND (expires_at IS NULL OR expires_at > $2)
        AND (max_views IS NULL OR view_count < max_views)`,
    [id, now],
  );
  return rowCount === 1;
}
