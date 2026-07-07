# Stanguard & Sailors — Production Architecture

Target: GitHub repo → Cloudflare Pages (static front) + Pages Functions (API) + D1 (database).
The current front end stays as-is; only `assets/js/data.js` and `assets/js/auth.js` switch from
localStorage to `fetch('/api/...')`.

```
GitHub repo (git push = auto deploy)
        │
┌───────┴─────────────────────────────────────────┐
│                Cloudflare Pages                  │
│  /*.html, /assets/*      → static site           │
│  /functions/api/*        → serverless API        │
│  /functions/scheduled    → cron (payment watcher)│
└───────┬──────────────┬──────────────┬───────────┘
        │              │              │
   Cloudflare D1   Blockchain RPC   Resend
   (SQL database)  (Polygon/Base/   (transactional
                    Tron — USDC/     e-mail)
                    USDT transfers)
```

Everything above runs on free tiers. No payment processor — payments go straight
to the owner's own wallet (see "Self-built USDC/USDT gateway").

---

## D1 schema (draft)

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,          -- PBKDF2/scrypt via WebCrypto
  name TEXT NOT NULL,
  role TEXT DEFAULT 'client',       -- client | admin | affiliate
  plan TEXT,
  verified INTEGER DEFAULT 0,
  blocked INTEGER DEFAULT 0,
  paid_until TEXT,                  -- ISO date; NULL = unpaid
  created_at TEXT NOT NULL
);

CREATE TABLE email_tokens (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  purpose TEXT NOT NULL,            -- verify | reset
  expires_at TEXT NOT NULL
);

CREATE TABLE signals (
  id TEXT PRIMARY KEY,              -- SG-2607-01
  pair TEXT, dir TEXT,
  entry REAL, sl REAL, tp REAL,
  opened TEXT, closed TEXT,
  result_pct REAL,
  status TEXT DEFAULT 'active'
);

CREATE TABLE copied_trades (
  user_id INTEGER NOT NULL,
  signal_id TEXT NOT NULL,
  copied_at TEXT NOT NULL,
  PRIMARY KEY (user_id, signal_id)
);

CREATE TABLE codes (
  code TEXT PRIMARY KEY,
  owner_id INTEGER NOT NULL,        -- affiliate user
  discount_pct REAL DEFAULT 0,
  active INTEGER DEFAULT 1
);

CREATE TABLE invoices (
  id TEXT PRIMARY KEY,              -- e.g. INV-8F3K2A
  user_id INTEGER NOT NULL,
  plan TEXT NOT NULL,
  base_amount REAL NOT NULL,        -- list price after discount
  unique_amount TEXT NOT NULL,      -- exact amount to send, e.g. "99.004213"
  chain TEXT NOT NULL,              -- polygon | base | tron
  token TEXT NOT NULL,              -- USDT | USDC
  code TEXT,                        -- referral code used (nullable)
  status TEXT DEFAULT 'pending',    -- pending | paid | expired
  tx_hash TEXT UNIQUE,              -- filled when paid
  created_at TEXT, expires_at TEXT
);

CREATE TABLE referrals (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  invoice_id TEXT NOT NULL,
  plan TEXT, amount REAL,
  commission REAL NOT NULL,         -- flat 40 (USD)
  created_at TEXT
);
```

## API endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/register` | POST | create user (Turnstile-verified), send verification e-mail |
| `/api/verify?token=` | GET | mark e-mail verified |
| `/api/login` | POST | session cookie (HTTP-only); rejects unverified/blocked |
| `/api/signals` | GET | list signals (auth required) |
| `/api/signals` | POST/PATCH/DELETE | admin only — create / close / remove |
| `/api/copied` | GET/POST/DELETE | user's copied trades |
| `/api/invoices` | POST | create payment invoice (address + exact amount) |
| `/api/invoices/:id` | GET | status polling from the checkout page |
| `/api/invoices/:id/txhash` | POST | user-submitted tx hash → immediate verification |
| `/api/affiliate/*` | GET | partner's codes + referrals |
| `/api/admin/*` | GET/POST | users, partners, codes, stats (admin only) |

