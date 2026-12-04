# Running the API on Replit

Replit hosts **only the API** (`services/api`). The mobile app is built with Expo EAS and
installed on phones.

## 1. Import the repository

Create a Repl from the GitHub repository. The `.replit` file declares Node 22 and
PostgreSQL 16 and runs `pnpm install --frozen-lockfile && pnpm dev`.

## 2. Database

Open the **Database** tool and create a PostgreSQL database. Replit sets `DATABASE_URL`
automatically. Use separate databases for development and production (decision D11).

## 3. Secrets

In the **Secrets** tool (never in files, never in chat), add:

| Secret               | Value                                                        |
| -------------------- | ------------------------------------------------------------ |
| `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32`                          |
| `SAFETY_ID_SALT`     | another random string (≥ 16 characters)                      |
| `BETTER_AUTH_URL`    | the public URL of the Repl, e.g. `https://<name>.replit.app` |
| `OPENAI_API_KEY`     | OpenAI project key (voice)                                   |
| `ANTHROPIC_API_KEY`  | Anthropic key (text practice)                                |

Optional: `PLATFORM_MONTHLY_BUDGET_USD` (default 100), `OPENAI_REALTIME_MODEL`
(default `gpt-realtime-2.1-mini`), `ANTHROPIC_CHAT_MODEL` (default `claude-haiku-5-5`),
`TRUSTED_ORIGINS`. Without AI keys you can set `VOICE_PROVIDER=simulation` and
`CHAT_PROVIDER=simulation` in development only.

Recommended for the OpenAI key: a dedicated project with a monthly spending limit set in
the OpenAI dashboard, in addition to the platform budget enforced by the API.

## 4. Run

Press **Run**. On start the API applies migrations, seeds products, plans and price
tables, then listens on port 3000 (exposed on port 80). Check `GET /health`.

## 5. Deploy

Use a **Reserved VM** deployment (configured in `.replit`): it builds with
`pnpm install --frozen-lockfile` plus an API type-check, and runs `NODE_ENV=production pnpm start`.
In production the API refuses to start with simulation providers.
