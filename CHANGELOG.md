# Changelog

## 0.2.0

- Added `src/analytics.ts` (and subpath export `crypto-ink-tui/analytics`) with pure typed helpers: `summariseCrossExchangeSpread`, `computeBookImbalance`, `rankFundingExtremes`, `summariseHealth`, and `buildJsonSnapshot`.
- Added `--json` CLI mode for piping one-shot cross-exchange prices, Hyperliquid funding/book analytics, and exchange latency snapshots into scripts or `jq`.
- Enriched the Ink views: `PricesView` highlights cheapest/richest venues, `HyperliquidView` displays tracked OI, 24h volume, average funding APR, and L2 order book notional imbalance, and `HealthView` reports fastest, slowest, and median latency.
- Added a zero-network `node:test` unit test suite (`test/tui.test.mjs`) wired into `npm test`, `prepublishOnly`, and GitHub Actions CI across Node 20 and 22.

## 0.1.1

- Added `src/clients.ts`: a lazy per-exchange cache of public Siebly REST clients (`getPublicClient`, `getHyperliquidClient`, `clearClientCache`, `publicClientCacheSize`). Polls reuse SDK clients instead of creating new ones every cycle.
- Added `src/validation.ts` with `ValidationError` and strict validators for symbols, coins, exchange IDs, intervals, timeouts, EVM addresses and views. Duplicate symbols and exchanges are removed.
- New flags: `--exchanges`, `--timeout`, `--view` and `--version`. Invalid flags or values exit with code 2, and a `realpathSync` entrypoint guard stops imports from running the CLI.
- Added a programmatic API in `src/index.ts`.
- `package.json`: `author`, `exports` (including `./package.json`), `prepublishOnly`, a tarball without the smoke suite, and broader keywords.
- Expanded the live smoke suite to cover client cache reuse, all 10 SDKs, health and latency, Hyperliquid data and WebSocket teardown, validation errors, CLI behaviour and the `--once` render.
- Expanded the README and added `SECURITY.md`, `CONTRIBUTING.md` and this changelog.

## 0.1.0

- Initial release: Ink terminal dashboard for Hyperliquid and live market data across 10 exchanges.
