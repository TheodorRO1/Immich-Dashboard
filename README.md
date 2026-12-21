# Immich-Dashboard

A premium, lightweight dashboard for a personal Ubuntu home server. It provides one central place to monitor server health, Docker services, the `/mnt/immich-data` HDD, ngrok connectivity and the existing Immich installation — without modifying Immich.

> **This is a server dashboard, not a cloud storage platform.** It does not recreate Immich, add Nextcloud, manage files or store media.

---

## 1. Features at a glance

- **Overview** — online status, CPU, RAM, storage, network, uptime, service health, Immich and ngrok.
- **Services** — real Docker container status for Immich Server, PostgreSQL, Valkey, Immich Machine Learning, ngrok, plus the dashboard process.
- **Storage** — real filesystem usage for the configured mount point.
- **System** — CPU model/cores, RAM, OS, hostname, uptime and network counters.
- **Immich** — availability, version when reliably obtainable, and a shortcut to the existing installation.
- **Settings** — working refresh controls, motion/density preferences, session and application information.
- **Authentication** — signed HTTP-only session cookie, scrypt password hashing, login throttling.
- **Efficient polling** — one aggregated `/snapshot` request, server-side promise caching, 15s default refresh.

---

## 2. Design

Dark charcoal surfaces, atmospheric gradients, refined typography (Inter + Manrope), rounded cards, custom SVG gauges/sparklines, subtle motion and a fully responsive layout. The identity mark is a gradient tile with three ascending bars, representing a server whose vitals are rising.

Screenshots are not yet included in the repository. Visual verification was performed in the browser at an 800 px viewport; see the testing section.

---

## 3. Architecture

```
Browser (public, via ngrok + nginx)
        |
        +-- /             -> existing Immich on 127.0.0.1:2283
        |
        +-- /dashboard    -> Immich-Dashboard backend on 127.0.0.1:3001
                                   |
                                   +-- Express API (auth, snapshot)
                                   +-- systeminformation (CPU, RAM, network, disk)
                                   +-- Docker CLI (read-only `docker ps -a`)
                                   +-- ngrok local API / public URL check
                                   +-- Immich public health + version endpoints
```

Key principles:

- Frontend and backend are separate workspaces with a single `package.json` at the root.
- The frontend only talks to same-origin `/dashboard/api` endpoints.
- The backend never accepts shell commands, container names, paths or URLs from HTTP requests.
- No database, no message queue, no extra services.
- Only one fixed Docker command is executed, with arguments derived from validated startup configuration.

---

## 4. Technologies

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, React Router 7, lucide-react |
| Charts | Custom SVG components (no chart library) |
| Backend | Node.js 20+, Express 5, helmet, dotenv, systeminformation |
| Auth | Node `crypto` scrypt + HMAC signed token in HTTP-only cookie |
| Tests | `node:test` |
| Deployment | systemd, nginx, Docker CLI |

Total production JavaScript bundle: ~307 kB raw / ~96 kB gzip (React included).

---

## 5. Folder structure

```
Immich-Dashboard/
├── package.json                 # Root workspace scripts
├── package-lock.json
├── .gitignore                   # Secrets, builds, local env files
├── README.md
├── scripts/
│   └── dev.mjs                  # Lightweight dev launcher (no concurrently dependency)
├── server/
│   ├── .env.example             # Documented configuration template
│   ├── package.json
│   ├── scripts/hash-password.js # Credential generator
│   ├── src/
│   │   ├── config.js            # Validated environment configuration
│   │   ├── index.js             # Express app, static hosting, security headers
│   │   ├── routes/api.js        # Auth and statistics endpoints
│   │   ├── collectors/
│   │   │   ├── system.js        # CPU, RAM, network, OS, uptime
│   │   │   ├── storage.js       # Mount point capacity
│   │   │   ├── docker.js        # Fixed `docker ps -a` query
│   │   │   ├── ngrok.js         # Tunnel status
│   │   │   └── immich.js        # Availability and version
│   │   └── lib/                 # auth, cache, logger, HTTP timeout helper
│   └── tests/                   # node:test suites
├── web/
│   ├── index.html
│   ├── vite.config.ts           # base: /dashboard/, dev API proxy
│   └── src/
│       ├── main.tsx, App.tsx, api.ts, types.ts, styles.css
│       ├── components/          # Layout, cards, charts, logo, toast
│       ├── context/             # Auth snapshot data, preferences
│       ├── lib/                 # Formatting, clipboard
│       └── pages/               # Overview, Services, Storage, System, Immich, Settings
└── deploy/
    ├── immich-dashboard.service   # systemd unit (prepared, not installed)
    ├── nginx-dashboard.conf       # Reverse proxy (prepared, not installed)
    └── nginx-upgrade-map.conf     # WebSocket map for nginx http block
```

