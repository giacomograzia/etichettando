// Riconosce il corriere e la piattaforma dal testo, dai loghi letti con l'OCR e dalla forma dei codici. Funzioni pure.
// Per aggiungere un corriere basta una riga: nome mostrato e modo in cui compare sull'etichetta.
const V = (nome, re) => [nome, re];
const CORRIERI = [
  // Internazionali
  V('DHL', /\bDHL\b/i), V('UPS', /\bUPS\b|united parcel service|\bups\.com/), V('FedEx', /\bfed\s?ex\b/i), V('TNT', /\bTNT\b|\btnt\.(?:com|it)/), V('DPD', /\bDPD\b/i), V('GLS', /\bGLS\b|\bgls-/), V('Amazon', /\bamazon\s?(?:logistics|shipping)\b|\bamzl\b/i), V('Aramex', /\baramex\b/i),
  // Italia
  V('Poste Italiane', /\bposte\s?italiane\b|\bposte\.it\b|\bposte\s?delivery|\bpostacelere\b|\bcrono\s?(?:express|economy|internazionale)\b/i), V('SDA', /\bSDA\b/), V('BRT', /\bBRT\b|\bbartolini\b/), V('InPost', /\bin\s?post\b/i), V('Nexive', /\bnexive\b/i), V('Fermopoint', /\bfermo!?\s?point\b/i), V('Susa', /\bsusa trasporti\b/i), V('Arco Spedizioni', /\barco spedizioni\b/i), V('Milkman', /\bmilkman\b/i), V('Liccardi', /\bliccardi\b/i), V('MBE', /\bmail boxes etc\b/i),
  // Francia, Benelux
  V('Chronopost', /\bchronopost\b/i), V('Colissimo', /\bcolissimo\b/i), V('La Poste', /\bla poste\b/i), V('Mondial Relay', /\bmondial\s?relay\b/i), V('Relais Colis', /\brelais\s?colis\b/i), V('Colis Privé', /\bcolis\s?priv[eé]\b/i), V('bpost', /\bbpost\b/i), V('PostNL', /\bpost\s?nl\b/i),
  // Germania, Austria, Svizzera
  V('Hermes', /\bhermes(?:\s?(?:germany|world|versand|paket\w*)\b|\.de|world)|^hermes$/i), V('Deutsche Post', /\bdeutsche\s?post\b/i), V('Österreichische Post', /\b(?:ö|oe?)sterreichische\s?post\b|\bpost\.at\b/i), V('Swiss Post', /\bswiss\s?post\b|\bdie\s?schweizerische\s?post\b|\bpost\.ch\b/i),
  // Spagna, Portogallo
  V('Correos', /\bcorreos\b/i), V('SEUR', /\bseur\b/i), V('MRW', /\bMRW\b/), V('Nacex', /\bnacex\b/i), V('CTT', /\bCTT\b/),
  // Regno Unito, Irlanda
  V('Royal Mail', /\broyal\s?mail\b/i), V('Parcelforce', /\bparcelforce\b/i), V('Evri', /\bevri\b/i), V('Yodel', /\byodel\b/i), V('An Post', /\ban post\b/i),
  // Nord Europa e Baltici
  V('PostNord', /\bpost\s?nord\b/i), V('Bring', /\bbring\.(?:com|no)\b|\bposten bring\b/i), V('Posti', /\bposti\.fi\b|^posti$/i), V('Matkahuolto', /\bmatkahuolto\b/i), V('Omniva', /\bomniva\b/i), V('Venipak', /\bvenipak\b/i), V('LP Express', /\blp\s?express\b/i), V('Smartposti', /\bsmartposti?\b/i),
  // Est Europa
  V('Packeta', /\bpacketa\b|\bz[aá]silkovna\b/i), V('PPL', /\bPPL\b/), V('Česká pošta', /\b[cč]esk[aá]\s?po[sš]ta\b|\bbal[ií]kovna\b/i), V('Magyar Posta', /\bmagyar\s?posta\b/i), V('Poczta Polska', /\bpoczta\s?polska\b|\bpocztex\b/i), V('Orlen Paczka', /\borlen\s?paczka\b/i), V('Sameday', /\bsameday\.\w+|\bsameday\s?(?:courier|easybox)\b|\beasybox\b/i), V('FAN Courier', /\bfan\s?courier\b/i), V('Cargus', /\bcargus\b/i), V('Econt', /\becont\b/i), V('Speedy', /\bspeedy\.bg\b|\bspeedy ad\b/i), V('ELTA', /\belta\s?(?:courier|hellenic)\b/i), V('ACS', /\bACS\s?courier\b/i), V('Nova Poshta', /\bnova\s?po(?:shta|st)\b/i), V('CDEK', /\bcdek\b/i), V('PTT Kargo', /\bptt\s?kargo\b/i), V('Aras Kargo', /\baras\s?kargo\b/i), V('Yurtiçi Kargo', /\byurti[cç]i\b/i),
  // Americhe
  V('USPS', /\bUSPS\b|\bunited states postal\b/i), V('OnTrac', /\bontrac\b/i), V('LaserShip', /\blasership\b/i), V('Canada Post', /\bcanada\s?post\b|\bpostes\s?canada\b/i), V('Purolator', /\bpurolator\b/i), V('Canpar', /\bcanpar\b/i), V('Estafeta', /\bestafeta\b/i), V('Correios', /\bcorreios\b/i), V('Jadlog', /\bjadlog\b/i), V('Loggi', /\bloggi\b/i), V('Servientrega', /\bservientrega\b/i), V('Andreani', /\bandreani\b/i), V('OCA', /\boca\.com\.ar\b/i),
  // Asia, Oceania, Africa
  V('Cainiao', /\bcainiao\b/i), V('YunExpress', /\byun\s?express\b/i), V('Yanwen', /\byanwen\b/i), V('4PX', /\b4PX\b/i), V('SF Express', /\bsf[\s-]?express\b/i), V('ZTO', /\bZTO\b/), V('YTO', /\bYTO\b/), V('J&T Express', /\bj\s?&\s?t\b/i), V('Ninja Van', /\bninja\s?van\b/i), V('China Post', /\bchina\s?post\b/i), V('Japan Post', /\bjapan\s?post\b/i), V('Yamato', /\byamato\b|\bkuroneko\b/i), V('Sagawa', /\bsagawa\b/i), V('India Post', /\bindia\s?post\b/i), V('Delhivery', /\bdelhivery\b/i), V('Blue Dart', /\bblue\s?dart\b/i), V('DTDC', /\bdtdc\b/i), V('Australia Post', /\baustralia\s?post\b|\bauspost\b/i), V('StarTrack', /\bstartrack\b/i), V('Sendle', /\bsendle\b/i), V('NZ Post', /\bnz\s?post\b/i), V('Emirates Post', /\bemirates\s?post\b/i), V('SMSA', /\bsmsa\b/i), V('The Courier Guy', /\bthe courier guy\b/i),
];
// Chi vende o gestisce la spedizione: si affianca al corriere. L'OCR a volte scambia la t di "Vinted".
const PIATTAFORME = [V('Vinted Go', /\bvin[tfl1i]ed\s?go\b/i), V('Vinted', /\bvinted\b/i), V('Packlink', /\bpacklink\b/i), V('Sendcloud', /\bsendcloud\b/i), V('eBay', /\bebay\b/i), V('Wallapop', /\bwallapop\b/i), V('Subito', /\btuttosubito\b|\bsubito\.it\b/i), V('Zalando', /\bzalando\b/i), V('AliExpress', /\baliexpress\b/i), V('Temu', /\btemu\b/i), V('Shein', /\bshein\b/i), V('Etsy', /\betsy\b/i)];

