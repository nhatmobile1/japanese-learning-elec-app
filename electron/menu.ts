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
        { label: 'All', accelerator: 'Cmd+1', click: send('view:all') },
        { label: 'Vocab', accelerator: 'Cmd+2', click: send('view:vocab') },
        { label: 'Grammar', accelerator: 'Cmd+3', click: send('view:grammar') },
        { label: 'Sentences', accelerator: 'Cmd+4', click: send('view:sentence') },
        { type: 'separator' },
        { label: 'Focus Search', accelerator: 'Cmd+F', click: send('focus-search') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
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
