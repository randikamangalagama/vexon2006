/**
 * Cross-environment print utility.
 * - In Electron: delegates to IPC → temp file → native print dialog (reliable, no popup blocker issues)
 * - In browser: uses blob: URL (avoids document.write + popup issues)
 */
export async function printHtml(html: string, downloadFilename = "vexon-report.html"): Promise<void> {
  const api = (window as any).electronAPI as { printHtml?: (html: string) => Promise<void> } | undefined;
  if (api?.printHtml) {
    await api.printHtml(html);
    return;
  }

  // Browser fallback: create blob URL and open it
  const blob = new Blob([html], { type: "text/html" });
  const url  = URL.createObjectURL(blob);
  const w    = window.open(url, "_blank", "width=950,height=750");
  if (!w) {
    // Popup blocked: download instead
    const a = document.createElement("a");
    a.href     = url;
    a.download = downloadFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
