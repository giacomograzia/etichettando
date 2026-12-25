// Avviso di una nuova versione nella schermata iniziale, con aggiornamento in un clic.
import { t } from './lingua.js';
const $ = id => document.getElementById(id), pausa = ms => new Promise(ok => setTimeout(ok, ms));

export function creaAggiornamento(api) {
  let s = null, fallito = false;
  function mostra() {
    const n = s?.nuova; $('nuovaVersione').hidden = !n; if (!n) return;
    $('nvTesto').textContent = s.fase === 'scarico' ? t('nvScarico', s.percento) : s.fase ? t('nvInstallo') : t(fallito || s.errore ? 'nvErrore' : s.automatico ? 'nvPronta' : 'nvManuale', n.versione);
    $('nvAggiorna').hidden = !s.automatico || !!s.fase; $('nvPagina').hidden = !n.pagina || !!s.fase; $('nvPagina').href = n.pagina || '#';
  }
  // Durante lo scambio il programma non risponde: si aspetta la nuova versione, poi si ricarica la pagina.
  async function segui() {
    const voluta = s.nuova.versione; let installa = 0, muto = false;
    for (;;) {
      await pausa(700); let r = null; try { r = await api('GET', '/api/aggiornamento') } catch {}
      if (r?.versione === voluta) return location.reload();
      if (r && (r.errore || muto && !r.fase)) { s = r; fallito = true; return mostra() }
      if (r?.fase) s = r; else if (!r) { muto = true; s.fase = 'installo' }
      if (s.fase === 'installo' && Date.now() - (installa ||= Date.now()) > 240e3) { s.fase = ''; fallito = true; return mostra() }
      mostra();
    }
  }
  $('nvAggiorna').onclick = async () => {
    if (!confirm(t('nvConferma'))) return; fallito = false;
    try { await api('POST', '/api/aggiornamento'); s = { ...s, fase: 'scarico', percento: 0, errore: false }; mostra(); await segui() } catch { fallito = true; mostra() }
  };
  return { mostra, async controlla() { try { s = await api('GET', '/api/aggiornamento') } catch { return } mostra(); if (s.fase) segui() } };
}