Client-side statistics (`Stats.compute`) stay unchanged — they just consume
`/api/copied` + `/api/signals` instead of localStorage.

---

## Bot protection — Cloudflare Turnstile (free)

1. Cloudflare dashboard → Turnstile → Add site → get **sitekey** + **secret**.
2. Front end (signup / login / contact forms):
   ```html
   <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
   <div class="cf-turnstile" data-sitekey="YOUR_SITEKEY"></div>
   ```
   The widget adds a `cf-turnstile-response` field to the form automatically.
3. Back end (inside `/api/register` etc.):
   ```js
   const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
     method: "POST",
     body: new URLSearchParams({
       secret: env.TURNSTILE_SECRET,
       response: token,
       remoteip: request.headers.get("CF-Connecting-IP")
     })
   });
   if (!(await res.json()).success) return new Response("Bot check failed", { status: 403 });
   ```
Additionally enable **Cloudflare Bot Fight Mode + rate limiting** on `/api/*` in the dashboard (also free).

---

## Self-built USDC/USDT gateway (no processor, no commission)

Design goals: payments go directly to the owner's wallet, backend never holds
private keys (receive-only — nothing to steal), fully automatic confirmation.

**Recommended chains to start:** Polygon or Base (fees < $0.01, easy `eth_getLogs`
API). Optionally TRC-20 USDT on Tron later (very popular; use TronGrid API).

### Invoice flow

1. Client picks a plan (+ optional referral code) → `POST /api/invoices`.
2. The function computes the **exact unique amount**: base price (after code
   discount) + a unique 6-decimal suffix, e.g. `$99` → `99.004213`
   (USDT/USDC have 6 decimals; ensure no two *pending* invoices share an amount).
3. Checkout page shows: your wallet address + QR + exact amount + 60-minute
   countdown, and polls `GET /api/invoices/:id` every ~10 s.
4. Client sends USDT/USDC from any wallet/exchange.

### Detection — two complementary paths

**A. Cron watcher (fully automatic).** A scheduled Worker runs every minute:
query `eth_getLogs` for ERC-20 `Transfer` events **to your address** on the
official token contracts (or use a free Polygonscan/Basescan API key). Match
`amount → pending invoice` → mark `paid`, set the user's `paid_until`,
insert the `referrals` row (flat $40) if a code was used, send confirmation e-mail.

**B. "I've paid" button (instant + support-friendly).** The client pastes the
tx hash → `POST /api/invoices/:id/txhash` → the function fetches the receipt
from the RPC and checks: correct token **contract address**, `to` == your wallet,
`amount >= invoice amount`, enough confirmations, hash not used before → paid.

### Security checklist (important!)

- Compare amounts in **integer base units** (6 decimals), never floats.
- Accept only the **official token contracts** (scammers send fake "USDT").
- Require N confirmations (Polygon ~30 blocks ≈ 1 min) to survive reorgs.
- `tx_hash` has a UNIQUE constraint — one transaction can pay one invoice.
- Expire invoices after 60 min; late/wrong-amount payments → flag for manual review.
- The backend stores only the **public** receiving address. Keep funds on a
  hardware wallet; the site can't lose what it never holds.

### Affiliate + e-mail automation

The same "mark paid" function records the referral and can e-mail the partner —
so the affiliate dashboard updates the moment a payment confirms, with zero
manual work.

---

## Rollout order

1. Push repo to GitHub, connect Cloudflare Pages → the current demo is live.
2. Add D1 + `/api/register|login|verify` + Turnstile (auth with e-mail verification).
3. Move signals + copied trades to D1 endpoints.
4. Build invoices + checkout page + cron watcher (payments).
5. Wire referrals into the payment confirmation; admin/affiliate pages read from D1.
6. Cron for subscription expiry reminders.

> Note: accepting recurring payments personally (without a registered business)
> has tax/legal implications that depend on your country — worth a short
> consultation with an accountant before going live.
