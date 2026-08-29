# Repository Guidelines

## Project Structure & Module Organization

Zotero View is a React 19 SPA that accesses the Zotero Local Web API through Vite. Vite middleware serves local PDFs and persists annotations to `.data/annotations.json`. Application code lives in `src/`: API types and the client are in `src/api/`, shared state in `src/context/`, reusable hooks in `src/hooks/`, utilities in `src/lib/`, and feature-oriented UI in `src/components/<feature>/`. Generated shadcn components are under `src/components/ui/`; regenerate them with the shadcn CLI instead of editing them manually. Static configuration examples belong in `public/`, design notes in `docs/plans/`, and API tests in `src/api/__tests__/`. Read `CLAUDE.md` before architectural changes.

## Build, Test, and Development Commands

- `npm run dev` starts Vite and proxies `/api` to Zotero at `localhost:23119`.
- `npx tsc --noEmit` performs strict TypeScript checking.
- `npx vitest run` runs the complete test suite once.
- `npx vitest run src/api/__tests__/client.test.ts` runs the API client tests.
- `npm run lint` checks TypeScript and React rules with ESLint.
- `npm run build` type-checks and creates the production bundle in `dist/`.

Local development requires Zotero with its Local API enabled. Copy `public/config.example.json` to `public/config.json` and provide the local user ID; do not commit personal configuration, library paths, or `.data/` contents. Use Vite dev/preview when annotation persistence is required.

## Coding Style & Naming Conventions

Use TypeScript/TSX with two-space indentation, single quotes, and no semicolons, matching existing files. Components use PascalCase filenames (`ItemTable.tsx`); hooks use kebab-case filenames and `use...` exports (`use-items.ts`). Prefer named exports and the `@/` alias for `src/` imports. Use Tailwind CSS utilities, `cn()` for class merging, and Lucide icons.

Fetch server data only through `useZoteroClient()` and TanStack Query. Keep UI state in React Context and preferences in `localStorage`. Do not introduce `@tanstack/react-table`; retain the manual table implementation. Add `min-h-0` to flex children containing scrollable content.

## Testing Guidelines

Tests use Vitest, happy-dom, and Testing Library. Name tests `*.test.ts` or `*.test.tsx`, colocated in a feature’s `__tests__` directory. Mock network boundaries and assert URLs, headers, and returned data. No coverage threshold is configured; add focused regression tests for API or behavior changes.

## Commit & Pull Request Guidelines

Follow the established format: `<emoji> <type>(<scope>): <description>`, for example `✨ feat(pdf): add page rotation`. Common types are `feat`, `fix`, `refactor`, `style`, `ci`, `docs`, `chore`, and `init`. Keep commits focused and omit `Co-Authored-By` trailers. Pull requests should explain the change and validation performed, link related issues, and include screenshots for visible UI changes.
