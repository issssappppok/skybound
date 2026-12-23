// Skybound as a desktop app: one window around the same page the browser version uses. Works without a network.
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, screen, session } = require('electron'); const path = require('path'), fs = require('fs');
const MAC = process.platform === 'darwin', URL0 = 'app://skybound/index.html', smoke = (process.argv.find(a => a.startsWith('--smoke=')) || '').slice(8), hidden = !!smoke && !!process.env.SMOKE_HIDDEN;
app.setName('Skybound'); app.commandLine.appendSwitch('force_high_performance_gpu'); // no address is ever looked up, so neither the game nor the engine under it can reach the internet
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND'); app.commandLine.appendSwitch('no-proxy-server'); if (smoke) app.setPath('userData', path.join(path.resolve(smoke), 'profile'));
// an own address instead of file://, so saved flights and settings stay in one place wherever the app is installed
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } }]);
const CSP = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'";
const page = req => new URL(req.url).pathname === '/index.html' ? new Response(fs.readFileSync(path.join(__dirname, 'index.html')), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, 'cache-control': 'no-store' } }) : new Response('', { status: 404 });

let win = null, crashes = 0; const memo = () => path.join(app.getPath('userData'), 'window.json');
const recall = () => { try { const s = JSON.parse(fs.readFileSync(memo(), 'utf8')); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
const note = () => { if (!win || win.isDestroyed() || smoke) return; try { fs.writeFileSync(memo(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized(), full: win.isFullScreen() })); } catch { } };
const full = on => { if (win && win.isFullScreen() !== on) win.setFullScreen(on); };

function open() {
  const s = recall(), wa = screen.getPrimaryDisplay().workArea; const seen = Number.isFinite(s.x) && Number.isFinite(s.y) && s.width >= 640 && s.height >= 400 && screen.getAllDisplays().some(({ workArea: d }) => s.x < d.x + d.width - 80 && s.x + s.width > d.x + 80 && s.y >= d.y - 10 && s.y < d.y + d.height - 60);
  const box = seen ? { x: s.x, y: s.y, width: s.width, height: s.height } : { width: Math.min(wa.width, 1600, Math.round(wa.width * 0.9)), height: Math.min(wa.height, 960, Math.round(wa.height * 0.9)) };
  win = new BrowserWindow({ ...box, ...(smoke ? { width: 1280, height: 720 } : {}), minWidth: 640, minHeight: 400, show: false, title: 'Skybound', backgroundColor: '#101214', autoHideMenuBar: true, ...(MAC ? {} : { icon: path.join(__dirname, 'icon.png') }), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: !hidden, devTools: !app.isPackaged } });
  if (s.max && !smoke) win.maximize(); if (s.full && !smoke) win.setFullScreen(true); if (!hidden) win.once('ready-to-show', () => win.show()); win.on('page-title-updated', e => e.preventDefault());
  let t = 0; for (const e of ['resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) win.on(e, () => { clearTimeout(t); t = setTimeout(note, 400); }); for (const e of ['enter-full-screen', 'leave-full-screen']) win.on(e, () => win.webContents.send('full', win.isFullScreen())); win.on('close', note); win.on('closed', () => { win = null; });
  const wc = win.webContents; wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-navigate', (e, u) => { if (u !== URL0) e.preventDefault(); });
  wc.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && !MAC && (k.key === 'F11' || k.key === 'Enter' && k.alt)) { e.preventDefault(); full(!win.isFullScreen()); } });
  // the page writes the flight down as it goes, so after a crash of the page it comes back where it was
  wc.on('render-process-gone', (e, d) => { console.error('page process ended:', d.reason); if (d.reason !== 'clean-exit' && ++crashes < 4 && win) wc.reload(); }); win.loadURL(URL0); if (smoke) require('./smoke.cjs')(win, path.resolve(smoke));
}

ipcMain.on('app', (e, what, v) => { if (!win || e.sender !== win.webContents) return; if (what === 'quit') app.quit(); else if (what === 'full') full(!!v); }); ipcMain.on('state', e => { e.returnValue = { version: app.getVersion(), platform: process.platform, full: !!win?.isFullScreen() }; });
// photos and career files: the system's own dialog decides where. 1 saved, 0 cancelled, 2 failed
ipcMain.handle('save', async (e, name, bytes) => { if (!win || e.sender !== win.webContents || !(bytes instanceof Uint8Array)) return 2; const file = path.basename(String(name)).replace(/[^\w. -]/g, '_') || 'skybound.txt', r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath(/\.png$/i.test(file) ? 'pictures' : 'documents'), file) }); if (r.canceled || !r.filePath) return 0; try { await fs.promises.writeFile(r.filePath, bytes); return 1; } catch (x) { console.error(x); return 2; } });
Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' }]) : null); app.setAboutPanelOptions({ applicationName: 'Skybound', applicationVersion: app.getVersion(), version: '', copyright: 'Flight simulator' });
if (!smoke && !app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit()); app.on('activate', () => { if (!win && app.isReady()) open(); });
  app.whenReady().then(() => { const s = session.defaultSession, may = new Set(['fullscreen', 'screen-wake-lock', 'pointerLock', 'keyboardLock']); s.setSpellCheckerEnabled(false); /* it would fetch dictionaries from the internet */ s.protocol.handle('app', page); s.setPermissionRequestHandler((w, p, cb) => cb(may.has(p))); s.setPermissionCheckHandler((w, p) => may.has(p)); open(); });
}