---

## 6. Windows development instructions

Tested on a Microsoft Surface Pro 5 LTE, Windows 11, Node.js 26.

```powershell
cd C:\Users\theo_\OneDrive\Desktop\Dashboard
npm install
npm run hash-password -- "a-strong-development-password"
```

Create `server/.env` (gitignored) from `server/.env.example` and paste the generated hash and secret. For Windows-only development you can use a real local mount such as `IMMICH_MOUNT=C:/`.

Run both processes with one command:

```powershell
npm run dev
```

- Frontend: http://127.0.0.1:5173/dashboard
- Backend: http://127.0.0.1:3001/dashboard/api

Alternatively, build once and serve the frontend from the backend:

```powershell
npm run build
npm start
# open http://127.0.0.1:3001/dashboard
```

Tests and typechecking:

```powershell
npm test
npm run build        # includes TypeScript check
```

Shut down with `Ctrl+C`. Windows does not have Docker, systemd, `/mnt/immich-data` or the Immich service; unavailable states in development are expected and are not application bugs.

---

## 7. Configuration

Copy `server/.env.example` to `server/.env` and fill in the values.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend port | `3001` |
| `HOST` | Bind address. Keep `127.0.0.1` in production. | `127.0.0.1` |
| `TRUST_PROXY` | Trust nginx/ngrok forwarded headers | `1` |
| `NODE_ENV` | `production` enables strict settings and CSP | unset in dev |
| `DASHBOARD_PASSWORD_HASH` | scrypt hash of the dashboard password | required in production |
| `DASHBOARD_SESSION_SECRET` | HMAC secret for session cookies | required in production |
| `COOKIE_SECURE` | Set `1` when served over HTTPS | `0` |
| `SESSION_HOURS` | Session lifetime | `12` |
| `IMMICH_MOUNT` | HDD mount to monitor | `/mnt/immich-data` |
| `IMMICH_HOST`, `IMMICH_PORT` | Local Immich endpoint | `127.0.0.1:2283` |
| `IMMICH_PUBLIC_URL` | Shortcut URL shown in the UI | production ngrok URL |
| `NGROK_METRICS_URL` | Local ngrok API | `http://127.0.0.1:4040` |
| `NGROK_PUBLIC_URL` | Expected public tunnel URL | production ngrok URL |
| `DOCKER_SERVICES` | Exact container names to query | five default names |
| `DOCKER_CONTAINER_PREFIX` | Optional container name prefix | empty |
| `STATS_CACHE_MS` | Server-side cache TTL | `4000` |
| `REQUEST_TIMEOUT_MS` | Per-request timeout | `2500` |
| `LOG_LEVEL` | `error`, `warn`, `info`, `debug` | `info` |

Generate credentials with:

```bash
npm run hash-password -- "your-strong-password"
```

This prints `DASHBOARD_PASSWORD_HASH` and `DASHBOARD_SESSION_SECRET`. Never commit them.

---

## 8. Ubuntu deployment instructions

These instructions are prepared for Ubuntu 26.04.1 LTS on `DESKTOP-LINUX92`. They have **not** been executed on the production server during development.

### 8.1 Install prerequisites

```bash
ssh <user>@DESKTOP-LINUX92
sudo apt update
sudo apt install -y nodejs npm nginx git curl
node -v
```

