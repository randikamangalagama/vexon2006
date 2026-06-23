# Vexon Studios — Desktop App (Tauri)

A lightweight Windows desktop wrapper for the Vexon Studios Management System.

## Why Tauri over Electron

| | Electron | **Tauri** |
|---|---|---|
| Bundle size | 80–200 MB | **3–10 MB** |
| RAM usage | 200–400 MB | **50–80 MB** |
| Startup time | 3–5 sec | **< 1 sec** |
| Webview | Bundles Chromium | **Windows WebView2 (built-in)** |
| Native feel | Browser wrapper | **OS-native window chrome** |

## Prerequisites (Windows build machine)

1. **Rust** — https://rustup.rs/
2. **Node.js 20+** + **pnpm**
3. **WebView2** — Pre-installed on Windows 10 (21H2+) and Windows 11. Auto-downloaded if missing.
4. **NSIS** — For building the installer (optional): https://nsis.sourceforge.io/

## Development

```bash
# From the workspace root:
pnpm --filter @workspace/vexon-studio run dev   # Start web frontend first
# Then in a second terminal:
cd artifacts/vexon-desktop
cargo tauri dev
```

## Build (Windows .exe + installer)

```bash
# From workspace root — builds frontend then packages desktop app:
pnpm --filter @workspace/vexon-studio run build
cd artifacts/vexon-desktop
cargo tauri build
# Output: src-tauri/target/release/bundle/nsis/Vexon Studios_1.0.0_x64-setup.exe
```

## Architecture

```
artifacts/vexon-desktop/          ← Tauri wrapper (this directory)
  src-tauri/
    src/main.rs                   ← Rust entry point (minimal)
    tauri.conf.json               ← Window config, frameless, bundle settings
    capabilities/default.json     ← Permission system
    Cargo.toml                    ← Rust dependencies
artifacts/vexon-studio/           ← React+Vite frontend (web app source)
  src/components/TitleBar.tsx     ← Custom branded title bar (Tauri-only)
  dist/                           ← Built frontend — Tauri loads this in production
artifacts/api-server/             ← Express API — run as a sidecar or remote
```

## Custom Title Bar

The title bar is a React component (`TitleBar.tsx`) that:
- Renders **only** when running inside Tauri (detected via `window.__TAURI__`)
- Has a `data-tauri-drag-region` area to move the window by dragging
- Implements Minimize / Maximize-Restore / Close using `@tauri-apps/api/window`
- Matches the Vexon Studios dark brand (black background, white text, blue dot)
- On web, the component returns `null` — no impact on the normal browser app

## API Server

In production, the desktop app needs the Express API to be running.
**Options:**
1. **Tauri Sidecar** — Bundle the Node.js API server as a binary alongside the .exe (recommended for fully offline use)
2. **Cloud** — Deploy the API to a server and point the desktop app at it (recommended if internet is reliable)
3. **Local** — Start the API server manually before launching the desktop app

For the sidecar approach, use `pkg` to package the API server:
```bash
npx pkg artifacts/api-server/dist/index.js --targets node20-win-x64 --output vexon-api.exe
```
Then register it as a Tauri sidecar in `tauri.conf.json`.