// Codici riconoscibili dalla forma: [corriere, forma, posizione del tracking].
const POSTE_NAZIONALI = { IT: 'Poste Italiane', FR: 'La Poste', DE: 'DHL', GB: 'Royal Mail', ES: 'Correos', PT: 'CTT', NL: 'PostNL', BE: 'bpost', CH: 'Swiss Post', AT: 'Österreichische Post', IE: 'An Post', SE: 'PostNord', DK: 'PostNord', NO: 'Bring', FI: 'Posti', PL: 'Poczta Polska', CZ: 'Česká pošta', HU: 'Magyar Posta', US: 'USPS', CA: 'Canada Post', CN: 'China Post', JP: 'Japan Post', AU: 'Australia Post', NZ: 'NZ Post', IN: 'India Post', BR: 'Correios' };
const CODICI = [
  ['UPS', /^1Z[0-9A-Z]{16}$/], ['DHL', /^(?:J?JD\d{14,20}|JVGL\d{10,20})$/], ['Amazon', /^TBA\d{12}$/], ['DPD', /^%?[0-9A-Z]{7}(\d{14})\d{6}$/], ['USPS', /^(?:420\d{5}(?:\d{4})?)?(9[2-5]\d{20})$/], ['Cainiao', /^LP\d{14,16}$/], ['YunExpress', /^YT\d{16}$/],
];
export function daCodice(c) {
  c = String(c).toUpperCase().replace(/[\s\x1d]/g, '');
  for (const [corriere, re] of CODICI) { const m = c.match(re); if (m) return { corriere, tracking: m[1] ?? c } }
  const s10 = c.match(/^[A-Z]{2}\d{9}([A-Z]{2})$/);
  return s10 ? { corriere: POSTE_NAZIONALI[s10[1]] ?? '', tracking: c } : null;
}

