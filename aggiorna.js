// Aggiornamento dalle release di GitHub: controlla se ce n'è una nuova e, nell'app installata, scarica l'installer e lo applica.
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { constants, readFileSync } from 'node:fs';
import { access, copyFile, mkdtemp, open, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const QUI = path.dirname(fileURLToPath(import.meta.url)), PREFISSO = 'etichettando-agg-', ORA = 3600e3;
const RELEASE = 'https://api.github.com/repos/giacomograzia/etichettando/releases/latest'; // le pre-release sono escluse
const esegui = promisify(execFile);
const numeri = v => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '')?.slice(1).map(Number);
export function piuNuova(a, b) {
  const x = numeri(a), y = numeri(b); if (!x || !y) return false;
  const i = x.findIndex((n, i) => n !== y[i]); return i >= 0 && x[i] > y[i];
}
export function nomeFile(versione, sistema = process.platform, arch = process.arch) {
  if (sistema === 'win32') return `Etichettando-${versione}-windows.exe`;
  return sistema === 'darwin' ? `Etichettando-${versione}-mac-${arch === 'arm64' ? 'arm64' : 'intel'}.dmg` : '';
}

// primaDiUscire: attende che finisca la stampa in corso. L'indirizzo delle release si può cambiare per le prove.
export function creaAggiornamenti({ qui = QUI, porta = 8421, sistema = process.platform, installata = process.argv.includes('--installata'), indirizzo = process.env.ETICHETTANDO_RELEASE || RELEASE, primaDiUscire = async () => {}, applica } = {}) {
  let versione = ''; try { versione = JSON.parse(readFileSync(path.join(qui, 'package.json'), 'utf8')).version } catch {}
  const app = sistema === 'darwin' ? qui.match(/^(.+\.app)\/Contents\/Resources\/programma$/)?.[1] : null;
  const s = { nuova: null, fase: '', percento: 0, errore: false }; let scade = 0, controllo = null;

  // Un'app aperta dal .dmg o in una cartella protetta non può sostituirsi: resta il collegamento alla pagina.
  const automatico = async () => {
    if (sistema === 'win32') return installata;
    if (!app) return false;
    return Promise.all([app, path.dirname(app)].map(f => access(f, constants.W_OK))).then(() => true, () => false);
  };
  async function cerca() {
    try {
      const r = await fetch(indirizzo, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Etichettando' }, signal: AbortSignal.timeout(8000) });
      if (r.status === 404) { s.nuova = null; scade = Date.now() + 24 * ORA; return } // nessuna release definitiva
      if (!r.ok) throw new Error('GitHub ' + r.status);
      const j = await r.json(), v = String(j.tag_name).replace(/^v/, ''), f = j.assets?.find(a => a.name === nomeFile(v, sistema));
      s.nuova = !j.draft && !j.prerelease && piuNuova(v, versione) ? { versione: v, pagina: /^https:\/\/github\.com\//.test(j.html_url) ? j.html_url : '', url: f?.browser_download_url, byte: f?.size, sha256: /^sha256:([a-f0-9]{64})$/.exec(f?.digest)?.[1] } : null;
      scade = Date.now() + 24 * ORA;
    } catch { scade = Date.now() + ORA / 4 } // senza internet si riprova più tardi, senza avvisi
  }
  async function stato() {
    if (Date.now() > scade && !s.fase) await (controllo ??= cerca().finally(() => controllo = null));
    const n = s.nuova; return { versione, nuova: n && { versione: n.versione, pagina: n.pagina }, automatico: !!(n?.url && n.sha256) && await automatico(), fase: s.fase, percento: s.percento, errore: s.errore };
  }

  async function scarica({ url, byte, sha256 }, file) {
    const ferma = new AbortController(); let t; const attesa = () => { clearTimeout(t); t = setTimeout(() => ferma.abort(new Error('download fermo')), 30000) };
    const f = await open(file, 'wx', 0o600), h = createHash('sha256'); let n = 0;
    try {
      attesa(); const r = await fetch(url, { headers: { 'User-Agent': 'Etichettando' }, signal: ferma.signal }); if (!r.ok) throw new Error('download ' + r.status);
      for await (const p of r.body) { attesa(); if ((n += p.length) > byte) throw new Error('file troppo grande'); h.update(p); await f.write(p); s.percento = Math.floor(n / byte * 100) }
    } finally { clearTimeout(t); await f.close() }
    if (n !== byte || h.digest('hex') !== sha256) throw new Error('il file scaricato non corrisponde a quello pubblicato');
  }
  const stacca = (c, a) => new Promise((ok, no) => { const p = spawn(c, a, { detached: true, stdio: 'ignore', cwd: os.tmpdir() }); p.on('error', no).on('spawn', () => { p.unref(); ok() }) });

  // Mac: la nuova app viene copiata accanto alla vecchia e controllata; lo scambio lo fa uno script, a programma chiuso.
  async function applicaMac(file, cartella, v) {
    const disco = path.join(cartella, 'disco'), nuova = path.join(path.dirname(app), '.Etichettando-nuova.app'), script = path.join(cartella, 'aggiorna.sh');
    await rm(nuova, { recursive: true, force: true });
    try {
      await esegui('/usr/bin/hdiutil', ['attach', '-quiet', '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', disco, file]);
      try { await esegui('/usr/bin/ditto', [path.join(disco, 'Etichettando.app'), nuova]) } finally { await esegui('/usr/bin/hdiutil', ['detach', '-quiet', '-force', disco]).catch(() => {}) }
      await esegui('/usr/bin/codesign', ['--verify', '--deep', '--strict', nuova]);
      const letta = (await esegui('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', path.join(nuova, 'Contents/Info.plist')])).stdout.trim();
      if (letta !== v) throw new Error(`versione inattesa: ${letta}`);
      await copyFile(path.join(qui, 'strumenti/mac/aggiorna.sh'), script);
    } catch (e) { await rm(nuova, { recursive: true, force: true }); throw e }
    await primaDiUscire();
    await stacca('/bin/zsh', [script, app, nuova, String(process.pid), String(porta), v, cartella]); // chiude lui questo processo
  }
  // Windows: l'installer silenzioso attende che node.exe si chiuda, sostituisce i file e riapre il programma.
  async function applicaWindows(file) { await primaDiUscire(); await stacca(file, ['/S', '/AGGIORNA']); setTimeout(() => process.exit(0), 500) }

  async function lavora(n) {
    let cartella;
    try {
      for (const x of await readdir(os.tmpdir())) if (x.startsWith(PREFISSO)) await rm(path.join(os.tmpdir(), x), { recursive: true, force: true }).catch(() => {});
      cartella = await mkdtemp(path.join(os.tmpdir(), PREFISSO));
      const file = path.join(cartella, nomeFile(n.versione, sistema)); await scarica(n, file);
      s.fase = 'installo'; await (applica ?? (sistema === 'win32' ? applicaWindows : applicaMac))(file, cartella, n.versione);
    } catch (e) { console.error(e); Object.assign(s, { fase: '', errore: true }); if (cartella) await rm(cartella, { recursive: true, force: true }).catch(() => {}) }
  }
  async function avvia() {
    if (s.fase) return true; if (!(await stato()).automatico) return false;
    if (!s.fase) { Object.assign(s, { fase: 'scarico', percento: 0, errore: false }); lavora(s.nuova) }
    return true;
  }
  return { stato, avvia };
}
