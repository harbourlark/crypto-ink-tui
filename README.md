# crypto-ink-tui

[![CI](https://github.com/harbourlark/crypto-ink-tui/actions/workflows/ci.yml/badge.svg)](https://github.com/harbourlark/crypto-ink-tui/actions/workflows/ci.yml)

An interactive terminal dashboard built with [Ink](https://github.com/vadimdemedes/ink) and React for Hyperliquid perpetuals and cross-exchange crypto prices, spreads and latency across 10 exchanges.

No API keys or private keys are needed. Everything shown is public market data, plus optional read-only lookup of any Hyperliquid address.

## Quick start

```bash
git clone https://github.com/harbourlark/crypto-ink-tui.git
cd crypto-ink-tui
npm ci && npm run build
npm start
```

## Views and keys

| Key | View |
| --- | --- |
| `1` | Cross-exchange prices and spreads: best bid, ask, mid and book spread per exchange, plus the max minus min spread across all 10 in bps |
| `2` | Hyperliquid perpetuals: live mids from the `allMids` WebSocket, mark price, hourly funding and APR, open interest, 24h volume, L2 order book and optional wallet positions |
| `3` | Exchange health and latency for each SDK |
| `r` | Refresh now (it also refreshes every 15 seconds) |
| `q` | Quit |

## Options

```bash
node dist/cli.js --symbols BTC,ETH,SOL --hl-coin ETH
node dist/cli.js --wallet 0xdfc24b077bc1425ad1dea75bcb6f8158e10df303   # read-only clearinghouse state (HLP vault here)
node dist/cli.js --once > snapshot.txt                                # render every view once and exit
```

| Flag | Default | Description |
| --- | --- | --- |
| `--symbols` | `BTC,ETH,SOL` | Base assets to compare across exchanges |
| `--hl-coin` | `BTC` | Hyperliquid coin for the L2 order book |
| `--wallet` | none | Hyperliquid address for a read-only position lookup |
| `--refresh` | `15` | Refresh interval in seconds |
| `--once` | off | Prints one Ink-rendered snapshot of every view and exits. Used automatically when stdin is not a TTY, so it works in CI, pipes and terminals without raw mode. Exits 1 if any exchange failed |

## Smoke test

```bash
npm run smoke
```

Runs against mainnet with no keys: BTC from all 10 exchanges (fails unless 10/10 succeed), Hyperliquid funding, open interest and L2 book, the HLP vault clearinghouse state, one live `allMids` WebSocket tick, and finally the `--once` render, checking that every section and exchange is present in the terminal output. It exits 0 with no open sockets or timers.

## Exchanges and SDKs

All exchange calls go through typed SDKs from [Siebly](https://siebly.io), so the repo has no hand-written endpoints, base URLs or raw HTTP calls. Docs live at [docs.siebly.com](https://docs.siebly.com/), with a Hyperliquid guide at [docs.siebly.com/hyperliquid](https://docs.siebly.com/hyperliquid/). More at [siebly.com](https://siebly.com).

| Exchange | npm package | Repository |
| --- | --- | --- |
| Hyperliquid | [`@siebly/hyperliquid-api`](https://www.npmjs.com/package/@siebly/hyperliquid-api) | [sieblyio/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) |
| Binance | [`binance`](https://www.npmjs.com/package/binance) | [sieblyio/binance](https://github.com/sieblyio/binance) |
| Bybit | [`bybit-api`](https://www.npmjs.com/package/bybit-api) | [sieblyio/bybit-api](https://github.com/sieblyio/bybit-api) |
| OKX | [`okx-api`](https://www.npmjs.com/package/okx-api) | [sieblyio/okx-api](https://github.com/sieblyio/okx-api) |
| Bitget | [`bitget-api`](https://www.npmjs.com/package/bitget-api) | [sieblyio/bitget-api](https://github.com/sieblyio/bitget-api) |
| KuCoin | [`kucoin-api`](https://www.npmjs.com/package/kucoin-api) | [sieblyio/kucoin-api](https://github.com/sieblyio/kucoin-api) |
| Gate.io | [`gateio-api`](https://www.npmjs.com/package/gateio-api) | [sieblyio/gateio-api](https://github.com/sieblyio/gateio-api) |
| Coinbase | [`coinbase-api`](https://www.npmjs.com/package/coinbase-api) | [sieblyio/coinbase-api](https://github.com/sieblyio/coinbase-api) |
| Kraken | [`@siebly/kraken-api`](https://www.npmjs.com/package/@siebly/kraken-api) | [sieblyio/kraken-api](https://github.com/sieblyio/kraken-api) |
| HTX | [`@siebly/htx-api`](https://www.npmjs.com/package/@siebly/htx-api) | [sieblyio/htx-api](https://github.com/sieblyio/htx-api) |

## Project layout

| File | Purpose |
| --- | --- |
| `src/exchanges.ts` | One order book call per exchange through its SDK, normalised to a ticker |
| `src/data.ts` | Hyperliquid perp contexts, L2 book, wallet state and the dashboard snapshot |
| `src/ws.ts` | `allMids` WebSocket stream with clean shutdown |
| `src/views.tsx`, `src/app.tsx` | Ink components and keyboard navigation |
| `src/cli.tsx`, `src/once.tsx` | CLI entry point and the one-shot renderer |
| `src/smoke.tsx` | Live mainnet smoke test |

## Security

- This dashboard only reads public data and never needs API keys, wallet keys or signing.
- If you extend it with private endpoints, give each API key only the minimum permissions it needs (read-only for dashboards) and lock it to a strict IP whitelist.
- On Hyperliquid, use a dedicated API (agent) wallet for any future write integration, never your main wallet key. The `--wallet` lookup needs only a public address.

## Licence

MIT
