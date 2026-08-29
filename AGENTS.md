# Repository Guidelines

## Project Structure & Module Organization

Zotero View is a React SPA with a loopback-only server in `server/`. It exposes a read-only Zotero API allowlist, resolves PDFs by attachment key, and persists annotations. Code lives in `src/`: API code in `src/api/`, state in `src/context/`, hooks in `src/hooks/`, utilities in `src/lib/`, and UI in `src/components/<feature>/`. Regenerate `src/components/ui/` with shadcn instead of editing it. Deployment examples live in `deploy/`, design notes in `docs/plans/`, and tests in `__tests__/`. Read `CLAUDE.md` before architectural changes.

## Build, Test, and Development Commands

- `npm run dev` starts Vite with allowlisted Zotero middleware.
- `npx tsc --noEmit` performs strict TypeScript checking.
- `npx vitest run` runs the complete test suite once.
- `npx vitest run src/api/__tests__/client.test.ts` runs the API client tests.
- `npm run lint` checks TypeScript and React rules with ESLint.
- `npm run build` creates frontend and production server bundles.
- `npm run serve` starts the hardened production server on loopback.

Local development requires Zotero with its Local API enabled. Copy both config examples and set the user ID and storage roots. Never expose Vite through FRP; use `npm run serve` behind an authenticated HTTPS proxy. Do not commit configs, paths, tokens, or `.data/`.

## Coding Style & Naming Conventions

Use TypeScript/TSX with two-space indentation, single quotes, and no semicolons, matching existing files. Components use PascalCase filenames (`ItemTable.tsx`); hooks use kebab-case filenames and `use...` exports (`use-items.ts`). Prefer named exports and the `@/` alias for `src/` imports. Use Tailwind CSS utilities, `cn()` for class merging, and Lucide icons.

Fetch server data only through `useZoteroClient()` and TanStack Query. Keep UI state in React Context and preferences in `localStorage`. Do not introduce `@tanstack/react-table`; retain the manual table implementation. Add `min-h-0` to flex children containing scrollable content.

## Testing Guidelines

Tests use Vitest, happy-dom, and Testing Library. Name tests `*.test.ts` or `*.test.tsx`, colocated in a feature’s `__tests__` directory. Mock network boundaries and assert URLs, headers, and returned data. No coverage threshold is configured; add focused regression tests for API or behavior changes.

## Commit & Pull Request Guidelines

Follow the established format: `<emoji> <type>(<scope>): <description>`, for example `✨ feat(pdf): add page rotation`. Common types are `feat`, `fix`, `refactor`, `style`, `ci`, `docs`, `chore`, and `init`. Keep commits focused and omit `Co-Authored-By` trailers. Pull requests should explain the change and validation performed, link related issues, and include screenshots for visible UI changes.
