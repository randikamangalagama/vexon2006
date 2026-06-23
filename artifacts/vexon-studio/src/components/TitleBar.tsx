import { useEffect, useState, useCallback } from "react";
import { Minus, X, Maximize2, Minimize2 } from "lucide-react";

export function isElectron(): boolean {
  return typeof window !== "undefined" && !!(window as any).electronAPI?.isElectron;
}

export function isTauri(): boolean {
  return isElectron();
}

export function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const electron = typeof window !== "undefined" ? (window as any).electronAPI : null;

  const checkMaximized = useCallback(async () => {
    if (!electron?.windowControls) return;
    try {
      const maximized = await electron.windowControls.isMaximized();
      setIsMaximized(maximized);
    } catch { /* not in Electron */ }
  }, [electron]);

  useEffect(() => {
    if (!electron?.windowControls) return;
    setIsLoaded(true);
    checkMaximized();

    const unlisten = electron.windowControls.onMaximizeChange((maximized: boolean) => {
      setIsMaximized(maximized);
    });

    return () => { try { unlisten?.(); } catch { /* ignore */ } };
  }, [checkMaximized, electron]);

  function minimize() {
    electron?.windowControls?.minimize();
  }

  function toggleMaximize() {
    electron?.windowControls?.maximize();
    setTimeout(checkMaximized, 100);
  }

  function close() {
    electron?.windowControls?.close();
  }

  if (!isLoaded) return null;

  return (
    <div
      className="h-9 flex items-center justify-between bg-[#070707] border-b border-white/5 select-none shrink-0 z-50"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
    >
      <div
        className="flex items-center gap-3 pl-4 pointer-events-none"
        style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
      >
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-[#2563eb] shadow-[0_0_6px_#2563eb]" />
          <span className="text-[13px] font-light tracking-tight text-white/90 leading-none">
            vexon studi<span className="text-[#2563eb]">o</span>s
          </span>
        </div>
        <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-white/20 leading-none mt-px">
          Management System
        </span>
      </div>

      <div
        className="flex items-stretch h-full"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        <button
          onClick={minimize}
          title="Minimize"
          className="h-full w-12 flex items-center justify-center text-white/30 hover:text-white/80 hover:bg-white/6 transition-all duration-150"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={toggleMaximize}
          title={isMaximized ? "Restore" : "Maximize"}
          className="h-full w-12 flex items-center justify-center text-white/30 hover:text-white/80 hover:bg-white/6 transition-all duration-150"
        >
          {isMaximized ? (
            <Minimize2 className="w-3 h-3" />
          ) : (
            <Maximize2 className="w-3 h-3" />
          )}
        </button>

        <button
          onClick={close}
          title="Close"
          className="h-full w-12 flex items-center justify-center text-white/30 hover:text-white hover:bg-red-600/80 transition-all duration-150"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
