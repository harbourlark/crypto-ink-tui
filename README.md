# crypto-ink-tui

[![CI](https://github.com/harbourlark/crypto-ink-tui/actions/workflows/ci.yml/badge.svg)](https://github.com/harbourlark/crypto-ink-tui/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-0.2.0-blue)
![node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Ink](https://img.shields.io/badge/built%20with-Ink-ff69b4)
![exchanges](https://img.shields.io/badge/exchanges-10-orange)
![license](https://img.shields.io/badge/licence-MIT-green)

An interactive terminal dashboard (TUI) built with [Ink](https://github.com/vadimdemedes/ink) and React for Hyperliquid perpetuals and cross-exchange crypto prices, spreads and latency across 10 exchanges.

No API keys or private keys are needed. Everything shown is public market data, plus an optional read-only lookup of any Hyperliquid address. Every exchange call goes through the typed [Siebly](https://siebly.io) TypeScript SDKs, so the code has no hand-written endpoints, base URLs or raw HTTP calls.

## Quick start

```bash
git clone https://github.com/harbourlark/crypto-ink-tui.git
cd crypto-ink-tui
npm ci && npm run build
npm start
```

## Layout

```
+--------------------------------------------------------------+
| crypto-ink-tui   10 exchanges via Siebly SDKs                |
| [1] Prices  [2] Hyperliquid  [3] Health   [r] refresh [q] quit|
+--------------------------------------------------------------+
| active view                                                  |
|   1  Prices:      bid / ask / mid / spread bps per exchange  |
|   2  Hyperliquid: allMids WS, funding, OI, L2 book, wallet   |
|   3  Health:      per SDK status and latency                 |
+--------------------------------------------------------------+

  cli.tsx -> args.ts -> validation.ts
     |
     v
  app.tsx (Ink) ---- poll ----> data.ts ----> exchanges.ts
     |                             |               |
     | allMids                     v               v
     v                       clients.ts: one cached Siebly REST client per exchange
  ws.ts (Hyperliquid WebsocketClient)   hyperliquid, binance, bybit, okx, bitget,
                                        kucoin, gateio, coinbase, kraken, htx
```

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1` | Cross-exchange prices and spreads: best bid, ask, mid and book spread per exchange, plus the max minus min spread in bps |
| `2` | Hyperliquid perpetuals: live mids from the `allMids` WebSocket, mark price, hourly funding and APR, open interest, 24h volume, L2 order book and optional wallet positions |
| `3` | Exchange health and latency for each SDK |
| `r` | Refresh now (it also refreshes on the `--refresh` interval) |
| `q` | Quit |

## CLI flags

| Flag | Default | Description |
| --- | --- | --- |
| `--symbols <list>` | `BTC,ETH,SOL` | Base assets to compare. Upper cased and deduplicated, up to 20 |
| `--exchanges <list>` | all 10 | Subset of `hyperliquid,binance,bybit,okx,bitget,kucoin,gateio,coinbase,kraken,htx`, deduplicated |
| `--hl-coin <coin>` | `BTC` | Hyperliquid coin for the L2 order book |
| `--wallet <0x...>` | none | Hyperliquid address for a read-only position lookup |
| `--refresh <seconds>` | `15` | Poll interval, 3 to 3600 seconds |
| `--timeout <ms>` | `10000` | Per request timeout, 500 to 120000 ms |
| `--view <name>` | `prices` | Start view: `prices`, `hyperliquid` or `health` |
| `--once` | off | Prints one Ink snapshot of every view and exits. Used automatically when stdin is not a TTY, so it works in CI and pipes. Exits 1 if any exchange failed |
| `--json` | off | Fetches once and prints a machine-readable JSON snapshot (including spread, book imbalance, funding, and health analytics) |
| `-h`, `--help` | | Show usage |
| `-v`, `--version` | | Print the version |

Unknown flags and invalid values (bad symbols, unknown exchanges, out of range intervals, malformed addresses) print a clear message and exit with code 2.

```bash
node dist/cli.js --symbols BTC,ETH,SOL --hl-coin ETH --view hyperliquid
node dist/cli.js --exchanges binance,okx,hyperliquid --refresh 5
node dist/cli.js --wallet 0xdfc24b077bc1425ad1dea75bcb6f8158e10df303 --once > snapshot.txt
node dist/cli.js --json --symbols BTC,ETH --exchanges hyperliquid,binance,okx | jq '.spreadSummaries'
```

## Programmatic usage

Importing the package never starts the CLI. The entry point is guarded with `realpathSync`.

```ts
import { compareTickers, fetchDashboard, getPublicClient, MidsStream, validateSymbols } from 'crypto-ink-tui';
import { summariseCrossExchangeSpread, computeBookImbalance, rankFundingExtremes } from 'crypto-ink-tui/analytics';

const btc = await compareTickers('BTC', ['binance', 'okx', 'hyperliquid']);
console.log(btc.tickers.map((t) => t.exchange + ' ' + t.midPrice));

const data = await fetchDashboard({ symbols: validateSymbols('btc,eth'), hlCoin: 'BTC', wallet: null });
console.log(data.health.filter((h) => h.ok).length, 'exchanges healthy');

// Cached Siebly SDK clients, reused across polls
const binance = getPublicClient('binance');

const stream = new MidsStream(['BTC', 'ETH']);
await stream.start();
console.log(await stream.nextTick());
stream.stop();
```

Exports include the shared types, `getPublicClient`, `getHyperliquidClient`, `clearClientCache`, `publicClientCacheSize`, the validators and `ValidationError`, the data fetchers, `MidsStream`, and the Ink components (`App`, `Snapshot`, `PricesView`, `HyperliquidView`, `HealthView`) plus `renderOnce`.

## Exchanges and Siebly SDKs

All 10 exchanges use SDKs from [Siebly](https://siebly.io). Read the docs at [docs.siebly.com](https://docs.siebly.com), the Hyperliquid guide at [docs.siebly.com/hyperliquid](https://docs.siebly.com/hyperliquid/), and see every SDK at [siebly.com](https://siebly.com).

| Exchange | npm package | Repository | Docs |
| --- | --- | --- | --- |
| Hyperliquid | [`@siebly/hyperliquid-api`](https://www.npmjs.com/package/@siebly/hyperliquid-api) | [sieblyio/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) | [docs.siebly.com/hyperliquid/](https://docs.siebly.com/hyperliquid/) |
| Binance | [`binance`](https://www.npmjs.com/package/binance) | [tiagosiebler/binance](https://github.com/tiagosiebler/binance) | [docs.siebly.com/binance/](https://docs.siebly.com/binance/) |
| Bybit | [`bybit-api`](https://www.npmjs.com/package/bybit-api) | [tiagosiebler/bybit-api](https://github.com/tiagosiebler/bybit-api) | [docs.siebly.com/bybit/](https://docs.siebly.com/bybit/) |
| OKX | [`okx-api`](https://www.npmjs.com/package/okx-api) | [tiagosiebler/okx-api](https://github.com/tiagosiebler/okx-api) | [docs.siebly.com/okx/](https://docs.siebly.com/okx/) |
| Bitget | [`bitget-api`](https://www.npmjs.com/package/bitget-api) | [tiagosiebler/bitget-api](https://github.com/tiagosiebler/bitget-api) | [docs.siebly.com/bitget/](https://docs.siebly.com/bitget/) |
| KuCoin | [`kucoin-api`](https://www.npmjs.com/package/kucoin-api) | [tiagosiebler/kucoin-api](https://github.com/tiagosiebler/kucoin-api) | [docs.siebly.com/kucoin/](https://docs.siebly.com/kucoin/) |
| Gate.io | [`gateio-api`](https://www.npmjs.com/package/gateio-api) | [tiagosiebler/gateio-api](https://github.com/tiagosiebler/gateio-api) | [docs.siebly.com/gateio/](https://docs.siebly.com/gateio/) |
| Coinbase | [`coinbase-api`](https://www.npmjs.com/package/coinbase-api) | [tiagosiebler/coinbase-api](https://github.com/tiagosiebler/coinbase-api) | [docs.siebly.com/coinbase/](https://docs.siebly.com/coinbase/) |
| Kraken | [`@siebly/kraken-api`](https://www.npmjs.com/package/@siebly/kraken-api) | [sieblyio/kraken-api](https://github.com/sieblyio/kraken-api) | [docs.siebly.com/kraken/](https://docs.siebly.com/kraken/) |
| HTX | [`@siebly/htx-api`](https://www.npmjs.com/package/@siebly/htx-api) | [sieblyio/htx-api](https://github.com/sieblyio/htx-api) | [docs.siebly.com/htx/](https://docs.siebly.com/htx/) |

Each SDK handles its own base URLs, signing and transport. This repo only creates one public client per exchange (see `src/clients.ts`) and reuses it on every poll.

## Tests and smoke check

```bash
npm test       # zero-network node:test unit suite
npm run smoke  # live mainnet checks across all 10 active Siebly SDKs
```

The live smoke suite
 runs live against mainnet with no keys: cold and warm client cache reuse (10/10), prices from all 10 exchanges, health and latency, Hyperliquid funding, open interest, L2 book and HLP vault state, an `allMids` WebSocket tick with clean teardown, strict validation errors, CLI `--help`, `--version` and exit code 2, and a `--once` render containing all three views.

## Project layout

| File | Purpose |
| --- | --- |
| `src/clients.ts` | Lazy cache of one public Siebly REST client per exchange |
| `src/validation.ts` | `ValidationError` and strict input validators |
| `src/exchanges.ts` | One order book call per exchange through its SDK, normalised to a ticker |
| `src/data.ts` | Hyperliquid perp contexts, L2 book, wallet state and the dashboard snapshot |
| `src/analytics.ts` | Pure spread, L2 book imbalance, funding extremes, health latency, and JSON snapshot helpers |
| `src/ws.ts` | `allMids` WebSocket stream with clean shutdown |
| `src/views.tsx`, `src/app.tsx` | Ink components and keyboard navigation |
| `src/args.ts`, `src/cli.tsx`, `src/once.tsx` | Argument parsing, CLI entry point and the one-shot renderer |
| `src/index.ts` | Programmatic API |
| `src/smoke.tsx` | Live mainnet smoke test |

## Security

- This dashboard only reads public data and never needs API keys, wallet keys or signing.
- If you extend it with authenticated trading, lock every API key to a strict IP whitelist and grant only the minimum permissions it needs. Never enable withdrawals.
- On Hyperliquid, sign with a dedicated API wallet rather than your main wallet key. The `--wallet` lookup needs only a public address.

See [SECURITY.md](SECURITY.md) for more.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## Licence

MIT
