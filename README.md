# Makhzan web app

**The number on the screen is the number on the shelf, also on the phone in the cold room where the Wi-Fi ends.**
Makhzan (مخزن, "storehouse") is a multi-warehouse inventory system for a food distributor in Dubai: lots and expiry,
purchasing and receiving, picking and shipping, transfers, cycle counts, FIFO valuation and demand forecasts, in English
and Arabic, at the desk and on the warehouse floor.

This repository is the web app: SvelteKit 2, Svelte 5, TypeScript, Tailwind 4.
API (Go, PostgreSQL): **[inventory-management-system-be](https://github.com/vaseem148/inventory-management-system-be)**

![The dashboard of the demo company](docs/screenshots/dashboard.png)

> The company "Najma Provisions Trading LLC", its warehouses, suppliers, customers and people are made up. Its eighteen
> months of history are simulated by the API and marked as such.

[See it in two minutes](#see-it-in-two-minutes) · [What it promises](#what-it-promises) ·
[Architecture](#architecture) · [Quick start](#quick-start) · [Tests](#tests) · [Deploy](#deploy) · [Limits](#limits)

## See it in two minutes

1. On the sign-in page, choose **Manager**. One click, no password.
2. **Items**, then _Fresh Laban 2 L_: stock by bin, lot and expiry, every move of the ledger, and the forecast of the
   next weeks with its band, the rise in Ramadan and the model that won.
3. **Replenishment** says what to buy from whom, what a store should get from another warehouse instead, and why; one
   click drafts the purchase orders and the transfers.
4. **Warehouse map**: every bin, how full it is, what is in it.
5. Sign in as **Warehouse staff** and open **Phone mode**: the screens of the floor, shown inside a phone on a big
   screen. Turn the network off in the developer tools and pick something: the pick waits on the phone, the other
   screens still open, and everything goes by itself when the network is back.
6. **العربية** at the top: the same app, translated and mirrored.

|                                                                                  |                                                                         |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![An item with its forecast](docs/screenshots/item-forecast.png)                 | ![The bin map of a warehouse](docs/screenshots/bin-map.png)             |
| ![Replenishment: what to buy and why](docs/screenshots/replenishment.png)        | ![The ABC and XYZ report](docs/screenshots/report-abc-xyz.png)          |
| ![The dashboard in Arabic, right to left](docs/screenshots/arabic-dashboard.png) | ![The dashboard in the dark theme](docs/screenshots/dashboard-dark.png) |

![Three phone screens: start, pick, count](docs/screenshots/phone.png)

_The floor at 390 px: choose the warehouse, pick in walking order, count a bin._

## What it promises

| Promise                                   | How                                                                                                                                                                                                                                                                                                                                                                                                                                     | Where                                                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **English first, Arabic in full**         | `/` is English whatever the browser or a cookie asks for; Arabic lives under `/ar`, and the only Arabic on an English page is the switch, العربية. The first HTML already carries `lang` and `dir`. Arabic is mirrored with logical CSS and has all 949 texts translated                                                                                                                                                                | [`hooks.server.ts`](src/hooks.server.ts), [`messages/`](messages), [`i18n.ts`](src/lib/i18n.ts)                                  |
| **A retry books nothing twice**           | Every change carries an `Idempotency-Key`, made once per action and kept for its retries. When an answer gets lost, the same change made again goes out with the same key, so it gets the first result instead of a second booking                                                                                                                                                                                                      | [`lost.ts`](src/lib/lost.ts), [`act.ts`](src/lib/act.ts), [`outbox.ts`](src/lib/outbox.ts)                                       |
| **The floor works without a network**     | Receipts, picks and counts from the phone go to an outbox in IndexedDB first, with their key, and only then to the API. A lost connection keeps them and sends them later with backoff; a refusal stays visible with the API's reason until someone retries or drops it. What one person left waiting is never sent under the name of the next. A list that was opened before opens again without a connection and says from when it is | [`outbox.ts`](src/lib/outbox.ts), [`sync.svelte.ts`](src/lib/sync.svelte.ts), [`kept.ts`](src/lib/kept.ts), [`m/`](src/routes/m) |
| **No script can read the session**        | The access token lives in memory only. The refresh token is an httpOnly cookie of this site, because the browser talks to the API only through the `/api` proxy. Refreshes are single-flight, and the data of a page waits for the one refresh of a page load instead of meeting a 401                                                                                                                                                  | [`session.svelte.ts`](src/lib/session.svelte.ts), [`api/[...path]`](src/routes/api/[...path]/+server.ts)                         |
| **Live, without a long-running function** | Vercel functions do not hold streams, so the page asks the proxy for a ticket that lives a minute and opens an `EventSource` straight to the API. It reconnects with backoff and asks for what it missed after the last event id                                                                                                                                                                                                        | [`live.svelte.ts`](src/lib/live.svelte.ts)                                                                                       |
| **Scans what the warehouse has**          | The browser's `BarcodeDetector` where there is one, otherwise zxing-wasm, served by this site and loaded only when the camera opens. Hardware scanners that type are told apart from people by their speed, and what they add to a code is cleaned off before the lookup                                                                                                                                                                | [`scan/`](src/lib/scan), [`gtin.ts`](src/lib/gtin.ts)                                                                            |
| **Money and time as in Dubai**            | Amounts arrive in fils and become dirhams only on the screen; times are shown in Asia/Dubai, and calendar dates (expiry, expected on) are never moved by a time zone                                                                                                                                                                                                                                                                    | [`format.ts`](src/lib/format.ts)                                                                                                 |
| **A strict Content-Security-Policy**      | `kit.csp` for scripts. `connect-src` is this site and the API origin, written in when the app is built; `wasm-unsafe-eval` only for zxing's WebAssembly                                                                                                                                                                                                                                                                                 | [`svelte.config.js`](svelte.config.js)                                                                                           |
| **Patient while the API wakes up**        | A free Render service sleeps. While it starts, the API answers 503 `warming_up`; the app shows that it is waiting and tries again, instead of an error                                                                                                                                                                                                                                                                                  | [`api/client.ts`](src/lib/api/client.ts)                                                                                         |

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>desk and phone"] -->|"/api, same origin<br/>JSON + Idempotency-Key"| P["SvelteKit on Vercel<br/>pages + /api proxy"]
  P -->|"API_URL"| A["Go API on Render"]
  A --> N[("PostgreSQL on Neon")]
  B -. "EventSource with a 60 s ticket,<br/>straight to the API" .-> A
  B --- O[("Outbox<br/>IndexedDB")]
```

The pages render in the browser (`ssr = false`); the server only proxies `/api`, sets the language and the security
headers. Types of every request and answer come from the API's OpenAPI document (`pnpm gen:api`).

| Concern  | Choice                                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Pages    | SvelteKit 2, Svelte 5 runes, TypeScript                                                                                 |
| Look     | Tailwind 4, components built on bits-ui (the shadcn-svelte way), Readex Pro for Latin and Arabic, sand and night themes |
| Data     | openapi-fetch with types from openapi-typescript; layerchart and d3 for charts                                          |
| Language | Paraglide JS 2, strategy `url, baseLocale`: English unless the path starts with `/ar`                                   |
| Offline  | idb for the outbox, a sync loop with exponential backoff and jitter                                                     |
| Scanning | BarcodeDetector, zxing-wasm, a keyboard-wedge detector                                                                  |

```
src/
  routes/(app)/  the desk: dashboard, items, map, receiving, purchase orders, replenishment, orders,
                 transfers, counts, reports, live, settings
  routes/m/      the floor, for phones: pick, count, receive, look up
  routes/api/    the proxy to the API
  lib/           session, API client, outbox and sync, live stream, scanning, formats, labels
messages/        en.json and ar.json
scripts/         gen-api.mjs, the browser checks (drive.mjs, drive-trouble.mjs), screenshots.mjs
```

## Quick start

Needs Node 24 and pnpm 11, and the [API](https://github.com/vaseem148/inventory-management-system-be) on port 4015
(`go run ./cmd/api` there; it brings its own database and the demo company).

```bash
pnpm install
pnpm dev            # http://localhost:3015
```

Sign in with one click as admin, manager, warehouse staff or viewer, or with `omar@makhzan.demo` (manager) and the
password `makhzan-demo`. Nothing has to be set for local work; [`.env.example`](.env.example) explains both settings.

| Variable         | Where                       | What                                                                                                                  |
| ---------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `API_URL`        | server                      | Where the proxy sends `/api`. Default `http://localhost:4015`                                                         |
| `PUBLIC_API_URL` | browser, build and run time | The API origin for the live stream, also written into the CSP at build time. Empty: the stream goes through the proxy |

```bash
pnpm test                      # unit tests (vitest)
pnpm lint && pnpm format:check
pnpm check                     # svelte-check, no errors and no warnings allowed
pnpm gen:api                   # types from the API's openapi.json
export PUBLIC_API_URL=http://localhost:4015   # for the build (CSP) and the preview (live stream)
pnpm build && pnpm preview     # as in production, port 3015
pnpm drive                     # the browser checks, against the preview and the API
pnpm screenshots               # the pictures of this page
```

`pnpm drive` and `pnpm screenshots` use the Chrome that is installed. Set `CHROME_PATH` if it is somewhere else.

## Tests

80 unit tests (14 files, about 6 seconds) and 52 browser checks (about 5 minutes), all green in the last run.

- **Units** (vitest): the outbox (order, backoff, a refusal kept with its reason, waking up when the network returns),
  the proxy's header rules, money, numbers and Dubai dates in both languages, GS1 check digits and scanner input, the
  keyboard-wedge detector, backoff, the key that a repeated change keeps after a lost answer, the answers that a phone
  keeps for later, the live stream, labels, and both message files: the same keys, the same placeholders, every plural
  form that the language needs, Arabic in every Arabic text and none in the English ones.
- **The working day** ([`drive.mjs`](scripts/drive.mjs)), headless Chrome against the built app and the real API, on a
  fresh or a used database (it makes what it needs through the API first):
  - English at `/` even with `Accept-Language: ar-AE` and an Arabic cookie; `/ar` in Arabic, right to left, with no
    English text of the interface left;
  - one-click sign-in, item search and an item with its forecast, a purchase order drafted, sent and received, a
    customer order released, picked, packed and shipped, and one that is cancelled after picking and puts its goods
    back;
  - a transfer shipped, received and put into the bin that was chosen; units with serial numbers named for a transfer
    and again when a count misses one; a cycle count above the system that the counter can not approve and a second
    person approves; a count that is called off; the bin map, a purchase order and a transfer from replenishment, four
    reports;
  - a change made through the API appears on the live page, through an `EventSource` that goes straight to the API;
  - on a 390 px phone a pick made offline waits on the phone, does not reach the API, and is booked once after the
    network returns;
  - on every page: one `h1`, nothing that runs off the screen (at 390, 768, 1024 and 1280 px too), a name for every
    control, and on phones targets of 44 px and text of at least 13 px; on 22 pages in both themes every text has the
    contrast of WCAG AA; no console errors; and at the end the API's ledger check finds no difference.
- **The bad day** ([`drive-trouble.mjs`](scripts/drive-trouble.mjs)), the same way:
  - the answer to "save" gets lost and the order is saved again: one order; a double click on "receive": one receipt;
    two taps on a phone: one pick;
  - a refused pick comes back with its reason; without a connection every phone screen still opens, and what was picked
    stays picked; what one person left waiting is not sent when the next one signs in; counted numbers that are typed
    but not saved stop a count from being sent in;
  - the dashboard, the lists and the valuation show the numbers that the API gives for the same documents; an item
    never stands under the address of the next one while that loads, and of two answers the one asked for last stays;
  - signing out ends every tab; an API that is away for a while, or two quick reloads, sign nobody out; the sign-in page
    says that the API is away and goes on when it is back; a page that was left does not keep its live stream open;
  - a printed purchase order is the document alone, dark on white, also from the dark theme, with whole charts and every
    column in both languages; the keyboard gets past the menu; viewer and staff get none of the buttons that the API would refuse.

## Deploy

`vercel.json` holds what Vercel needs (pnpm 11, security headers, long caching of the immutable files).

1. Deploy the API first (its README says how) and give it this site's address as `WEB_ORIGINS`, for the live stream.
2. In Vercel set `API_URL` and `PUBLIC_API_URL` to the address of the API, for example
   `https://makhzan-api.onrender.com`. `PUBLIC_API_URL` is read when the app is built, so build again after changing
   it.

On Windows outside Vercel the build stops before the Vercel adapter, which needs symlinks; `pnpm preview` does not need
it.

## Limits

- **Never deployed yet.** Everything here was measured and photographed on one Windows laptop.
- Tested in Chrome only, from 390 to 1440 px. Safari and Firefox have not seen it, and scanning has not met a real camera,
  a real scanner or a real label: the wedge detector and the cleaning of codes are covered by unit tests only.
- The outbox covers the phone screens (receive, pick, count). The desk screens need the network.
- There is no service worker. The phone screens work without a connection as long as the app stays open; loading it
  again needs one. What waits in the outbox is not lost by that.
- Some sentences come from the API in English only. Arabic pages say less instead: the kind of an event in the activity
  list, the title of an error without its details. Names of warehouses, suppliers and customers on documents are taken
  from the catalogue in the page's language.
- Which warehouse fills a store is part of the API's data. The item page and the replenishment plan show it, but no
  screen changes it.
- The pages render in the browser only; there is no server rendering for search engines, which a stock system behind
  a sign-in does not need.
- The outbox lives in the browser of that phone. If the browser clears its storage before the network returns, what
  waited there is gone.

## License

[MIT](LICENSE). Readex Pro is under the SIL Open Font License.
