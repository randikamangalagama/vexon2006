#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ELECTRON_DIR="$(dirname "$SCRIPT_DIR")"
ROOT_DIR="$(dirname "$(dirname "$ELECTRON_DIR")")"

echo "=== Vexon Studio Desktop Build ==="
echo "Root: $ROOT_DIR"
echo "Electron: $ELECTRON_DIR"

# 1. Build the React frontend
echo ""
echo "→ Step 1: Building React frontend..."
cd "$ROOT_DIR"
pnpm --filter @workspace/vexon-studio run build

# Copy dist to electron/web
echo "→ Copying web build to electron/web..."
rm -rf "$ELECTRON_DIR/web"
cp -r "$ROOT_DIR/artifacts/vexon-studio/dist" "$ELECTRON_DIR/web"

# Fix BASE_URL: the electron server serves at / so no base path needed
# The vite config sets BASE_URL = '/vexon-studio/' for the web proxy,
# but for electron we need '/'
echo "→ Patching base URL for desktop..."
# Replace the base path in index.html and assets
if [ -f "$ELECTRON_DIR/web/index.html" ]; then
  sed -i 's|/vexon-studio/|/|g' "$ELECTRON_DIR/web/index.html"
fi

# 2. Bundle Electron main + server
echo ""
echo "→ Step 2: Bundling Electron processes..."
cd "$ELECTRON_DIR"
node build.mjs

# 3. Create assets directory
echo ""
echo "→ Step 3: Setting up assets..."
mkdir -p "$ELECTRON_DIR/assets"
# Generate a placeholder ICO if none exists
if [ ! -f "$ELECTRON_DIR/assets/icon.ico" ]; then
  echo "  ℹ icon.ico not found — using placeholder"
  # Copy a placeholder from node_modules or create a minimal one
  cat > "$ELECTRON_DIR/assets/icon.ico" << 'EOFICO'
EOFICO
fi

# 4. Build the installer
echo ""
echo "→ Step 4: Building Windows installer..."
cd "$ELECTRON_DIR"
npx electron-builder --win --x64

echo ""
echo "=== Build complete! ==="
echo "Installer: $ELECTRON_DIR/release/"
ls -la "$ELECTRON_DIR/release/" 2>/dev/null || echo "(release directory will be created)"
