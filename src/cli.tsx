#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'ink';
import { buildJsonSnapshot } from './analytics.js';
import { App } from './app.js';
import { HELP_TEXT, parseArgs, type CliOptions } from './args.js';
import { collectOnce, renderOnce } from './once.js';

export function readVersion(): string {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
  return pkg.version;
}

/** Runs the CLI and resolves with the exit code. */
export async function main(argv: readonly string[]): Promise<number> {
  let opts: CliOptions;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
  if (opts.help) { console.log(HELP_TEXT); return 0; }
  if (opts.version) { console.log(readVersion()); return 0; }

  if (opts.json) {
    const result = await collectOnce(opts);
    const snapshot = buildJsonSnapshot(result.data, result.mids, result.ticks);
    console.log(JSON.stringify(snapshot, null, 2));
    return result.data.errors.length > 0 ? 1 : 0;
  }

  if (opts.once || !process.stdin.isTTY) {
    const result = await collectOnce(opts);
    await renderOnce(result, opts.hlCoin);
    return result.data.errors.length > 0 ? 1 : 0;
  }
  const options = { symbols: opts.symbols, exchanges: opts.exchanges, hlCoin: opts.hlCoin, wallet: opts.wallet, timeoutMs: opts.timeoutMs };
  const app = render(<App options={options} refreshMs={opts.refreshMs} initialView={opts.view} />);
  await app.waitUntilExit();
  return 0;
}

function isEntrypoint(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntrypoint()) {
  const code = await main(process.argv.slice(2));
  process.exit(code);
}
