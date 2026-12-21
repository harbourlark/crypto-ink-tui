# Security Policy

## Supported Versions

The latest `0.1.x` release on `main` receives security fixes.

## Read-Only Default

`crypto-ink-tui` shows public market data and read-only Hyperliquid account lookups. It needs no exchange API keys or wallet private keys to run.

## Guidance When Extending with Authenticated Trading

If you fork or extend this dashboard with private exchange endpoints or order placement:

1. **Strict IP whitelists**: lock every exchange API key to the exact static IP addresses of the machine that uses it.
2. **Minimum permissions**: grant only the permissions strictly required (for example read-only or trade-only). Never enable withdrawal permissions.
3. **Hyperliquid API wallets**: sign with a dedicated Hyperliquid API wallet rather than your main wallet private key.
4. **Secrets handling**: load keys from environment variables or a secrets manager and never render them in the terminal or write them to logs.

## Reporting a Vulnerability

Please open a private security advisory on GitHub at https://github.com/harbourlark/crypto-ink-tui/security/advisories/new rather than a public issue, and allow time for a fix before disclosure.