Node.js must be 20 or newer. If the distribution package is older, install Node 22 from NodeSource before continuing.

### 8.2 Install the application

```bash
sudo git clone https://github.com/TheodorRO1/Immich-Dashboard.git /opt/immich-dashboard
cd /opt/immich-dashboard
sudo npm ci
sudo npm run build
sudo npm run hash-password -- "REPLACE_WITH_A_STRONG_PASSWORD"
```

Copy the printed values into the environment file:

```bash
sudo cp server/.env.example server/.env
sudo nano server/.env
```

For this server, confirm at minimum:

```ini
NODE_ENV=production
HOST=127.0.0.1
COOKIE_SECURE=1
IMMICH_MOUNT=/mnt/immich-data
IMMICH_HOST=127.0.0.1
IMMICH_PORT=2283
IMMICH_PUBLIC_URL=https://unirradiative-unpliably-exie.ngrok-free.dev/
NGROK_METRICS_URL=http://127.0.0.1:4040
NGROK_PUBLIC_URL=https://unirradiative-unpliably-exie.ngrok-free.dev/
DOCKER_SERVICES=immich-server,immich-database,immich-redis,immich-machine-learning,ngrok
```

Check the actual container names first:

```bash
docker ps --format '{{.Names}}\t{{.Status}}'
```

Adjust `DOCKER_SERVICES` if the names differ. Then lock down permissions and install the service:

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin dashboard 2>/dev/null || true
sudo usermod -aG docker dashboard
sudo chown -R dashboard:dashboard /opt/immich-dashboard
sudo chmod 600 /opt/immich-dashboard/server/.env
sudo cp deploy/immich-dashboard.service /etc/systemd/system/immich-dashboard.service
sudo systemctl daemon-reload
sudo systemctl enable --now immich-dashboard
sudo systemctl status immich-dashboard --no-pager
sudo journalctl -u immich-dashboard -n 50 --no-pager
```

> `SupplementaryGroups=docker` grants read access to the Docker socket, which is required for `docker ps`. Membership in the docker group is powerful; keep the dashboard service account system-only and never expose its API publicly without authentication.

Verify locally:

```bash
curl -I http://127.0.0.1:3001/dashboard
curl -i http://127.0.0.1:3001/dashboard/api/snapshot   # expect 401
```

### 8.3 Reverse proxy preparation

This keeps Immich on `/` and puts the dashboard on `/dashboard`. nginx listens on port 8080, so Immich's own port 2283 remains unchanged.

```bash
sudo cp deploy/nginx-upgrade-map.conf /etc/nginx/conf.d/websocket-map.conf
sudo cp deploy/nginx-dashboard.conf /etc/nginx/sites-available/dashboard
sudo ln -sf /etc/nginx/sites-available/dashboard /etc/nginx/sites-enabled/dashboard
sudo nginx -t
sudo systemctl reload nginx
```

At the later integration stage, point ngrok at nginx (`http://127.0.0.1:8080`) instead of directly at Immich, keeping the same reserved domain. Then verify Immich authentication, uploads, downloads, video playback, WebSockets and the mobile app before considering the integration complete.

### 8.4 Start, stop, restart

```bash
sudo systemctl start immich-dashboard
sudo systemctl stop immich-dashboard
sudo systemctl restart immich-dashboard
sudo systemctl status immich-dashboard
```

Application update:

```bash
cd /opt/immich-dashboard
sudo git pull
sudo npm ci
sudo npm run build
sudo systemctl restart immich-dashboard
```

---

## 9. Security

- `.env`, `ngrok.yml`, passwords and tokens are gitignored and never served.
- Explicit 404 for any dotfile path under `/dashboard`.
- Backend binds to `127.0.0.1`; only nginx is public.
- Helmet security headers; production CSP allows only self-hosted assets.
- Scrypt password hashing with a random salt; constant-time comparison.
- HMAC-SHA256 signed session token in an `HttpOnly`, `SameSite=Strict` cookie; `Secure` in production HTTPS.
- Login throttling: 8 failed attempts per 15 minutes per IP.
- No arbitrary commands: Docker uses one fixed `execFile` invocation with validated names from server configuration.
- No user-controlled filesystem paths or fetch URLs.
- Database ports, Docker socket and ngrok config are never exposed to the browser.
- Immich authentication is never modified or bypassed.

