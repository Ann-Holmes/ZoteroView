# Secure FRP + OpenResty Deployment

The public request path should be:

```text
Browser → HTTPS OpenResty + Basic Auth → loopback-only FRPS proxy port
        → TLS-authenticated FRP tunnel → 127.0.0.1 Zotero View server
```

Never tunnel Vite dev/preview or Zotero port `23119` directly.

## 1. Prepare the application server

Copy `server.config.example.json` to the ignored `server.config.json`. Set:

- `allowedPdfRoots` to the exact Zotero `storage` directory, not a home directory or drive root;
- `publicOrigin` to the final HTTPS origin, without a trailing slash;
- `proxyToken` to an independent random secret generated with `openssl rand -hex 32`.

Restrict the configuration file to its owner (`chmod 600 server.config.json`), then run:

```bash
npm ci
npm run build
npm run serve
```

The server refuses non-loopback bind addresses, missing PDF roots, HTTP origins, and short proxy tokens.

## 2. Configure FRP

Use `deploy/frps.toml.example` on the public server and `deploy/frpc.toml.example` beside Zotero. Generate a separate FRP token, store the same value in both configured token files, and set their permissions to `600`.

Keep `proxyBindAddr = "127.0.0.1"`. The FRP proxy port must not be reachable from the public network; only OpenResty should connect to it. Expose the FRPS control port only to the frpc source address when firewall policy permits.

## 3. Configure OpenResty

Adapt `deploy/openresty-zotero-view.conf.example`. Replace the domain, TLS certificate paths, and proxy token. Generate a bcrypt password entry with:

```bash
htpasswd -B -c /etc/openresty/zotero-view.htpasswd USERNAME
```

The proxy token must match `server.config.json`; it is not the Basic Auth password or FRP token. Authentication applies at the `server` level so it covers static assets, APIs, PDF ranges, and annotations.

## 4. Verify the boundary

- Public HTTP redirects to HTTPS.
- The public site returns `401` without Basic Auth.
- The FRP proxy port refuses external connections.
- The local production port listens only on `127.0.0.1`.
- `/api/local/authorize` and non-GET `/api/*` requests return `404` or `405`.
- `/local-file/...` no longer exists; PDFs use `/files/<attachmentKey>`.

Run `npm audit`, `npm run build`, `npx vitest run`, and `npm run lint` after dependency or deployment changes.
