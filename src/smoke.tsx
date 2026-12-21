import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { readFileSync } from 'node:fs';
import { clearClientCache, getHyperliquidClient, getPublicClient, publicClientCacheSize } from './clients.js';
import { fetchBook, fetchDashboard, fetchPerps, fetchWallet } from './data.js';
import { compareTickers } from './exchanges.js';
import { ALL_EXCHANGES } from './types.js';
import { parseArgs } from './args.js';
import {
  ValidationError,
  validateCoin,
  validateEvmAddress,
  validateExchangeIds,
  validateIntervalMs,
  validateSymbol,
  validateSymbols,
  validateTimeoutMs,
  validateView,
} from './validation.js';
import { MidsStream } from './ws.js';

const HLP_VAULT = '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303';
const here = dirname(fileURLToPath(import.meta.url));
const cliPath = join(here, 'cli.js');
let failures = 0;
let passes = 0;

function check(label: string, ok: boolean, detail = ''): void {
  if (ok) passes += 1; else failures += 1;
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? '  ' + detail : ''));
}

function throwsValidation(fn: () => unknown): boolean {
  try { fn(); return false; } catch (err) { return err instanceof ValidationError; }
}

function runCli(args: string[]) {
  return spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', timeout: 90_000 });
}

// 1. Client cache: cold then warm, 10/10 reuse
clearClientCache();
check('Client cache starts empty', publicClientCacheSize() === 0);
const cold = await compareTickers('BTC');
const coldClients = ALL_EXCHANGES.map((id) => getPublicClient(id));
check('BTC prices from 10/10 exchanges (cold)', cold.tickers.length === 10 && cold.errors.length === 0,
  cold.tickers.length + '/10 ok, errors ' + JSON.stringify(cold.errors));
for (const t of cold.tickers) console.log('     ' + t.exchange.padEnd(12) + t.midPrice.toFixed(2).padStart(12) + '  ' + t.spreadBps.toFixed(3).padStart(8) + ' bps  ' + t.latencyMs + ' ms');
check('Cold cache holds 10 Siebly SDK clients', publicClientCacheSize() === 10, 'size ' + publicClientCacheSize());
const warm = await compareTickers('ETH');
const reused = ALL_EXCHANGES.filter((id, i) => getPublicClient(id) === coldClients[i]).length;
check('ETH prices from 10/10 exchanges (warm)', warm.tickers.length === 10 && warm.errors.length === 0, warm.tickers.length + '/10 ok');
check('Warm poll reuses 10/10 cached clients', reused === 10 && publicClientCacheSize() === 10, reused + '/10 reused');
check('getHyperliquidClient shares the cache', getHyperliquidClient() === getPublicClient('hyperliquid'));

// 2. Full dashboard fetch with health and latency
const dash = await fetchDashboard({ symbols: ['BTC', 'ETH', 'SOL', 'btc'], hlCoin: 'BTC', wallet: null });
check('Dashboard dedupes symbols', dash.prices.length === 3, dash.prices.map((p) => p.symbol).join(','));
const healthy = dash.health.filter((h) => h.ok).length;
check('Health and latency 10/10 ok', healthy === 10 && dash.health.every((h) => h.latencyMs !== null),
  healthy + '/10 ok in ' + dash.durationMs + ' ms');
check('Dashboard still uses 10 cached clients', publicClientCacheSize() === 10);

// 3. Hyperliquid perps, book, wallet, WebSocket
const [perps, book, wallet] = await Promise.all([fetchPerps(['BTC', 'ETH']), fetchBook('BTC'), fetchWallet(HLP_VAULT)]);
const btcPerp = perps.find((p) => p.coin === 'BTC');
check('Hyperliquid funding and OI', !!btcPerp && btcPerp.openInterestUsd > 0,
  btcPerp ? 'mark ' + btcPerp.markPrice + ' APR ' + btcPerp.fundingAprPercent + '% OI $' + btcPerp.openInterestUsd : '');
check('Hyperliquid L2 book', book.bids.length > 0 && book.asks.length > 0, 'spread ' + book.spreadBps + ' bps');
check('HLP vault clearinghouse state', wallet.accountValue > 0, 'account value $' + wallet.accountValue.toFixed(0) + ', ' + wallet.positions.length + ' positions');

const stream = new MidsStream(['BTC', 'ETH']);
await stream.start();
const mids = await stream.nextTick().catch(() => ({} as Record<string, number>));
stream.stop();
check('Hyperliquid allMids WebSocket tick', (mids.BTC ?? 0) > 0, 'BTC ' + mids.BTC + ' ticks ' + stream.ticks);
const ticksAtStop = stream.ticks;
await new Promise((r) => setTimeout(r, 1500));
check('WebSocket teardown is clean (no ticks after stop)', stream.ticks === ticksAtStop);

