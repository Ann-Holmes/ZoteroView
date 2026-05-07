# Zotero View — Agent Knowledge Base

**Generated:** 2026-05-07
**Commit:** c4c6636
**Branch:** main

## OVERVIEW

Read-only React SPA for browsing a local Zotero library. Pure frontend — no backend, no database. Communicates with Zotero Local Web API at `localhost:23119` via Vite proxy.

**Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, shadcn/ui (base-ui primitives), TanStack Query v5, react-pdf, React Router v7, Vitest.

## STRUCTURE

```
.
├── src/
│   ├── api/              # API client + types + tests
│   ├── components/
│   │   ├── ui/           # shadcn/ui base components (12 files, auto-generated)
│   │   ├── layout/       # AppLayout (3-panel) + Toolbar
│   │   ├── collection-tree/  # Recursive tree + use-collections hook
│   │   ├── item-table/   # Configurable table + use-items hook
│   │   ├── detail-panel/ # Metadata display + Attachment/Creator/Tag lists
│   │   └── pdf-viewer/   # PDF renderer + PDFToolbar + PDFSidebar
│   ├── context/          # ZoteroClient + Selection (6-split contexts)
│   ├── hooks/            # use-zotero-config, use-column-config
│   └── lib/              # cn() helper + format utilities
├── docs/plans/           # Design documents
├── CLAUDE.md             # Deep architecture doc — READ FIRST
├── vite-plugin-serve-local-files.ts  # Custom Vite plugin for file:// paths
└── public/config.example.json
```

**Routing:** `/` → 3-panel layout, `/pdf/:itemKey` → fullscreen PDF viewer.

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| Add API endpoint | `src/api/client.ts` | Factory returns object of methods |
| Add API type | `src/api/types.ts` | ZoteroItem, ZoteroCollection, etc. |
| Add state/context | `src/context/` | Split contexts pattern — see SelectionContext |
| Add custom hook | `src/hooks/` | |
| Add UI component (shadcn) | `src/components/ui/` | Use shadcn CLI: `npx shadcn@latest add` |
| Add feature component | `src/components/<feature>/` | Each feature is a subdirectory |
| Modify layout | `src/components/layout/AppLayout.tsx` | |
| Modify table columns | `src/hooks/use-column-config.ts` | localStorage-backed |
| Add table column | `src/lib/format.ts` getCellValue() switch | |
| Modify PDF viewer | `src/components/pdf-viewer/` | react-pdf based |
| Modify collection tree | `src/components/collection-tree/` | Uses TanStack Query |
| Find test | `src/api/__tests__/client.test.ts` | Only test file |
| Vite plugin changes | `vite-plugin-serve-local-files.ts` | Serves local PDF/images |
| Vite proxy config | `vite.config.ts` | `/api` → `localhost:23119` |

## CONVENTIONS

- **`@/` path alias** maps to `./src/` (configured in both `tsconfig.app.json` and `vite.config.ts`)
- **Strict TypeScript**: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`
- **Component files**: `.tsx` for React components, `.ts` for hooks/utils/types
- **Component organization**: one subdirectory per feature under `src/components/<feature>/`
- **Export pattern**: named exports only (enforced by `react-refresh/only-export-components` ESLint rule)
- **CSR only**: no RSC, no SSR. `"rsc": false` in components.json, `jsx: "react-jsx"` in tsconfig
- **Data fetching**: ALWAYS via TanStack Query `useQuery`. NEVER raw `fetch` in components.
- **State**: React Context for UI state, TanStack Query for server state. localStorage for user prefs (column config, sidebar width)
- **CSS**: Tailwind v4 utility classes. `min-h-0` on flex children containing scrollable content (CSS layout pitfall)
- **Class merging**: `cn()` from `@/lib/utils` (clsx + tailwind-merge)
- **Icons**: Lucide React only

## ANTI-PATTERNS (THIS PROJECT)

- **DO NOT use `@tanstack/react-table`** — causes app freeze on collection switch. Use manual `<table>` + `useMemo` sorting + mousedown column resize.
- **DO NOT use Radix `ScrollArea` for centered content** — its Viewport wrapper breaks `flex items-center justify-center`. Use plain `<div className="overflow-auto ...">`.
- **DO NOT use `data-[state=active]` CSS variants on base-ui Tabs.Panel** — base-ui unmounts inactive panels (unlike Radix which hides them).
- **DO NOT raw `fetch()` in components** — use the ZoteroClient via `useZoteroClient()` + TanStack Query.
- **Do not edit `src/components/ui/*` files by hand** — use shadcn CLI to regenerate.

## COMMANDS

```bash
npm run dev          # Vite dev server (proxies /api → Zotero)
npx tsc --noEmit     # Type check
npx vitest run       # All tests
npx vitest run src/api/__tests__/client.test.ts  # Single test file
npm run build        # tsc + vite build
npm run lint         # ESLint
```

## NOTES

- **Zotero must be running** with Local API enabled. The app is useless without it.
- **PDFs served via custom Vite plugin** — the Zotero API returns `file:///` paths; the plugin converts to WSL paths and streams files from disk.
- **6-split SelectionContext** pattern — selectedCollection, selectedItemKey, and expandedCollections each have separate read/write contexts to prevent re-render cascades. Use `useSelectedCollection()`, `useSelectedItem()`, `useExpandedCollections()` hooks.
- **`refetchOnWindowFocus: true`** on QueryClient — switching from Zotero back to browser triggers auto-refresh.
- **Test environment**: `happy-dom` via Vitest. Setup in `src/test-setup.ts`.
- **Column visibility** persists in localStorage via `use-column-config.ts`.
- **Only one test file** exists: `src/api/__tests__/client.test.ts`.
