# Zotero View

A read-only web app for browsing a local Zotero library via the [Zotero Local Web API](https://www.zotero.org/support/dev/local_api).

## Prerequisites

- [Zotero](https://www.zotero.org/) desktop client running with the Local API enabled
- Node.js 20.19+ or 22.13+

## Getting Started

```bash
npm install

# Configure your Zotero user ID
cp public/config.example.json public/config.json
# Edit public/config.json and set your userId
# Find it at: Zotero menu → Settings → Advanced → "Local API user ID"

# Configure server-only PDF roots and local persistence
cp server.config.example.json server.config.json
# Set userId and allowedPdfRoots to your Zotero data directory's storage folder

npm run dev
```

Open http://localhost:5173 in your browser.

## Features

- **Collection tree** — mirrors Zotero's folder hierarchy
- **Item table** — configurable columns, click to view details, double-click to open PDF
- **Batch PDF export** — download selected PDFs as a ZIP with Windows-safe `year_author_title.pdf` names
- **Detail panel** — full metadata display with collapsible abstract
- **PDF viewer** — single page and continuous scroll modes, outline and thumbnail sidebar, keyboard shortcuts, resizable sidebar
- **PDF annotations** — Zotero-like selection palette, sticky tools, colors, editable notes, and server-side persistence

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

Zotero View communicates with the Zotero Local API at `localhost:23119`. Local middleware forwards only the read endpoints needed by the app and removes filesystem paths from responses.

The browser requests PDFs by opaque Zotero attachment key. The server looks up the attachment through Zotero, resolves the canonical file path, and serves it only when it is a `.pdf` inside an `allowedPdfRoots` directory. Local filesystem paths are removed from proxied API responses.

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
npm run serve
```

`npm run serve` starts the production server on the loopback address configured in `server.config.json`. It requires an HTTPS `publicOrigin`, a proxy token of at least 32 characters, and at least one PDF storage root. Never expose `npm run dev`, `npm run preview`, or the production server port directly to the internet.

For an FRP + OpenResty deployment, start from `deploy/frps.toml.example`, `deploy/frpc.toml.example`, and `deploy/openresty-zotero-view.conf.example`. Keep the FRP proxy port bound to `127.0.0.1`, use TLS and token-file authentication between FRP peers, and expose only HTTPS OpenResty with Basic Auth. The OpenResty proxy token must exactly match `server.config.json`.

See `docs/security-deployment.md` for the complete deployment checklist and secret-generation commands.
