import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('desktop', {
  onMenuAction: (cb: (id: string) => void) => {
    ipcRenderer.on('menu-action', (_e, id: string) => cb(id));
  },
  openExternal: (url: string) => ipcRenderer.send('open-external', url),
  setAppearance: (mode: 'system' | 'light' | 'dark') => ipcRenderer.send('set-appearance', mode),
  retry: () => ipcRenderer.send('diag-retry'),
});
