import { query } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await query("SELECT 1");
    return json({ ok: true });
  } catch (err) {
    console.error("health check failed", err);
    return json({ ok: false }, 503);
  }
}
