# Vexon Studio Desktop — Build Guide

## What's included
- Electron 36 wrapping a full Express + SQLite server
- React frontend bundled as static files
- SQLite database stored locally at `%APPDATA%\Vexon Studio\vexon-studio.db`
- No internet connection required — fully offline

## Quick: run from pre-built package

Extract `Vexon-Studio-1.0.0-win-x64.tar.gz` and run:
```
win-unpacked\Vexon Studio.exe
```

## Build Windows .exe installer (on Windows)

```powershell
# Prerequisites: Node.js 22+, pnpm
cd artifacts/electron
pnpm install
pnpm run build:all        # builds React frontend + bundles server
npx electron-builder --win --x64
# Output: release/Vexon Studio Setup 1.0.0.exe
```

## Build Windows installer via GitHub Actions

Create `.github/workflows/build-desktop.yml` (see below) and push to GitHub.
The workflow builds the installer on a real Windows runner and uploads it as an artifact.

```yaml
name: Build Desktop
on:
  push:
    tags: ['v*']
  workflow_dispatch:
jobs:
  build-windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 10 }
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: pnpm }
      - run: pnpm install
      - run: pnpm --filter @workspace/vexon-studio run build
        env: { PORT: 3000, BASE_PATH: / }
      - run: xcopy /E /I artifacts\vexon-studio\dist\public artifacts\electron\web
      - run: node build.mjs
        working-directory: artifacts/electron
      - run: npx electron-builder --win --x64
        working-directory: artifacts/electron
      - uses: actions/upload-artifact@v4
        with:
          name: Vexon-Studio-Windows
          path: artifacts/electron/release/*.exe
```

## Development

```bash
# Run the Electron app in dev mode (builds server first)
cd artifacts/electron
node build.mjs
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/vexon-studio run build
cp -r ../vexon-studio/dist/public web
npx electron .
```

## Architecture

```
Electron main process (main.cjs)
  └─ spawns Node.js server (server.cjs) on a random free port
       ├─ Express API routes (/api/*)
       ├─ SQLite database (node:sqlite built-in, no native compilation)
       └─ Static file serving for React frontend
  └─ opens BrowserWindow → http://127.0.0.1:<port>/
```

## Data storage

The SQLite database is stored in the OS user data directory:
- Windows: `C:\Users\<name>\AppData\Roaming\Vexon Studio\vexon-studio.db`
- macOS: `~/Library/Application Support/Vexon Studio/vexon-studio.db`
- Linux: `~/.config/Vexon Studio/vexon-studio.db`