// 4. Validation
check('Bad symbol rejected', throwsValidation(() => validateSymbol('BTC$')));
check('Empty symbol list rejected', throwsValidation(() => validateSymbols(' , ')));
check('Symbols deduplicated', validateSymbols('btc,ETH,BTC,eth').join(',') === 'BTC,ETH');
check('Unknown exchange rejected', throwsValidation(() => validateExchangeIds('binance,ftx')));
check('Exchanges deduplicated', validateExchangeIds(['Binance', 'okx', 'binance']).join(',') === 'binance,okx');
check('Bad interval rejected', throwsValidation(() => validateIntervalMs(500)) && throwsValidation(() => validateIntervalMs(Number.NaN)));
check('Bad timeout rejected', throwsValidation(() => validateTimeoutMs(10)) && throwsValidation(() => validateTimeoutMs(1e9)));
check('Bad EVM address rejected', throwsValidation(() => validateEvmAddress('0x1234')));
check('Valid EVM address accepted', validateEvmAddress(HLP_VAULT) === HLP_VAULT);
check('Bad coin and view rejected', throwsValidation(() => validateCoin('B T C')) && throwsValidation(() => validateView('charts')));
check('parseArgs rejects unknown flag', throwsValidation(() => parseArgs(['--nope'])));
check('Dashboard rejects bad input', await fetchDashboard({ symbols: ['??'], hlCoin: 'BTC', wallet: null }).then(() => false, (e: unknown) => e instanceof ValidationError));

// 5. CLI flags
const version = (JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8')) as { version: string }).version;
const help = runCli(['--help']);
check('CLI --help exits 0', help.status === 0 && help.stdout.includes('Usage: crypto-ink-tui'));
const ver = runCli(['-v']);
check('CLI --version prints ' + version, ver.status === 0 && ver.stdout.trim() === version, ver.stdout.trim());
const bad = runCli(['--bogus']);
check('CLI invalid flag exits 2', bad.status === 2, 'status ' + bad.status);
const badVal = runCli(['--refresh', 'abc']);
check('CLI invalid value exits 2', badVal.status === 2 && runCli(['--exchanges', 'nowhere']).status === 2, 'status ' + badVal.status);
const imported = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('" + join(here, 'cli.js').replace(/\\/g, '/') + "'); console.log('imported')"], { encoding: 'utf8', timeout: 30_000 });
check('Importing cli.js does not auto run', imported.status === 0 && imported.stdout.trim() === 'imported', imported.stdout.trim());

// 6. --once non TTY render of all three views
const cli = runCli(['--once', '--symbols', 'BTC,ETH,SOL', '--hl-coin', 'ETH', '--wallet', HLP_VAULT]);
check('crypto-ink-tui --once exits 0', cli.status === 0, 'status ' + cli.status + (cli.stderr ? ' stderr ' + cli.stderr.slice(0, 300) : ''));
const text = stripVTControlCharacters(cli.stdout);
const expected = ['Cross-Exchange Prices & Spreads', 'Hyperliquid Perpetuals', 'L2 order book ETH', 'Exchange Health & Latency (10/10 ok)',
  'Binance', 'Bybit', 'OKX', 'Bitget', 'KuCoin', 'Gate.io', 'Coinbase', 'Kraken', 'HTX', 'Hyperliquid', 'Wallet ' + HLP_VAULT, 'allMids WebSocket ticks'];
const missing = expected.filter((s) => !text.includes(s));
check('Ink render contains all 3 views and every exchange', missing.length === 0,
  text.split('\n').length + ' lines, missing ' + JSON.stringify(missing));

// 7. --json machine-readable output
const jsonCli = runCli(['--json', '--symbols', 'BTC,ETH', '--hl-coin', 'BTC', '--exchanges', 'hyperliquid,binance,okx']);
let parsedJson = null;
try { parsedJson = JSON.parse(jsonCli.stdout); } catch { parsedJson = null; }
check('crypto-ink-tui --json exits 0 with structured analytics',
  jsonCli.status === 0 && parsedJson !== null
    && Array.isArray(parsedJson.spreadSummaries) && parsedJson.spreadSummaries.length === 2
    && parsedJson.bookImbalance && typeof parsedJson.bookImbalance.imbalanceRatio === 'number'
    && parsedJson.healthSummary && parsedJson.healthSummary.okCount === 3,
  parsedJson ? 'spreadSummaries ' + parsedJson.spreadSummaries.length + ', health ' + parsedJson.healthSummary.okCount + '/3, bias ' + parsedJson.bookImbalance.bias : 'status ' + jsonCli.status);

console.log(failures === 0 ? 'SMOKE OK (' + passes + '/' + passes + ' checks passed)' : 'SMOKE FAILED (' + failures + ' failed, ' + passes + ' passed)');