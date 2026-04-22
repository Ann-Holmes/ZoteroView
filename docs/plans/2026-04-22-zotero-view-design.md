# Zotero View — Design Document

A read-only web app for browsing a local Zotero library via the Zotero Local Web API.

## Tech Stack

| Layer | Choice |
|---|---|
| Build tool | Vite |
| Framework | React 19 + TypeScript |
| UI components | shadcn/ui (Radix primitives + Tailwind CSS) |
| Routing | React Router v7 (memory history) |
| Data fetching | TanStack Query v5 |
| PDF rendering | react-pdf + pdfjs-dist |
| Icons | Lucide React |
| State | React Context (UI) + TanStack Query (data cache) |

## Layout

Three fixed panels:

```
+------------------+-------------------------+-------------------+
| Collection Tree  |    Item List / PDF      |   Detail Panel    |
| (240px)          |    (flex-1)             |   (320px)         |
|                  |                         |                   |
| [Folder tree]    | [Table or PDF Viewer]   | [Metadata form]   |
|                  |                         |                   |
+------------------+-------------------------+-------------------+
```

- **Left panel** (240px, resizable): Collection tree with expand/collapse, mirrors Zotero's hierarchy.
- **Center panel** (flex-1): Shows item table by default; replaced by PDF viewer when a PDF is opened.
- **Right panel** (320px, resizable): Detail metadata panel for selected item; hidden when PDF viewer is active.

When PDF is opened:

```
+------------------+-------------------------+
| Collection Tree  |   PDF Viewer            |
| (collapsible)    |   + Sidebar (outline/   |
|                  |     thumbnails)         |
+------------------+-------------------------+
```

## Data Model & API Layer

Base URL: `http://localhost:23119/api/`. Configuration stored in `config.json`:

```json
{
  "apiBase": "http://localhost:23119/api",
  "userId": "<local-user-id>"
}
```

Key API calls (all via TanStack Query):

| Query | Endpoint |
|---|---|
| Collections tree | `GET /users/{userId}/collections/top` + recursive subcollections |
| Collection items | `GET /users/{userId}/collections/{key}/items/top` |
| Item children (attachments) | `GET /users/{userId}/items/{key}/children` |
| Item detail | `GET /users/{userId}/items/{key}` |
| All items (My Library) | `GET /users/{userId}/items/top` |
| Item types/fields | `GET /itemTypes`, `GET /itemFields` |

Attachment resolution priority:
1. PDF attachments (`itemType=attachment`, `contentType=application/pdf`)
2. HTML snapshots (`linkMode=snapshot`)
3. URL field (fallback — open in new tab)

### Cache Strategy

| Query | staleTime | gcTime |
|---|---|---|
| Collections tree | 30s | 5 min |
| Collection items | 15s | 5 min |
| Item detail / children | 30s | 5 min |
| Item types/fields | 30 min | 1 hour |

- `refetchOnWindowFocus: true` — switching from Zotero client back to browser triggers auto-refresh.
- Manual Refresh button on Collection Tree and Item Table headers — calls `invalidateQueries()` for immediate refresh.

## Collection Tree

- Recursive tree matching Zotero's hierarchy.
- Single-select: clicking a collection loads its items in the center panel.
- Visual indicator for selected collection.
- "My Library" root node loads all top-level items.

## Item Table

- Columns configurable via a column picker popover.
- Default columns: Title, First Author, Year, Item Type, Journal/Publisher.
- Column config saved to localStorage.
- Sortable columns (client-side sort).
- Click to select and show detail; double-click to open attachment.
- Virtual scrolling for large collections (via `@tanstack/react-virtual`).

## Detail Panel

- Read-only display of all item metadata fields.
- Structured sections: Title, Creators, Abstract, Fields (dynamic per item type), Tags, Attachments list.
- Clickable attachments list to open PDFs.

## PDF Viewer

- Built with react-pdf (pdfjs-dist under the hood).
- Left sidebar (collapsible): Outline tab + Thumbnails tab.
- Toolbar: page navigation, zoom in/out, fit to width/page.
- Keyboard shortcuts: arrow keys for pages, +/- for zoom.
