/**
 * Vexon Studio — Windows Desktop Build
 *
 * Strategy (NO Node.js SEA):
 *   SEA (Single Executable Application) is incompatible with the `bindings`
 *   package used by better-sqlite3 because bindings walks the real file system
 *   looking for package.json, which does not exist inside a SEA blob.
 *
 *   Instead we ship:
 *     VexonStudio.exe          ← Plain Windows node.exe (renamed)
 *     app.cjs                  ← Bundled app (bindings=external, *.node=external)
 *     node_modules/bindings/   ← Tiny custom shim — loads .node from exe dir
 *     better_sqlite3.node      ← Windows prebuilt native module
 *     public/                  ← Bundled frontend
 *
 *   NSIS shortcut: VexonStudio.exe "C:\...\app.cjs"  (SW_SHOWMINIMIZED)
 *
 *   When Node.js runs app.cjs normally, `require('bindings')` resolves our
 *   shim, which directly loads better_sqlite3.node via its absolute path.
 *   No package.json search, no SEA virtual paths — it just works.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import { rm, mkdir, writeFile, copyFile, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const distDir = path.resolve(__dirname, "dist");
const frontendSrc = path.resolve(root, "artifacts/vexon-studio/dist/public");
const entry = path.resolve(__dirname, "src/desktop-entry.ts");
const nsisExe = "/nix/store/rk5yhczl18js8in0sa5y6xsbq2kpxjxj-nsis-3.06.1/bin/makensis";

// Read better-sqlite3 version
const bsqlitePkg = JSON.parse(readFileSync(
  path.resolve(root, "lib/db/node_modules/better-sqlite3/package.json"), "utf8"
));
const BSQLITE_VERSION = bsqlitePkg.version;
const NODE_ABI = process.versions.modules;

function run(cmd, opts = {}) {
  console.log(`  $ ${cmd.slice(0, 120)}`);
  const r = spawnSync(cmd, { shell: true, stdio: "inherit", ...opts });
  if (r.status !== 0) throw new Error(`Command failed (exit ${r.status}): ${cmd}`);
}

async function main() {
  const nodeVer = process.version.slice(1);

  // ── 1. Clean ───────────────────────────────────────────────────────────────
  console.log("\n🧹 Cleaning dist/...");
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  // ── 2. Build frontend (if needed) ─────────────────────────────────────────
  if (!existsSync(frontendSrc)) {
    console.log("\n🔨 Building frontend...");
    run(`PORT=18370 BASE_PATH=/ pnpm --filter @workspace/vexon-studio run build`, { cwd: root });
  } else {
    console.log("\n✅ Using cached frontend build.");
  }

  // ── 3. Bundle server as CJS (bindings kept external) ──────────────────────
  console.log("\n📦 Bundling server + API routes...");
  const nodePaths = [
    path.resolve(root, "node_modules"),
    path.resolve(root, "artifacts/api-server/node_modules"),
    path.resolve(root, "lib/db/node_modules"),
  ];

  // Minimal banner — just set up CJS globals; no Module patching needed
  const banner = `\
"use strict";
const { createRequire: __cjsReq } = require('node:module');
const __path0 = require('node:path');
globalThis.require = __cjsReq(__filename);
globalThis.__dirname = __path0.dirname(__filename);
`;

  await esbuild({
    entryPoints: [entry],
    platform: "node",
    bundle: true,
    format: "cjs",
    target: "node22",
    outfile: path.join(distDir, "app.cjs"),
    logLevel: "info",
    nodePaths,
    absWorkingDir: root,
    // bindings is external so Node.js resolves it from our custom shim at runtime.
    // *.node files are always external (native addons loaded via require).
    external: ["*.node", "bindings"],
    banner: { js: banner },
  });

  // ── 4. Create custom bindings shim ────────────────────────────────────────
  // This replaces the real 'bindings' package.
  // When better-sqlite3 calls require('bindings')('better_sqlite3'), our shim
  // loads better_sqlite3.node from the same directory as VexonStudio.exe.
  console.log("\n📝 Writing custom bindings shim...");
  const bindingsDir = path.join(distDir, "node_modules", "bindings");
  await mkdir(bindingsDir, { recursive: true });

  await writeFile(path.join(bindingsDir, "package.json"), JSON.stringify({
    name: "bindings",
    version: "1.0.0",
    main: "index.js"
  }, null, 2));

  await writeFile(path.join(bindingsDir, "index.js"), `\
"use strict";
const path = require("path");

// Load the native addon directly from the same folder as VexonStudio.exe.
// This replaces the real bindings package, avoiding the package.json search
// that fails in bundled/renamed-node-exe environments.
module.exports = function bindingsShim(name) {
  const nodeDir = path.dirname(process.execPath);
  const addonPath = path.join(nodeDir, name + ".node");
  return require(addonPath);
};
`);

  // ── 5. Download Windows Node.js ────────────────────────────────────────────
  const cacheDir = path.join(__dirname, ".cache");
  await mkdir(cacheDir, { recursive: true });
  const winZip = path.join(cacheDir, `node-v${nodeVer}-win-x64.zip`);
  const winExtract = path.join(cacheDir, "node-win-extract");
  const winNodeUrl = `https://nodejs.org/dist/v${nodeVer}/node-v${nodeVer}-win-x64.zip`;

  if (!existsSync(winZip)) {
    console.log(`\n⬇️  Downloading Windows Node.js v${nodeVer}...`);
    run(`curl -L --progress-bar -o "${winZip}" "${winNodeUrl}"`);
  } else {
    console.log(`\n✅ Using cached Windows Node.js v${nodeVer}`);
  }

  console.log("\n📂 Extracting Windows Node.js...");
  await mkdir(winExtract, { recursive: true });
  run(`unzip -q -o "${winZip}" -d "${winExtract}"`);

  // Copy node.exe → VexonStudio.exe (renamed so it shows as "Vexon Studio" in Task Manager)
  const winNodeExe = path.join(winExtract, `node-v${nodeVer}-win-x64`, "node.exe");
  const outputExe = path.join(distDir, "VexonStudio.exe");
  await copyFile(winNodeExe, outputExe);
  console.log(`✅ VexonStudio.exe ready (renamed node.exe)`);

  // ── 6. Download better-sqlite3 Windows prebuilt ────────────────────────────
  console.log(`\n⬇️  Getting better-sqlite3 v${BSQLITE_VERSION} Windows prebuilt (ABI ${NODE_ABI})...`);
  const bsqliteCache = path.join(cacheDir, `better-sqlite3-v${BSQLITE_VERSION}-node-v${NODE_ABI}-win32-x64.tar.gz`);
  const bsqliteUrl = `https://github.com/WiseLibs/better-sqlite3/releases/download/v${BSQLITE_VERSION}/better-sqlite3-v${BSQLITE_VERSION}-node-v${NODE_ABI}-win32-x64.tar.gz`;

  if (!existsSync(bsqliteCache)) {
    const result = spawnSync(
      `curl -L --fail --progress-bar -o "${bsqliteCache}" "${bsqliteUrl}"`,
      { shell: true, stdio: "inherit" }
    );
    if (result.status !== 0) {
      console.warn(`\n⚠️  Direct prebuilt not found — trying prebuild-install...`);
      await mkdir(path.join(distDir, "bsqlite-tmp"), { recursive: true });
      run(
        `npm_config_platform=win32 npm_config_arch=x64 ` +
        `npx --yes prebuild-install --runtime node --target ${nodeVer} --platform win32 --arch x64 ` +
        `--download --module-name better_sqlite3 ` +
        `--package-dir "${path.resolve(root, "lib/db/node_modules/better-sqlite3")}"`,
        { cwd: distDir }
      );
    }
  } else {
    console.log(`✅ Using cached better-sqlite3 prebuilt`);
  }

  const extractDir = path.join(distDir, "bsqlite-extract");
  await mkdir(extractDir, { recursive: true });
  if (existsSync(bsqliteCache)) {
    run(`tar -xzf "${bsqliteCache}" -C "${extractDir}"`);
    const nodePossible = [
      path.join(extractDir, "build", "Release", "better_sqlite3.node"),
      path.join(extractDir, "Release", "better_sqlite3.node"),
      path.join(extractDir, "better_sqlite3.node"),
    ];
    let found = false;
    for (const p of nodePossible) {
      if (existsSync(p)) {
        await copyFile(p, path.join(distDir, "better_sqlite3.node"));
        found = true;
        console.log(`✅ better_sqlite3.node extracted from tarball`);
        break;
      }
    }
    if (!found) throw new Error("Could not find better_sqlite3.node in archive.");
  } else {
    throw new Error("better_sqlite3.node download failed and no fallback available.");
  }

  // ── 7. Copy frontend ───────────────────────────────────────────────────────
  console.log("\n📂 Copying frontend assets...");
  run(`cp -r "${frontendSrc}" "${path.join(distDir, "public")}"`);

  // ── 7b. Create Launch.bat ──────────────────────────────────────────────────
  // Simple batch file that starts VexonStudio.exe (node.exe) with app.cjs.
  // Using a .bat avoids the MUI_FINISHPAGE_RUN_PARAMETERS NSIS issue,
  // and shortcuts pointing here work cleanly on Windows.
  await writeFile(path.join(distDir, "Launch.bat"), [
    "@echo off",
    `cd /d "%~dp0"`,
    `start "Vexon Studio" /MIN "%~dp0VexonStudio.exe" "%~dp0app.cjs"`,
  ].join("\r\n"));

  // ── 8. Write NSIS installer script ────────────────────────────────────────
  console.log("\n📝 Writing NSIS installer script...");
  const nsiScript = `
; ============================================================
; Vexon Studio Management System — NSIS Installer Script
; ============================================================
!include "MUI2.nsh"

Name "Vexon Studio Management System"
OutFile "VexonStudio-Setup.exe"
InstallDir "$PROGRAMFILES64\\Vexon Studio"
InstallDirRegKey HKLM "Software\\VexonStudio" "InstallDir"
RequestExecutionLevel admin
SetCompressor /SOLID lzma

; ── MUI Settings ─────────────────────────────────────────────
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Welcome to Vexon Studio v2.0 Setup"
!define MUI_WELCOMEPAGE_TEXT "This wizard will install Vexon Studio Management System on your computer.$\\r$\\n$\\r$\\nVexon Studio is an offline-first, professional management system for Vexon Photography. All data is stored locally — no internet required.$\\r$\\n$\\r$\\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\\Launch.bat"
!define MUI_FINISHPAGE_RUN_TEXT "Launch Vexon Studio now"
!define MUI_FINISHPAGE_TITLE "Installation Complete"
!define MUI_FINISHPAGE_TEXT "Vexon Studio has been installed successfully.$\\r$\\n$\\r$\\nYour data will be stored in:%APPDATA%\\\\VexonStudio\\\\$\\r$\\n$\\r$\\nClick Finish."

; ── Pages ─────────────────────────────────────────────────────
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

; ── Version info ───────────────────────────────────────────────
VIProductVersion "2.0.0.0"
VIAddVersionKey "ProductName" "Vexon Studio Management System"
VIAddVersionKey "CompanyName" "Vexon Studios"
VIAddVersionKey "FileDescription" "Vexon Studio Management System Installer"
VIAddVersionKey "FileVersion" "2.0.0"
VIAddVersionKey "ProductVersion" "2.0.0"
VIAddVersionKey "LegalCopyright" "2025 Vexon Studios"

; ── Main install section ───────────────────────────────────────
Section "Vexon Studio" SecMain
  SectionIn RO

  SetOutPath "$INSTDIR"
  File "VexonStudio.exe"
  File "app.cjs"
  File "better_sqlite3.node"
  File "Launch.bat"

  SetOutPath "$INSTDIR\\node_modules\\bindings"
  File "node_modules\\bindings\\package.json"
  File "node_modules\\bindings\\index.js"

  SetOutPath "$INSTDIR\\public"
  File /r "public\\*"

  SetOutPath "$INSTDIR"

  WriteUninstaller "$INSTDIR\\Uninstall.exe"

  ; Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\\Vexon Studio"
  CreateShortcut "$SMPROGRAMS\\Vexon Studio\\Vexon Studio.lnk" \\
    "$INSTDIR\\Launch.bat" "" \\
    "$INSTDIR\\VexonStudio.exe" 0 SW_SHOWMINIMIZED "" "Vexon Studio Management System"
  CreateShortcut "$SMPROGRAMS\\Vexon Studio\\Uninstall Vexon Studio.lnk" \\
    "$INSTDIR\\Uninstall.exe"

  ; Desktop shortcut
  CreateShortcut "$DESKTOP\\Vexon Studio.lnk" \\
    "$INSTDIR\\Launch.bat" "" \\
    "$INSTDIR\\VexonStudio.exe" 0 SW_SHOWMINIMIZED "" "Vexon Studio Management System"

  ; Registry — Add/Remove Programs
  WriteRegStr  HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "DisplayName"     "Vexon Studio Management System"
  WriteRegStr  HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "UninstallString" '"$INSTDIR\\Uninstall.exe"'
  WriteRegStr  HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "DisplayVersion"  "2.0.0"
  WriteRegStr  HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "Publisher"       "Vexon Studios"
  WriteRegStr  HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "DisplayIcon"     "$INSTDIR\\VexonStudio.exe"
  WriteRegDWORD HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "NoModify" 1
  WriteRegDWORD HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio" \\
    "NoRepair" 1
  WriteRegStr HKLM "Software\\VexonStudio" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "Software\\VexonStudio" "Version"    "2.0.0"
SectionEnd

; ── Uninstall section ──────────────────────────────────────────
Section "Uninstall"
  Delete "$INSTDIR\\VexonStudio.exe"
  Delete "$INSTDIR\\app.cjs"
  Delete "$INSTDIR\\better_sqlite3.node"
  Delete "$INSTDIR\\Uninstall.exe"
  RMDir /r "$INSTDIR\\node_modules"
  RMDir /r "$INSTDIR\\public"
  RMDir "$INSTDIR"

  Delete "$DESKTOP\\Vexon Studio.lnk"
  Delete "$SMPROGRAMS\\Vexon Studio\\*.*"
  RMDir  "$SMPROGRAMS\\Vexon Studio"

  DeleteRegKey HKLM "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VexonStudio"
  DeleteRegKey HKLM "Software\\VexonStudio"
SectionEnd
`;

  await writeFile(path.join(distDir, "vexon-installer.nsi"), nsiScript);

  // ── 9. Compile NSIS installer ──────────────────────────────────────────────
  if (existsSync(nsisExe)) {
    console.log("\n🏗️  Compiling NSIS installer...");
    run(`"${nsisExe}" vexon-installer.nsi`, { cwd: distDir });
    console.log("\n✅ NSIS installer compiled: dist/VexonStudio-Setup.exe");
  } else {
    console.warn("\n⚠️  makensis not found — skipping NSIS compilation.");
  }

  // ── 10. Create downloadable ZIP ────────────────────────────────────────────
  console.log("\n🗜️  Creating download ZIP...");
  run(`zip -r "VexonStudio-Setup.zip" VexonStudio-Setup.exe`, { cwd: distDir });

  const setupBytes = existsSync(path.join(distDir, "VexonStudio-Setup.exe"))
    ? Math.round(readFileSync(path.join(distDir, "VexonStudio-Setup.exe")).length / 1048576) + "MB"
    : "?";

  console.log(`
╔══════════════════════════════════════════════════════════════╗
║  ✅ BUILD COMPLETE — Vexon Studio v2.0 (SQLite Offline)     ║
╠══════════════════════════════════════════════════════════════╣
║  Strategy: node.exe + app.cjs + bindings shim (NO SEA)      ║
║  Installer: VexonStudio-Setup.exe (${setupBytes.padEnd(27)})║
║                                                              ║
║  Install layout:                                             ║
║    VexonStudio.exe        (node.exe renamed)                 ║
║    app.cjs                (bundled server)                   ║
║    better_sqlite3.node    (Windows SQLite driver)            ║
║    node_modules/bindings/ (custom shim)                      ║
║    public/                (frontend)                         ║
╚══════════════════════════════════════════════════════════════╝
`);
}

main().catch((err) => {
  console.error("\n❌ Build failed:", err.message);
  process.exit(1);
});
