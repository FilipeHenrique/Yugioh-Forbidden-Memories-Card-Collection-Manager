/**
 * Expõe para a página só o necessário (Configurações e scan de Melhores lojas)
 * (contrato em web/src/desktop.ts). Nada de Node na página.
 */
import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("fmDesktop", {
  getInfo: () => ipcRenderer.invoke("fm:get-info"),
  test: (form: unknown) => ipcRenderer.invoke("fm:test", form),
  save: (form: unknown) => ipcRenderer.invoke("fm:save", form),
  openDataFolder: () => ipcRenderer.invoke("fm:open-data-folder"),
  marketScan: (script: string) => ipcRenderer.invoke("fm:market-scan", script),
  cancelMarketScan: () => ipcRenderer.invoke("fm:market-cancel"),
  pauseMarketScan: (paused: boolean) => ipcRenderer.invoke("fm:market-pause", paused),
  onMarketCheckpoint: (cb: (s: unknown) => void) => {
    const fn = (_e: unknown, s: unknown) => cb(s);
    ipcRenderer.on("fm:market-checkpoint", fn);
    return () => {
      ipcRenderer.removeListener("fm:market-checkpoint", fn);
    };
  },
  onMarketProgress: (cb: (p: unknown) => void) => {
    const fn = (_e: unknown, p: unknown) => cb(p);
    ipcRenderer.on("fm:market-progress", fn);
    return () => {
      ipcRenderer.removeListener("fm:market-progress", fn);
    };
  },
});
