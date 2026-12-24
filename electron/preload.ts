import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('desktop', {
  /** Subscribes to menu-bar actions; returns the unsubscribe function. */
  onMenuAction: (cb: (id: string) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, id: string) => cb(id);
    ipcRenderer.on('menu-action', listener);
    return () => {
      ipcRenderer.removeListener('menu-action', listener);
    };
  },
  openExternal: (url: string) => ipcRenderer.send('open-external', url),
  setAppearance: (mode: 'system' | 'light' | 'dark') => ipcRenderer.send('set-appearance', mode),
  retry: () => ipcRenderer.send('diag-retry'),
});
