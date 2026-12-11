# Endfield Daily Claim

TypeScript + Bun toolkit for Arknights: Endfield daily SKPORT attendance.

- MCP over stdio for OpenCode.
- Streamable HTTP MCP for a publicly hosted ChatGPT connection.
- GitHub Actions scheduled claim at **03:17 WIB**, with a backup run at **03:47 WIB**.
- Status check before claim; roles already claimed today are skipped. A claim is sent only when SKPORT explicitly reports `hasToday: false`.
- Supports multiple account tokens and bound Endfield roles.
- Optional Telegram notifications with claim status, result summary, workflow link, and a manual SKPORT sign-in verification link. When SKPORT returns the exact awarded item IDs, notifications also link directly to each item page.

> This project uses community reverse-engineered SKPORT endpoints. They are unofficial and may change without notice. Use at your own risk and check the repository's license/terms before relying on it.

## Requirements

- Bun 1.2+
- A GitHub account for scheduled automation
- A SKPORT `ACCOUNT_TOKEN` (never share it)

## 1. Get ACCOUNT_TOKEN

1. Sign in at <https://game.skport.com/endfield/sign-in>.
2. Open browser DevTools (`F12`) → **Network**.
3. Reload the page and filter requests for `grant`.
4. Open `https://as.gryphline.com/user/oauth2/v2/grant`.
5. In **Payload**, copy the `token` value. This is `ACCOUNT_TOKEN`.

Treat this token like a password: it can grant access to your SKPORT account. Never paste it into chat, commit it, or put it in a screenshot.

## 2. Run locally

```bash
bun install
cp .env.example .env
```

Put the token in `.env`:

```env
ACCOUNT_TOKEN=your_token_here
```

Then test:

```bash
bun run status
bun run claim
```

`status` is read-only. `claim` checks today's attendance first, only sends the POST when SKPORT explicitly returns the boolean `hasToday: false`, then checks status again to verify the result. If the response omits or changes that status field, the tool fails closed and does not guess from a reward index, streak count, or calendar day. A repeated run skips a role already claimed; after an ambiguous POST failure, the tool rechecks status before treating it as a failure.

## 3. GitHub Actions at 03:00 WIB

1. Open **Settings → Secrets and variables → Actions → New repository secret**.
2. Add either:
   - `ACCOUNT_TOKEN` = your single account token, or
   - `SKPORT_TOKENS` = JSON array, e.g.:

```json
[
  {
    "accountToken": "YOUR_ACCOUNT_TOKEN",
    "accountName": "Main",
    "language": "en"
  }
]
```

3. For optional Telegram notifications, add repository secrets:
   - `TELEGRAM_BOT_TOKEN` = token created with `@BotFather`.
   - `TELEGRAM_CHAT_ID` = destination chat ID. For a private chat, open your bot and send `/start` first.
4. Open **Actions** and enable workflows.
5. Run **Endfield Daily Claim → Run workflow** once to test immediately.

The workflow runs at `17 20 * * *` UTC (03:17 WIB) and has a backup at `47 20 * * *` UTC (03:47 WIB). GitHub scheduled workflows can be delayed during high load; the schedule is not an exact-time SLA. Scheduled workflows run from the default branch. Telegram notification is skipped until both Telegram secrets are configured.

## 4. OpenCode MCP (local stdio)

After `bun install`, add this to your OpenCode config (usually `opencode.json`):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "endfield-daily-claim": {
      "type": "local",
      "command": ["bun", "run", "/ABSOLUTE/PATH/endfield-daily-claim/src/index.ts"],
      "environment": {
        "ACCOUNT_TOKEN": "YOUR_ACCOUNT_TOKEN"
      },
      "enabled": true
    }
  }
}
```

Prefer loading environment variables from your shell or a secret manager rather than storing a token directly in a config file. The MCP server inherits environment variables from the process that launches it. If you use `.env`, run it through a small launcher that loads `.env`, or export `ACCOUNT_TOKEN` before starting OpenCode.

Tools exposed:
- `endfield_check_status` — read-only attendance status.
- `endfield_claim_daily` — claims today's reward; requires `confirm: true`.

## 5. ChatGPT remote MCP

ChatGPT cannot connect to a process running only on your PC. It needs a reachable HTTPS MCP endpoint.

Deploy this project as a persistent Node/Bun web service on a host that supports Bun and HTTPS, then configure:
- Start command: `bun run http`
- Environment: `MCP_API_KEY` (random secret, minimum 32 characters), plus `ACCOUNT_TOKEN` or `SKPORT_TOKENS`
- MCP URL: `https://YOUR-HOST/mcp`
- Authorization: Bearer token using the same `MCP_API_KEY`

The HTTP server protects `/mcp` with bearer authentication and exposes `/health` for a basic health check. Do not expose an unauthenticated MCP endpoint. ChatGPT connector availability and remote MCP setup depend on the ChatGPT plan/workspace and current connector settings.

**Important:** GitHub Actions and the MCP server are separate processes. GitHub Actions can perform scheduled claims without the MCP web service running. ChatGPT's remote MCP endpoint requires an always-reachable HTTPS host; GitHub Actions alone is not a remote MCP host.

## Environment variables

| Variable | Required | Description |
|---|---:|---|
| `ACCOUNT_TOKEN` | One of these | Single SKPORT account token |
| `SKPORT_TOKENS` | One of these | JSON array for multiple accounts |
| `MCP_API_KEY` | HTTP mode only | Bearer secret, at least 32 characters |
| `PORT` | No | HTTP port, defaults to `3000` |

## Commands

```bash
bun run status       # check status, no claim
bun run claim        # claim if not yet claimed today
bun run test         # attendance status/index edge cases
bun run mcp          # local OpenCode MCP over stdio
bun run http         # remote Streamable HTTP MCP
bun run typecheck    # TypeScript check
```

## Troubleshooting

- **OAuth grant failed / invalid token:** sign out/in on SKPORT and obtain a fresh `ACCOUNT_TOKEN`.
- **No Endfield character binding:** make sure the SKPORT account has an Endfield character bound.
- **Signature/auth errors:** SKPORT may have changed its unofficial API/signature flow; update the client implementation.
- **Already claimed:** normal; the tool reports `already_claimed` and does not send another claim.
- **No reward details:** SKPORT response schemas may vary by server or campaign.
- **Claim skipped because status is unknown:** the attendance response did not contain a boolean `hasToday`; inspect the API response with credentials removed and update the parser only from a confirmed status field. Reward-cycle indexes and streak totals are not safe substitutes.
- **Already claimed without an item link:** SKPORT's status response may confirm `hasToday` without returning the historical `awardIds`. The notification still links to the official sign-in calendar for manual verification; a direct item page is included only when the API returned an item ID.

## Security

- Keep the GitHub repository private.
- Use GitHub Actions Secrets, not repository variables, for tokens.
- Never commit `.env`.
- Rotate the token if it is accidentally exposed.
- Avoid sharing logs containing request headers or credentials.

## API references

Implementation is based on community reverse-engineering and public examples:
- [AKEF-Checkin](https://github.com/vermilion10/akef-checkin)
- [SKPORT API docs (unofficial)](https://github.com/AixLnyt/skport-api-docs)
- [Automated check-in flow notes](https://pure.vermilion10.dev/blog/article-akefcheckin/)


