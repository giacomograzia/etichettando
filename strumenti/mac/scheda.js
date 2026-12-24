// Porta in primo piano la scheda dell'editor già aperta nel browser predefinito. Risponde "trovata" oppure "no".
// Uso: osascript -l JavaScript scheda.js indirizzo [identificativo del browser]
ObjC.import('AppKit');
const CHROMIUM = ['com.google.Chrome', 'com.brave.Browser', 'com.microsoft.edgemac', 'com.vivaldi.Vivaldi', 'com.operasoftware.Opera', 'org.chromium.Chromium'];
const TITOLI = ['Etichettando', 'Zebra etichette', 'Zebra labels']; // gli ultimi due sono i nomi precedenti
function run([url, scelto]) {
  try {
    const id = scelto || ObjC.unwrap($.NSBundle.bundleWithURL($.NSWorkspace.sharedWorkspace.URLForApplicationToOpenURL($.NSURL.URLWithString(url))).bundleIdentifier);
    const safari = id === 'com.apple.Safari'; if (!safari && !CHROMIUM.includes(id)) return 'no';
    const b = Application(id); if (!b.running()) return 'no';
    const mie = [];
    for (const w of b.windows()) { const tt = w.tabs(); tt.forEach((x, i) => { const u = x.url(); if (u && (u === url || u.startsWith(url + '/'))) mie.push({ w, x, i, titolo: safari ? x.name() : x.title() }) }) }
    // Prima la scheda attiva; una pagina di errore va ricaricata, una scheda messa da parte si ignora.
    const m = mie.find(m => TITOLI.includes(m.titolo)) ?? mie.find(m => !TITOLI.some(t => m.titolo.includes(t))); if (!m) return 'no';
    if (!TITOLI.includes(m.titolo)) m.x.url = url;
    if (safari) m.w.currentTab = m.x; else m.w.activeTabIndex = m.i + 1;
    m.w.index = 1; b.activate(); return 'trovata';
  } catch (e) { return 'no' }
}
