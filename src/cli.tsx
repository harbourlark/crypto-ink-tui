#!/usr/bin/env node
import { render } from 'ink';
import { App } from './app.js';
import { parseArgs } from './args.js';
import { collectOnce, renderOnce } from './once.js';

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(2);
}

if (opts.once || !process.stdin.isTTY) {
  const result = await collectOnce(opts);
  await renderOnce(result, opts.hlCoin);
  process.exitCode = result.data.errors.length > 0 ? 1 : 0;
} else {
  const options = { symbols: opts.symbols, hlCoin: opts.hlCoin, wallet: opts.wallet };
  const app = render(<App options={options} refreshMs={opts.refreshMs} />);
  await app.waitUntilExit();
  process.exit(0);
}
