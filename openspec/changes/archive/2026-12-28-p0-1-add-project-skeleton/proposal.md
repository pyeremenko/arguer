# Proposal

## Why

Plan task P0.1. The repository is empty. Every later task needs an app that starts, shows both interface languages and can be checked with one command.

## What Changes

- Add a Next.js 16 app with TypeScript, Tailwind CSS 4 and shadcn/ui.
- Add English and Russian from the first screen, and a light and a dark theme.
- Add lint, type check, unit tests and browser tests behind `npm run check`.
- Add `README.md`, `CLAUDE.md` and `.env.example`.

## Capabilities

### New Capabilities
- `app-shell`: the frame around every page: header, interface language and theme.

### Modified Capabilities

None.

## Impact

New project. New dependencies: next, react, tailwindcss, shadcn/ui on Base UI, next-intl, next-themes, eslint, tsx, playwright.
