#!/usr/bin/env bash
# Run this on Replit to rebuild everything and create the Windows package.
# This produces: release/Vexon-Studio-<version>-win-x64.tar.gz
# which can be extracted on Windows and run as a portable app.
set -e

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ELECTRON="$(dirname "$0")/.."

echo "=== Vexon Studio Desktop — Full Build ==="

# 1. Build React frontend
echo "→ Building React frontend..."
PORT=3000 BASE_PATH=/ NODE_ENV=production pnpm --filter @workspace/vexon-studio run build

# 2. Copy web build
echo "→ Copying web assets..."
rm -rf "$ELECTRON/web"
cp -r "$ROOT/vexon-studio/dist/public" "$ELECTRON/web"

# 3. Bundle server + Electron processes
echo "→ Bundling Electron..."
cd "$ELECTRON"
node build.mjs

# 4. Package Windows app (creates win-unpacked/)
echo "→ Packaging Windows app..."
CSC_IDENTITY_AUTO_DISCOVERY=false node_modules/.bin/electron-builder --dir 2>&1 | grep -v "^$" || true

# Also package for the current platform (Linux)
# CSC_IDENTITY_AUTO_DISCOVERY=false node_modules/.bin/electron-builder --linux dir || true

# 5. Create distributable archive
echo "→ Creating archive..."
VERSION=$(node -e "console.log(require('./package.json').version)")
OUTFILE="release/Vexon-Studio-${VERSION}-win-x64.tar.gz"
tar -czf "$OUTFILE" -C release win-unpacked

SIZE=$(du -sh "$OUTFILE" | cut -f1)
echo ""
echo "=== Done! ==="
echo "  Archive: $ELECTRON/$OUTFILE ($SIZE)"
echo "  Extract on Windows, then run: win-unpacked\\Vexon Studio.exe"
echo ""
echo "For a proper NSIS installer, run electron-builder on Windows:"
echo "  npx electron-builder --win --x64"
