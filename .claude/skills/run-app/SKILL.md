---
name: run-app
description: Launch the Electron app in the DevVM in dev mode. Use when asked to run, start, launch or screenshot the app, or to check a change in the real app or in browser mode.
---

# Run the app (dev mode, DevVM)

Two processes, both stay up: Vite (`renderer`), then Electron (`main`).
Use `127.0.0.1`-style rules from the machine notes only where stated here.

## 0. Before you start

- Check for a running copy first. Another session may own the ports, and
  `main` uses fixed ones. Do not kill what you did not start.

  ```powershell
  Get-NetTCPConnection -State Listen -LocalPort 5173,8584 -ErrorAction SilentlyContinue |
    % { "$($_.LocalPort) pid $($_.OwningProcess)" }
  ```

  If 5173 is taken, Vite silently moves to 5174 ("Port 5173 is in use, trying
  another one"). `main` still loads 5173 (hardcoded in `main/build/script.mjs`)
  and listens on 8584 (hardcoded in `main/src/server.ts`). So a second copy
  cannot work. Reuse the running one, or wait.
- Installs (see CLAUDE.md "Layout and commands"; do not run them unless
  missing):
  - renderer missing: no `renderer/node_modules`, or no generated index files
    (run `npm ci` then `npm run make-index-files`).
  - main missing: no `main/node_modules/electron/dist/electron.exe` (run
    `npm ci --legacy-peer-deps` then `npm rebuild electron --ignore-scripts=false`).

## 1. Renderer first

Background process, working dir `renderer/`, output to a log file:

```powershell
Start-Process cmd.exe -ArgumentList '/c','npm run dev' -WorkingDirectory W:\Exiled-Exchange-2\renderer `
  -RedirectStandardOutput $env:TEMP\r.log -RedirectStandardError $env:TEMP\r.err -WindowStyle Hidden -PassThru
```

Wait (timeout 30 s) for the log line `VITE v5.x.x  ready in NNN ms` followed by
`Local:   http://localhost:5173/`. Measured: ready in about 1 s.

## 2. Then main

`ELECTRON_RUN_AS_NODE` must not be set in the process that starts Electron.
VS Code terminals and tools set it (it was `1` in this VM's tool shell).
Electron then runs as plain Node: no window, silent exit (per `RELEASING.md`;
seen there for the packaged build, not re-tested for dev). Remove it in the
shell that launches `main`:

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
Start-Process cmd.exe -ArgumentList '/c','npm run dev' -WorkingDirectory W:\Exiled-Exchange-2\main `
  -RedirectStandardOutput $env:TEMP\m.log -RedirectStandardError $env:TEMP\m.err -WindowStyle Hidden -PassThru
```

`npm run dev` is `node build/script.mjs`: esbuild watch plus an Electron child
that restarts on every `main/` change (log line "Restarting Electron process.").
Ready when `http://127.0.0.1:8584/config` answers 200 (poll, timeout 60 s).
Not measured by me (ports were held by another session's copy).

## 3. Use it

- Browser mode: open `http://localhost:5173`. Use `localhost`, not
  `127.0.0.1`: Vite listens on `::1` only (measured: `localhost` and `[::1]`
  give 200, `127.0.0.1` gives no connection). This is the exception to the
  "use 127.0.0.1" machine rule, which is about Docker.
- Vite proxies `/config`, `/uploads`, `/proxy` and the `/events` websocket to
  `127.0.0.1:8584`. Port 8584 serves only those. `GET /` and a plain `GET
  /events` there get no answer, so use `/config` for a health check:

  ```powershell
  curl.exe -s -m 5 -o NUL -w "%{http_code}" http://localhost:5173
  curl.exe -s -m 5 -o NUL -w "%{http_code}" http://127.0.0.1:8584/config
  ```
- Edits in `renderer/` hot-reload. Edits in `main/` restart Electron and reset
  in-memory state.

## 4. Failure signs

- Renderer: no "ready in" line in 30 s, or the log says port in use (see 0).
- Main: `/config` never answers; `m.err` has an esbuild error; no
  `electron.exe` child under the node process; or Electron exits at once
  (check `ELECTRON_RUN_AS_NODE`).
- Browser page loads but is empty or stuck: main is not up (the UI needs
  `/config`).

## 5. Stop

Kill each tree by the PID that `Start-Process -PassThru` gave you:

```powershell
taskkill /PID <pid> /T /F
```

Then confirm nothing of yours is left:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 5173,5174,8584 -ErrorAction SilentlyContinue
Get-Process electron,node -ErrorAction SilentlyContinue | Select Id,StartTime
```

(`taskkill /T` on the renderer tree was checked: port freed.)
## What cannot be checked here

The game, screenshots and OCR (`Windows.Media.Ocr` needs the game capture),
global hotkeys, and the overlay over the game window. Widgets and settings
can be viewed and clicked in browser mode only.