// Un corriere che non è in elenco si riconosce da come si presenta ("Rapida Express", "Nord Logistics").
const GENERICO = /((?:[\p{L}\d&'’-]+\s){1,2}(?:express|couriers?|corriere|logisti(?:cs|ca|k|que)|parcels?|cargo|kargo|kurier|spedizioni|trasporti|transportes?)|[\p{L}\d]{2,}(?:express|courier|logistics|parcel|cargo|kargo|kurier))(?=\s|$)/iu;
const SERVIZIO = /^(?:(?:the|per|via|by|con|standard|economy|international|internazionale|priority|next|day|domestic|premium|home|your|un|il|la|dal|del|di|of|servizio|service)\s)+/i;

// righe: [{ testo, h, peso }] con h in unità confrontabili; tracking: codici letti. Vince il nome scritto più grande.
export function riconosci(righe, codici = []) {
  const punti = new Map(), forma = codici.map(daCodice).find(c => c?.corriere)?.corriere;
  const segna = (nome, n) => punti.set(nome, Math.max(punti.get(nome) ?? 0, n));
  for (const r of righe) for (const [nome, re] of CORRIERI) if (re.test(r.testo)) segna(nome, r.h * (r.peso ?? 1));
  if (forma) segna(forma, Math.max(1, ...punti.values()) * .9); // la forma del codice vale quasi quanto il nome più grande
  // Due corrieri scritti in grande si dividono il viaggio: si mostrano entrambi.
  const ordine = [...punti].sort((a, b) => b[1] - a[1]); let corriere = ordine.filter(([, n]) => n >= ordine[0][1] * .6).slice(0, 2).map(([n]) => n).join(' · ');
  if (!corriere) {
    const medie = righe.map(r => r.h).sort((a, b) => a - b), mediana = medie[medie.length >> 1] ?? 0;
    const r = righe.filter(r => (r.peso ?? 1) === 1 && !r.incerto && r.h >= mediana * 1.2 && !/\d{4}/.test(r.testo)).sort((a, b) => b.h - a.h).map(r => r.testo.match(GENERICO)?.[1].replace(SERVIZIO, '')).find(n => n && /\s|.{8}/.test(n));
    corriere = r ?? '';
  }
  const piattaforma = PIATTAFORME.find(([, re]) => righe.some(r => re.test(r.testo)))?.[0] ?? '';
  return [corriere, piattaforma].filter(Boolean).join(' · ');
}
