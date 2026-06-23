import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("electronAPI", {
  platform: process.platform,
  version: process.env.npm_package_version || "1.0.0",
  isElectron: true,
  printHtml: (html: string): Promise<void> => ipcRenderer.invoke("print:html", html),
  windowControls: {
    minimize: () => ipcRenderer.invoke("window:minimize"),
    maximize: () => ipcRenderer.invoke("window:maximize"),
    close: () => ipcRenderer.invoke("window:close"),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke("window:isMaximized"),
    onMaximizeChange: (cb: (isMaximized: boolean) => void) => {
      ipcRenderer.on("window:maximized", () => cb(true));
      ipcRenderer.on("window:unmaximized", () => cb(false));
      return () => {
        ipcRenderer.removeAllListeners("window:maximized");
        ipcRenderer.removeAllListeners("window:unmaximized");
      };
    },
  },
});
