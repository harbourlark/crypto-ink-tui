import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { fetchBook, fetchPerps, fetchWallet } from './data.js';
import { compareTickers } from './exchanges.js';
import { MidsStream } from './ws.js';

const HLP_VAULT = '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303';
let failures = 0;

function check(label: string, ok: boolean, detail = ''): void {
  if (!ok) failures += 1;
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? '  ' + detail : ''));
}

const btc = await compareTickers('BTC');
check('BTC prices from 10/10 exchanges', btc.tickers.length === 10 && btc.errors.length === 0,
  btc.tickers.length + '/10 ok, errors ' + JSON.stringify(btc.errors));
for (const t of btc.tickers) console.log('     ' + t.exchange.padEnd(12) + t.midPrice.toFixed(2).padStart(12) + '  ' + t.latencyMs + ' ms');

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

const cli = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'cli.js'), '--once', '--symbols', 'BTC,ETH,SOL', '--hl-coin', 'ETH', '--wallet', HLP_VAULT], { encoding: 'utf8', timeout: 60_000 });
check('crypto-ink-tui --once exits 0', cli.status === 0, 'status ' + cli.status + (cli.stderr ? ' stderr ' + cli.stderr.slice(0, 300) : ''));
const text = stripVTControlCharacters(cli.stdout);
const expected = ['Cross-Exchange Prices & Spreads', 'Hyperliquid Perpetuals', 'L2 order book ETH', 'Exchange Health & Latency (10/10 ok)',
  'Binance', 'Bybit', 'OKX', 'Bitget', 'KuCoin', 'Gate.io', 'Coinbase', 'Kraken', 'HTX', 'Hyperliquid', 'Wallet ' + HLP_VAULT, 'allMids WebSocket ticks'];
const missing = expected.filter((s) => !text.includes(s));
check('Ink render contains every section and exchange', missing.length === 0,
  text.split('\n').length + ' lines, missing ' + JSON.stringify(missing));

console.log(failures === 0 ? 'SMOKE OK' : 'SMOKE FAILED (' + failures + ')');
process.exitCode = failures === 0 ? 0 : 1;
