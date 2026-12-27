"use client";

import { useState, type FormEvent } from "react";

const TTL_OPTIONS = [
  ["", "Never"],
  ["600", "10 minutes"],
  ["3600", "1 hour"],
  ["86400", "1 day"],
  ["604800", "1 week"],
  ["2592000", "30 days"],
];

export function PasteForm() {
  const [content, setContent] = useState("");
  const [ttl, setTtl] = useState("");
  const [maxViews, setMaxViews] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setUrl(null);
    setCopied(false);
    try {
      const res = await fetch("/api/pastes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          ...(ttl && { ttl_seconds: Number(ttl) }),
          ...(maxViews && { max_views: Number(maxViews) }),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Could not create the paste. Try again.");
      setUrl(data.url);
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the paste. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Could not copy automatically. Select the link and copy it.");
    }
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="content">Text</label>
      <textarea
        id="content"
        required
        rows={14}
        spellCheck={false}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />

      <div className="options">
        <div>
          <label htmlFor="ttl">Expires after</label>
          <select id="ttl" value={ttl} onChange={(e) => setTtl(e.target.value)}>
            {TTL_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="views">Maximum views</label>
          <input
            id="views"
            type="number"
            min={1}
            max={2147483647}
            step={1}
            placeholder="Unlimited"
            value={maxViews}
            onChange={(e) => setMaxViews(e.target.value)}
          />
        </div>
        <button type="submit" disabled={busy || content.trim() === ""}>
          {busy ? "Creating…" : "Create link"}
        </button>
      </div>

      <div aria-live="polite">
        {error && <p className="error">{error}</p>}
        {url && (
          <div className="result">
            <a href={url}>{url}</a>
            <button type="button" className="secondary" onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
