import { ALL_EXCHANGES, type ExchangeId } from './types.js';
import type { ViewId } from './app.js';
import {
  ValidationError,
  validateCoin,
  validateEvmAddress,
  validateExchangeIds,
  validateIntervalMs,
  validateSymbols,
  validateTimeoutMs,
  validateView,
} from './validation.js';

export interface CliOptions {
  symbols: string[];
  exchanges: ExchangeId[];
  hlCoin: string;
  wallet: string | null;
  once: boolean;
  json: boolean;
  refreshMs: number;
  timeoutMs: number;
  view: ViewId;
  help: boolean;
  version: boolean;
}

export const HELP_TEXT = `Usage: crypto-ink-tui [options]

Live terminal dashboard for Hyperliquid perps and prices across 10 exchanges via Siebly SDKs. No API keys needed.

Options:
  --symbols <list>     Comma separated base assets (default BTC,ETH,SOL)
  --exchanges <list>   Comma separated exchange ids (default all 10)
  --hl-coin <coin>     Hyperliquid coin for the L2 book (default BTC)
  --wallet <0x...>     Optional public Hyperliquid address to watch
  --refresh <seconds>  Poll interval in seconds, 3 to 3600 (default 15)
  --timeout <ms>       Per request timeout in ms, 500 to 120000 (default 10000)
  --view <name>        Start view: prices, hyperliquid or health (default prices)
  --once               Render every view once and exit (also used when not a TTY)
  --json               Fetch once and print a machine-readable JSON snapshot
  -h, --help           Show this help
  -v, --version        Print the version

Exchanges: ${ALL_EXCHANGES.join(', ')}`;

export function defaultOptions(): CliOptions {
  return {
    symbols: ['BTC', 'ETH', 'SOL'],
    exchanges: [...ALL_EXCHANGES],
    hlCoin: 'BTC',
    wallet: null,
    once: false,
    json: false,
    refreshMs: 15_000,
    timeoutMs: 10_000,
    view: 'prices',
    help: false,
    version: false,
  };
}

/** Parses CLI arguments. Throws ValidationError on any bad flag or value. Never exits the process. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const opts = defaultOptions();
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    const eq = raw.startsWith('--') ? raw.indexOf('=') : -1;
    const arg = eq > 0 ? raw.slice(0, eq) : raw;
    const inline = eq > 0 ? raw.slice(eq + 1) : undefined;
    const next = (): string => {
      if (inline !== undefined) return inline;
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new ValidationError('Missing value for ' + arg);
      return v;
    };
    const num = (v: string): number => {
      if (!/^-?\d+(\.\d+)?$/.test(v.trim())) throw new ValidationError(arg + ' expects a number, got "' + v + '"');
      return Number(v);
    };
    switch (arg) {
      case '--symbols': opts.symbols = validateSymbols(next()); break;
      case '--exchanges': opts.exchanges = validateExchangeIds(next()); break;
      case '--hl-coin': opts.hlCoin = validateCoin(next()); break;
      case '--wallet': opts.wallet = validateEvmAddress(next()); break;
      case '--refresh': opts.refreshMs = validateIntervalMs(Math.round(num(next()) * 1000)); break;
      case '--timeout': opts.timeoutMs = validateTimeoutMs(num(next())); break;
      case '--view': opts.view = validateView(next()); break;
      case '--once': opts.once = true; break;
      case '--json': opts.json = true; break;
      case '--help': case '-h': opts.help = true; break;
      case '--version': case '-v': opts.version = true; break;
      default: throw new ValidationError('Unknown argument ' + raw + '. Run crypto-ink-tui --help');
    }
  }
  return opts;
}
