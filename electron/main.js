// Ciudad Libre - envoltorio de escritorio (Electron)
//   CiudadLibre.exe            -> juego
//   CiudadLibre.exe --server   -> servidor dedicado (ventana pequena con el registro)
const { app, BrowserWindow, protocol, net, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { startServer, localIPs } = require('./server');

const GAME_DIR = path.join(__dirname, 'game');
const DEDICATED = process.argv.includes('--server');
const PORT_ARG = +(process.argv.find(a => a.startsWith('--port=')) || '').slice(7) || 7777;
let win = null, hosted = null;

// Una sola instancia del juego: si ya está abierto, se trae al frente en vez de abrir otro
if (!DEDICATED) {
  if (!app.requestSingleInstanceLock()) { app.quit(); }
  else app.on('second-instance', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.setFullScreen(true); win.focus(); });
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

process.on('uncaughtException', e => logFile('ERROR no capturado: ' + (e && e.stack || e)));
function logFile(msg) {
  try { fs.appendFileSync(path.join(app.getPath('userData'), DEDICATED ? 'servidor.log' : 'ciudadlibre.log'), new Date().toISOString() + ' ' + msg + '\n'); } catch (e) { }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 900, show: false, backgroundColor: '#05070b', title: 'Ciudad Libre',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  win.removeMenu();
  win.once('ready-to-show', () => { win.setFullScreen(true); win.show(); win.focus(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // Avisar al juego cuando la ventana se oculta/minimiza (pausa + silencio)
  const vis = (v) => { if (!win.isDestroyed()) win.webContents.send('visibility', v); };
  win.on('minimize', () => vis(false)); win.on('hide', () => vis(false));
  win.on('restore', () => vis(true)); win.on('show', () => vis(true));
  win.on('blur', () => vis(false)); win.on('focus', () => vis(true));
  win.webContents.on('render-process-gone', (e, d) => { logFile('render-process-gone ' + d.reason); if (d.reason !== 'clean-exit') win.reload(); });
  win.webContents.on('console-message', (e) => { if (e.level === 'error') logFile('console ' + e.message); });
  win.on('closed', () => { win = null; if (hosted) hosted.close(); app.quit(); });
  win.loadURL('app://game/index.html');
  if (process.env.CL_SELFTEST) selfTest(win, process.env.CL_SELFTEST);
}

// ventana del servidor dedicado
function createServerWindow() {
  const sw = new BrowserWindow({ width: 620, height: 420, backgroundColor: '#0d1118', title: 'Servidor de Ciudad Libre', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true } });
  sw.removeMenu();
  const html = `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;font:14px Segoe UI;color:#dfe6ee;background:#0d1118"><div style="padding:16px 18px"><h2 style="margin:0 0 6px;color:#ffb12b">Servidor de Ciudad Libre</h2><div id=s>Iniciando…</div><pre id=l style="background:#05070b;padding:10px;height:270px;overflow:auto;border-radius:8px;margin-top:10px"></pre></div></body>`;
  sw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const out = (m) => { logFile(m); if (!sw.isDestroyed()) sw.webContents.executeJavaScript(`(()=>{const l=document.getElementById('l');l.textContent+=${JSON.stringify(new Date().toLocaleTimeString() + '  ' + m + '\n')};l.scrollTop=1e9})()`).catch(() => { }); };
  sw.webContents.once('did-finish-load', () => {
    startServer(PORT_ARG, out).then(s => { hosted = s; const st = `Puerto ${s.port} · IP local: ${s.ips.join(', ') || '—'} · cerrá esta ventana para apagarlo`; sw.webContents.executeJavaScript(`document.getElementById('s').textContent=${JSON.stringify(st)}`); })
      .catch(e => out('No se pudo abrir el puerto ' + PORT_ARG + ': ' + e.message));
  });
  sw.on('closed', () => { logFile('Ventana del servidor cerrada'); if (hosted) hosted.close(); app.quit(); });
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(GAME_DIR, rel));
    if (!file.startsWith(GAME_DIR)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.on('quit', () => app.quit());
  // crear / cerrar servidor desde el menu del juego
  ipcMain.handle('host', async (e, port) => {
    if (hosted) return { ok: true, port: hosted.port, ips: localIPs() };
    try { hosted = await startServer(port || 7777, m => logFile('[servidor] ' + m)); return { ok: true, port: hosted.port, ips: hosted.ips }; }
    catch (err) { return { ok: false, error: err.code === 'EADDRINUSE' ? 'El puerto ya está en uso (¿hay otro servidor abierto?)' : err.message }; }
  });
  ipcMain.handle('unhost', async () => { if (hosted) { hosted.close(); hosted = null; } return true; });
  app.on('child-process-gone', (e, d) => logFile('child-process-gone ' + d.type + ' ' + d.reason));
  if (DEDICATED) createServerWindow(); else createWindow();
});

app.on('window-all-closed', () => app.quit());

// Autotest para desarrollo: CL_SELFTEST=<carpeta> -> guarda log + captura y cierra
function selfTest(win, outDir) {
  const log = [];
  win.webContents.on('console-message', (e) => log.push(`[${e.level}] ${e.message}`));
  win.webContents.on('did-finish-load', () => setTimeout(async () => {
    try {
      const r = await win.webContents.executeJavaScript(`(async()=>{document.getElementById('play').click();const g=window.__g;const out={};const R=g.renderer;for(const q of ['actual']){await new Promise(r=>setTimeout(r,4000));R.info.autoReset=false;R.info.reset();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));out[q]={fps:document.getElementById('fps').textContent,calls:R.info.render.calls,tris:R.info.render.triangles};R.info.autoReset=true;}out.peds=g.peds.length;out.cars=g.cars.length;return out})()`);
      log.push('RESULT ' + JSON.stringify(r));
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(outDir, 'shot.png'), img.toPNG());
    } catch (err) { log.push('ERROR ' + err); }
    fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n'));
    app.quit();
  }, 3000));
}
