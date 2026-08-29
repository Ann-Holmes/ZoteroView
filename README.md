# Zotero View

A read-only web app for browsing a local Zotero library via the [Zotero Local Web API](https://www.zotero.org/support/dev/local_api).

## Prerequisites

- [Zotero](https://www.zotero.org/) desktop client running with the Local API enabled
- Node.js 18+

## Getting Started

```bash
npm install

# Configure your Zotero user ID
cp public/config.example.json public/config.json
# Edit public/config.json and set your userId
# Find it at: Zotero menu → Settings → Advanced → "Local API user ID"

npm run dev
```

Open http://localhost:5173 in your browser.

## Features

- **Collection tree** — mirrors Zotero's folder hierarchy
- **Item table** — configurable columns, click to view details, double-click to open PDF
- **Batch PDF export** — select multiple items and download their PDF attachments as one ZIP archive
- **Detail panel** — full metadata display with collapsible abstract
- **PDF viewer** — single page and continuous scroll modes, outline and thumbnail sidebar, keyboard shortcuts, resizable sidebar
- **PDF annotations** — highlight, underline, and comment on selected text with server-side persistence

## Keyboard Shortcuts (PDF Viewer)

| Key | Action |
|-----|--------|
| `↑` / `←` | Previous page (single) / scroll up (continuous) |
| `↓` / `→` | Next page (single) / scroll down (continuous) |
| `+` / `=` | Zoom in |
| `-` | Zoom out |
| `Esc` | Back to item list |

## Tech Stack

React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (base-ui), TanStack Query, react-pdf, React Router

## How It Works

Zotero View communicates with the Zotero Local API at `localhost:23119`. The Vite dev server proxies `/api` requests and injects the required `Zotero-Allowed-Request` header.

Since the Local API only provides metadata (not file content), a custom Vite plugin (`vite-plugin-serve-local-files.ts`) serves PDF files directly from disk. It reads `file:///` paths from the API response and converts Windows paths to WSL paths automatically.

Annotations are stored by the local server in `.data/annotations.json`. The file is created automatically, is excluded from Git, and is shared by all visitors of that server. Annotation data is separate from Zotero and does not modify the original PDF.

## Configuration

`public/config.json`:

```json
{
  "apiBase": "/api",
  "userId": "0"
}
```

## Build

```bash
npm run build
npm run preview
```

Use the Vite preview server when annotations are required: its middleware serves local PDFs and the writable annotation API. A static file server alone cannot persist annotations.
