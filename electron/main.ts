import path from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  screen,
  shell,
  utilityProcess,
  type UtilityProcess,
} from 'electron';
import { loadBounds, saveBounds, sanitizeBounds, MIN_SIZE } from './bounds.js';
import { isSameAppPage, safeExternalUrl } from './external.js';
import { installContextMenu, installMenu } from './menu.js';

// Spec-pinned config dir: ~/Library/Application Support/japanese-learning-app
// (must precede requestSingleInstanceLock, which keys its lock on userData).
app.setPath('userData', path.join(app.getPath('appData'), 'japanese-learning-app'));

const ROOT = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..');
const SERVER_PATH = path.join(__dirname, 'server.cjs');
const READY_TIMEOUT_MS = 20_000;
// At most one automatic restart per cooldown window: a server that keeps dying
// right after coming up gets the diagnostic screen, not a restart loop, while
// a crash hours later still recovers silently.
const RESTART_COOLDOWN_MS = 60_000;

let win: BrowserWindow | null = null;
let child: UtilityProcess | null = null;
let quitting = false;
let lastAutoRestart = 0;
let stderrTail: string[] = [];

/** The child was killed by us (retry, quit, timeout); whoever awaited it must go quiet. */
class Superseded extends Error {}

function serverEnv(): Record<string, string> {
  return {
    ...process.env,
    APP_DATA_DIR: app.getPath('userData'),
    GRAMMAR_FALLBACK_PATH: path.join(ROOT, 'grammar-data'),
    DICT_FALLBACK_PATH: path.join(ROOT, 'dict-data', 'reference.db'),
    WEB_DIST: path.join(ROOT, 'web/dist'),
  } as Record<string, string>;
}

function canAutoRestart(): boolean {
  return Date.now() - lastAutoRestart > RESTART_COOLDOWN_MS;
}

/** Fork the server; settles exactly once: the port on ready, an error otherwise. */
function startServer(): Promise<number> {
  return new Promise((resolve, reject) => {
    stderrTail = [];
    const c = utilityProcess.fork(SERVER_PATH, [], {
      stdio: 'pipe',
      env: serverEnv(),
      execArgv: ['--no-warnings=ExperimentalWarning'], // node:sqlite is stable enough; keep stderr clean
    });
    child = c;
    c.stderr?.on('data', (d: Buffer) => {
      stderrTail = [...stderrTail, d.toString()].slice(-30);
      process.stderr.write(d);
    });
    c.stdout?.on('data', (d: Buffer) => process.stdout.write(d));

    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    timer = setTimeout(() => {
      settle(() =>
        reject(new Error(`server not ready after ${READY_TIMEOUT_MS / 1000}s\n${stderrTail.join('')}`)),
      );
      if (child === c) {
        child = null; // a hung child is abandoned, not restarted when it finally exits
        c.kill();
      }
    }, READY_TIMEOUT_MS);

    c.on('message', (msg: { type?: string; port?: number }) => {
      if (msg?.type === 'ready' && typeof msg.port === 'number') {
        const port = msg.port;
        settle(() => resolve(port));
      }
    });

    c.on('exit', (code) => {
      if (child !== c || quitting) {
        settle(() => reject(new Superseded()));
        return;
      }
      if (!settled) {
        settle(() => reject(new Error(`server exited (${code}) before ready\n${stderrTail.join('')}`)));
        return;
      }
      child = null;
      onServerCrash(code);
    });
  });
}

function onServerCrash(code: number): void {
  if (canAutoRestart()) {
    lastAutoRestart = Date.now();
    console.warn(`[shell] server exited (${code}) — restarting`);
    void boot();
  } else {
    showDiagnostic(`server exited with code ${code}\n${stderrTail.join('')}`);
  }
}

function createWindow(): BrowserWindow {
  const boundsFile = path.join(app.getPath('userData'), 'window.json');
  const w = new BrowserWindow({
    ...sanitizeBounds(loadBounds(boundsFile), screen.getAllDisplays().map((d) => d.workArea)),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false, // shown once the UI (or the diagnostic page) has loaded
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 19, y: 19 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
    },
  });
  installContextMenu(w);
  let saveTimer: NodeJS.Timeout | undefined;
  const save = () => {
    clearTimeout(saveTimer);
    if (!w.isDestroyed()) saveBounds(boundsFile, w.getNormalBounds());
  };
  const saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  };
  w.on('resize', saveSoon);
  w.on('move', saveSoon);
  // Links the page tries to open in a new window go to the allowlist, never into the app.
  w.webContents.setWindowOpenHandler(({ url }) => {
    const safe = safeExternalUrl(url);
    if (safe) shell.openExternal(safe).catch(() => {});
    return { action: 'deny' };
  });
  // The window shows the app and nothing else: a dropped file, another site or a link never
  // replaces it (the preload's bridge would go with it). A reload of the app's own page is allowed.
  w.webContents.on('will-navigate', (e) => {
    if (!isSameAppPage(w.webContents.getURL(), e.url)) e.preventDefault();
  });
  // Red button hides (Claude Desktop pattern); App menu Quit really quits.
  w.on('close', (e) => {
    save();
    if (!quitting) {
      e.preventDefault();
      w.hide();
    }
  });
  return w;
}

function showDiagnostic(message: string): void {
  win ??= createWindow();
  // diag.html is copied into dist-electron by build:shell, next to main.cjs
  void win.loadFile(path.join(__dirname, 'diag.html'), {
    query: { err: message.slice(0, 4000) },
  });
  win.show();
}

async function boot(): Promise<void> {
  try {
    const port = await startServer();
    const firstWindow = win === null;
    win ??= createWindow();
    await win.loadURL(`http://127.0.0.1:${port}`);
    // A window the user hid stays hidden across a silent server restart.
    if (firstWindow) win.show();
  } catch (err) {
    if (err instanceof Superseded || quitting) return;
    if (canAutoRestart()) {
      lastAutoRestart = Date.now();
      console.warn(`[shell] server failed to start — retrying once\n${String(err)}`);
      return boot();
    }
    showDiagnostic(String(err instanceof Error ? err.message : err));
  }
}

if (!app.requestSingleInstanceLock()) {
  // Another copy is already running (and has its own server); hand off to it.
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      win.show();
      win.focus();
    }
  });

  ipcMain.on('diag-retry', () => {
    lastAutoRestart = 0; // a manual retry gets a fresh automatic-restart budget
    const old = child;
    child = null;
    old?.kill();
    void boot();
  });

  // The page is untrusted: the allowlist is enforced here, whatever the preload does.
  ipcMain.on('open-external', (_e, url: unknown) => {
    const safe = typeof url === 'string' ? safeExternalUrl(url) : null;
    if (safe) shell.openExternal(safe).catch(() => {});
  });

  ipcMain.on('set-appearance', (_e, mode: unknown) => {
    if (mode === 'system' || mode === 'light' || mode === 'dark') nativeTheme.themeSource = mode;
  });

  app.on('before-quit', () => {
    quitting = true;
    child?.kill();
  });

  app.on('activate', () => {
    win?.show();
  });

  app.on('window-all-closed', () => {
    /* keep running — lifecycle is hide, not quit */
  });

  void app.whenReady().then(() => {
    installMenu(() => win);
    return boot();
  });
}
