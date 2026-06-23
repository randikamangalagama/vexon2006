import { build } from "esbuild";
import { rm, mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "dist");

async function main() {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  const common = {
    platform: "node",
    bundle: true,
    logLevel: "info",
    // node:sqlite is built-in, electron is external
    external: ["electron"],
  };

  console.log("\n→ Building main process...");
  await build({
    ...common,
    entryPoints: [path.join(__dirname, "src/main.ts")],
    format: "cjs",
    outfile: path.join(distDir, "main.cjs"),
    sourcemap: true,
  });

  console.log("\n→ Building preload...");
  await build({
    ...common,
    entryPoints: [path.join(__dirname, "src/preload.ts")],
    format: "cjs",
    outfile: path.join(distDir, "preload.cjs"),
  });

  console.log("\n→ Building server...");
  await build({
    ...common,
    entryPoints: [path.join(__dirname, "src/server.ts")],
    format: "cjs",
    outfile: path.join(distDir, "server.cjs"),
    sourcemap: true,
    // node:sqlite is a built-in — do NOT bundle it
    external: ["electron", "node:sqlite"],
  });

  console.log("\n✓ Build complete. Output:");
  const { readdirSync, statSync } = await import("fs");
  for (const f of readdirSync(distDir)) {
    const size = (statSync(path.join(distDir, f)).size / 1024).toFixed(1);
    console.log(`  dist/${f}  (${size} KB)`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
