/**
 * Current time for expiry logic. With TEST_MODE=1, the x-test-now-ms header
 * overrides it so expiry can be tested without waiting. Otherwise the header is
 * ignored, or anyone could revive an expired paste by sending an old timestamp.
 */
export function getNow(headers: Headers): Date {
  if (process.env.TEST_MODE === "1") {
    const raw = headers.get("x-test-now-ms");
    if (raw && /^\d+$/.test(raw)) {
      const date = new Date(Number(raw));
      if (!Number.isNaN(date.getTime())) return date;
    }
  }
  return new Date();
}
