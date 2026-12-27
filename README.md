# Pastebin Lite

Create a text paste, get a link, share it. A paste can expire after a set time, after a number of views, or both (whichever comes first).

Built with Next.js (App Router), TypeScript and Postgres.

## Run locally

Requires Node 20.9+ and a Postgres database.

```bash
npm install
cp .env.example .env.local   # then set DATABASE_URL
npm run dev                  # http://localhost:3000
```

There is no migration step: the table is created on the first request.

## API

| Request | Success | Failure |
| --- | --- | --- |
| `GET /api/healthz` | `200 { "ok": true }` | `503 { "ok": false }` if the database is unreachable |
| `POST /api/pastes` with `{ "content": string, "ttl_seconds"?: int >= 1, "max_views"?: int >= 1 }` | `201 { "id", "url" }` | `400 { "error" }` |
| `GET /api/pastes/:id` | `200 { "content", "remaining_views", "expires_at" }` (the last two are `null` when unlimited) | `404 { "error" }` |
| `GET /p/:id` | HTML page | `404` page |

Missing, expired and used-up pastes all return the same 404.

## Tests

The tests make HTTP requests to a running server, so they work locally and against a deployment:

```bash
npm test
BASE_URL=https://your-app.vercel.app npm test
```

If the server runs with `TEST_MODE=1`, set it for the test command too.

## Deploy (Vercel and Neon)

1. Create a Neon database and copy its **pooled** connection string.
2. Import the repository in Vercel and set `DATABASE_URL`.
3. Deploy, then run the tests against the public URL.

## Design decisions

- **Postgres for persistence.** Serverless instances share no memory, so all state has to live outside the process.
- **View limits are enforced in one SQL `UPDATE ... RETURNING`.** Checking first and incrementing second would let two simultaneous readers both take the last view. In a single statement, the row lock makes them take turns, and Postgres re-checks the limit for the second one.
- **Expiry is checked on read.** Correctness doesn't depend on a cleanup job. Expired rows do stay in the database; a scheduled `DELETE` would be the next addition.
- **Opening the HTML page counts as a view**, the same as an API read. The page that spends the last view still shows the content.
- **Random 72-bit ids.** The link is the only protection, so ids must not be guessable or sequential.
- **Pastes are rendered as text.** React escapes the content, so a paste cannot run scripts.
- **`TEST_MODE=1`** lets the `x-test-now-ms` header (milliseconds since the epoch) set the current time for expiry checks. It is ignored otherwise.

## Known limits

- Content is limited to 1 MB.
- Chat apps that fetch link previews load the page and so use up a view.
- There is no rate limiting.
