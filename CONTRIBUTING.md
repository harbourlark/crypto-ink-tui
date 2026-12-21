# Contributing

Thanks for helping improve `crypto-ink-tui`.

## Setup

```bash
npm install
npm run typecheck
npm run build
npm run smoke
```

`npm run smoke` runs the live zero-key suite against public endpoints on all 10 exchanges. All checks must pass before a pull request is merged.

## Guidelines

- Use the Siebly SDKs for every exchange call. Do not hardcode exchange REST or WebSocket URLs, add raw `fetch` calls to exchanges, or add base URL overrides.
- Reuse the cached clients from `src/clients.ts` instead of creating SDK clients per poll.
- Validate all user input with the helpers in `src/validation.ts`.
- Prefer the SDKs' exported types over casts, and keep TypeScript strict.
- Add verification to `src/smoke.tsx` rather than separate test files.
- Keep docs in UK English.

## Pull Requests

Keep changes focused, describe what you verified, and update `CHANGELOG.md`.
