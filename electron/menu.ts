import { app, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

export function installMenu(getWin: () => BrowserWindow | null): void {
  const send = (id: string) => () => getWin()?.webContents.send('menu-action', id);
  const menu = Menu.buildFromTemplate([
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: 'Settings…',
          accelerator: 'Cmd+,',
          click: send('toggle-settings'),
        },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'quit' },
      ],
    },
    { role: 'editMenu' }, // full Edit roles: copy/paste/select-all — IME needs these
    {
      label: 'View',
      submenu: [
        { label: 'All', accelerator: 'Cmd+1', click: send('section:all') },
        { label: 'Vocabulary', accelerator: 'Cmd+2', click: send('section:vocab') },
        { label: 'Grammar Notes', accelerator: 'Cmd+3', click: send('section:grammar') },
        { label: 'Sentences', accelerator: 'Cmd+4', click: send('section:sentence') },
        { label: 'Grammar Guide', accelerator: 'Cmd+5', click: send('section:guide') },
        { type: 'separator' },
        { label: 'Show/Hide Sidebar', accelerator: 'Ctrl+Cmd+S', click: send('toggle-sidebar') },
        { label: 'Search', accelerator: 'Cmd+F', click: send('focus-search') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' } as const]),
      ],
    },
    {
      label: 'Go',
      submenu: [
        { label: 'Back', accelerator: 'Cmd+[', click: send('nav:back') },
        { label: 'Forward', accelerator: 'Cmd+]', click: send('nav:forward') },
      ],
    },
    {
      label: 'Word',
      submenu: [
        { label: 'Look Up on Jisho', accelerator: 'Shift+Cmd+J', click: send('word:jisho') },
        { label: 'Open in Obsidian', accelerator: 'Shift+Cmd+O', click: send('word:obsidian') },
      ],
    },
    { role: 'windowMenu' }, // minimize, zoom, close(⌘W → our hide handler)
  ]);
  Menu.setApplicationMenu(menu);
}

/**
 * Right-click menu. Electron shows none by default. Text fields get the full
 * edit set (each item greys out when it can't apply); selected text elsewhere
 * gets Copy; anything else shows nothing.
 */
export function installContextMenu(win: BrowserWindow): void {
  win.webContents.on('context-menu', (_e, params) => {
    const { isEditable, selectionText, editFlags } = params;
    let template: MenuItemConstructorOptions[];
    if (isEditable) {
      template = [
        { role: 'undo', enabled: editFlags.canUndo },
        { role: 'redo', enabled: editFlags.canRedo },
        { type: 'separator' },
        { role: 'cut', enabled: editFlags.canCut },
        { role: 'copy', enabled: editFlags.canCopy },
        { role: 'paste', enabled: editFlags.canPaste },
        { type: 'separator' },
        { role: 'selectAll', enabled: editFlags.canSelectAll },
      ];
    } else if (selectionText.trim()) {
      template = [{ role: 'copy', enabled: editFlags.canCopy }];
    } else {
      return;
    }
    Menu.buildFromTemplate(template).popup({ window: win });
  });
}
