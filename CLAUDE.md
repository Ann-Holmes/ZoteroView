# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Workflow

### Version Control

Follow the commit message format: `<emoji> <type>(<scope>): <description>`

Types: ✨ feat, 🐞 fix, 🦄 refactor, 🌈 style, 🐎 ci, 📃 docs, 🐳 chore, 🎉 init

Remove the "Co-Authored-By" line from commits.

### Commands

- `npm run dev` — Start Vite dev server
- `npx tsc --noEmit` — Type check
- `npx vitest run` — Run all tests
- `npx vitest run src/api/__tests__/client.test.ts` — Run a single test file
- `npm run build` — Type check + production build
- `npm run lint` — ESLint

## Architecture

### What this is

A web frontend for browsing a local Zotero library via the [Zotero Local Web API](https://www.zotero.org/support/dev/local_api) (`localhost:23119`). Zotero data remains read-only; Vite middleware provides local PDF files and a writable JSON annotation service.

### Runtime requirements

- Zotero desktop client must be running with the Local API enabled
- `public/config.json` must contain `{ "apiBase": "/api", "userId": "<your user ID>" }`
- The Vite dev server proxies `/api` requests to Zotero and injects the required `Zotero-Allowed-Request: true` header
- PDF annotations are stored in `.data/annotations.json`; this untracked file is shared by all visitors of the local server

### Key architectural decisions

**Zotero Local API is metadata-only** — it does not serve file binaries. To display PDFs, a custom Vite plugin (`vite-plugin-serve-local-files.ts`) serves files from disk. The API returns `links.enclosure.href` as `file:///C:/...` URLs; the plugin converts Windows paths to WSL paths (`/mnt/c/...`) and streams the file to the browser.

**Annotations are app-owned** — `vite-plugin-annotation-store.ts` exposes `/annotations` and persists normalized page rectangles, selected text, and comments to `.data/annotations.json` using serialized atomic writes. They are not written into Zotero or embedded into PDF files. Use `npm run dev` or `npm run preview`; a static-only server cannot handle annotation writes.

**UI components use `@base-ui/react`** (not Radix UI). This matters because base-ui's `Tabs.Panel` unmounts inactive panels rather than hiding them — don't use `data-[state=active]` variants.

### Data flow

```
public/config.json → useZoteroConfig() → ZoteroClientProvider
                                          ↓
                                    createZoteroClient() → apiFetch with Zotero-Allowed-Request header
                                          ↓
                              Vite proxy → localhost:23119/api/users/{userId}/...
                                          ↓
                              TanStack Query (useQuery) in each component
```

### Routing

- `/` — Three-panel layout (collection tree | item table | detail panel) via `AppLayout`
- `/pdf/:itemKey` — Fullscreen PDF viewer via `PDFViewer`

### State management

- **TanStack Query** — all API data fetching. `refetchOnWindowFocus: true` so the view refreshes when switching from Zotero client.
- **React Context** — `ZoteroClientContext` (API client), `ZoteroConfigContext` (config), `SelectionContext` (selected collection/item/expansion state — split into 6 separate contexts to prevent re-render cascades)
- **localStorage** — column visibility config, PDF sidebar width

### CSS layout pitfall

This codebase uses deeply nested flex containers. The CSS default `min-height: auto` on flex children prevents `ScrollArea` from constraining height, breaking scrolling. Always add `min-h-0` to flex children that contain scrollable content.

**Prefer `div overflow-auto` over `ScrollArea` when content needs flex centering** — `ScrollArea` (Radix) wraps content in a Viewport that breaks `flex items-center justify-center`. Use plain `<div className="overflow-auto flex items-center justify-center">` instead.

### Component patterns

**Collection tree expansion** — expansion state lives in `SelectionContext` (above `BrowserRouter`), not in `CollectionNode` local state, so it survives `/` ↔ `/pdf/:itemKey` navigation.

### Do NOT use

- **`@tanstack/react-table`** — causes the app to freeze when switching collections. Use manual `<table>` with `useMemo` sorting and mousedown-based column resize instead.

### Debugging with Playwright

Use the `playwright-cli` skill to interact with the running app and debug UI issues visually.

Common workflow:
```bash
playwright-cli open http://localhost:5173       # open browser
playwright-cli snapshot                           # get page structure with element refs
playwright-cli click e15                          # interact by ref
playwright-cli dblclick e90                       # double-click
playwright-cli eval "el => getComputedStyle(el).overflow" e15  # inspect styles
playwright-cli screenshot                        # take screenshot
playwright-cli close                             # cleanup
```

Use `eval` to inspect computed styles, scroll state, and DOM properties when debugging layout or scrolling issues. Element refs (e.g. `e15`) come from the `snapshot` output.

**Playwright ref pitfall** — snapshot refs can point to nested elements like `<svg>` inside `<button>`. Use `playwright-cli eval` with `document.querySelectorAll('button')` by text content for reliable clicks on specific buttons.