---

## 10. Performance

- One `/snapshot` HTTP request per refresh interval; collectors are cached for 4 seconds and de-duplicated in flight.
- Default UI refresh: 15 seconds, configurable down to 10 seconds.
- `systeminformation` uses OS APIs; no continuous shell polling.
- No database, no containers, no background workers beyond the Node process.
- No per-library disk scans; storage is a single filesystem stat.

---

## 11. Troubleshooting

| Symptom | Likely cause / action |
|---|---|
| Login rejected | Password changed; regenerate hash and restart service. |
| `Docker status unavailable` | Service account lacks docker group, or Docker CLI not on PATH. Check `sudo -u dashboard docker ps`. |
| Services show `Unknown` | Container names do not match `DOCKER_SERVICES`. Run `docker ps --format '{{.Names}}'` and update `.env`. |
| Storage unavailable | Mount missing or unreadable. Check `ls -ld /mnt/immich-data`. |
| Immich unavailable | Backend cannot reach `127.0.0.1:2283`; check Immich container and port. |
| ngrok disconnected | Tunnel stopped or public URL changed. Check `curl http://127.0.0.1:4040/api/tunnels`. |
| Blank page after deploy | `npm run build` not run, or nginx cached old assets. Rebuild and reload nginx. |
| 401 after nginx | Cookie secure flag mismatch. Set `COOKIE_SECURE=1` for HTTPS. |

---

## 12. Testing summary

| Category | Test | Result |
|---|---|---|
| Windows | `npm install`, `npm test`, `npm run build` | PASSED |
| Windows | Backend startup, login, session, auth guard, snapshot API | PASSED |
| Windows | Dotfile blocking, SPA fallback, static asset serving | PASSED |
| Windows | Browser navigation across all six pages | PASSED |
| Windows | Filters, expandable rows, preferences persistence, refresh, sign out/in | PASSED |
| Windows | Responsive breakpoint at 800 px (sidebar hidden, bottom nav shown, no overflow) | PASSED |
| Linux compatibility | Config parsing with Linux paths and Docker service validation | PASSED (simulated from Windows) |
| Linux compatibility | Real Ubuntu 26.04 runtime, Docker socket, mount stats, ngrok service | NOT TESTED (no Linux environment available) |
| Production | Accessibility, Immich compatibility, uploads, playback, WebSockets, autostart | NOT TESTED (deployment intentionally not performed) |

---

## 13. Backup and recovery

- The application source is in Git; the deploy configs are versioned.
- Back up `server/.env` separately and securely — it contains the session secret.
- No application database exists. Preferences live in the browser `localStorage`.
- After recovery: clone, `npm ci`, `npm run build`, restore `.env`, reinstall the systemd unit, then `systemctl enable --now immich-dashboard`.
- Never back up or commit Immich data through this project.

---

## 14. API

All endpoints are under `/dashboard/api`. All except login/session require the signed cookie.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/auth/session` | Returns `{ authenticated, expiresAt }` |
| `POST` | `/auth/login` | Body `{ password }`; sets HTTP-only cookie |
| `POST` | `/auth/logout` | Clears cookie |
| `GET` | `/snapshot` | Aggregated overview, system, services, Immich and metadata |
| `GET` | `/overview` | Overview subset |
| `GET` | `/system` | Full system collector output |
| `GET` | `/storage` | Storage collector output |
| `GET` | `/services` | Detailed service list |
| `GET` | `/immich` | Immich availability and version |
| `GET` | `/meta` | Application/runtime metadata |

Unavailable data is returned with `available: false` and a short reason; no values are fabricated.

---

## 15. License

MIT. Source: https://github.com/TheodorRO1/Immich-Dashboard
