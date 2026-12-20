export interface CliOptions {
  symbols: string[];
  hlCoin: string;
  wallet: string | null;
  once: boolean;
  refreshMs: number;
}

export function parseArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = { symbols: ['BTC', 'ETH', 'SOL'], hlCoin: 'BTC', wallet: null, once: false, refreshMs: 15_000 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error('Missing value for ' + arg);
      return v;
    };
    if (arg === '--symbols') opts.symbols = next().split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    else if (arg === '--hl-coin') opts.hlCoin = next().trim().toUpperCase();
    else if (arg === '--wallet') {
      const w = next().trim();
      if (!/^0x[a-fA-F0-9]{40}$/.test(w)) throw new Error('--wallet must be a 0x address');
      opts.wallet = w;
    } else if (arg === '--once') opts.once = true;
    else if (arg === '--refresh') opts.refreshMs = Math.max(3000, Number(next()) * 1000);
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: crypto-ink-tui [--symbols BTC,ETH,SOL] [--hl-coin BTC] [--wallet 0x...] [--refresh 15] [--once]');
      process.exit(0);
    } else throw new Error('Unknown argument ' + arg);
  }
  if (opts.symbols.length === 0) throw new Error('--symbols needs at least one symbol');
  return opts;
}
