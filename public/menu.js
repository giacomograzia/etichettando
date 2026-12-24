// Menu a comparsa, usabile con mouse e tastiera. voci: [{ testo, fn, tasto, spento }] oppure null per un separatore.
let aperto = null;
export function chiudiMenu() { const a = aperto; aperto = null; if (a) { a.menu.remove(); return a.prima } }
export function apriMenu(x, y, voci) {
  const prima = chiudiMenu() ?? document.activeElement, menu = document.createElement('div'); menu.className = 'menu'; menu.setAttribute('role', 'menu');
  for (const v of voci) {
    if (!v) { menu.append(document.createElement('hr')); continue }
    const b = document.createElement('button'), s = document.createElement('kbd'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.disabled = !!v.spento; b.append(v.testo); s.textContent = v.tasto ?? ''; if (v.tasto) b.append(s);
    b.onclick = () => { chiudiMenu(); prima?.focus?.(); v.fn() }; menu.append(b);
  }
  document.body.append(menu); aperto = { menu, prima };
  menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - 6)) + 'px'; menu.style.top = Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 6)) + 'px';
  menu.querySelector('button:not(:disabled)')?.focus({ focusVisible: false });
  menu.onkeydown = e => {
    const b = [...menu.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement), n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: b.length - 1 }[e.key];
    e.stopPropagation();
    if (n !== undefined) { e.preventDefault(); b[(n + b.length) % b.length].focus() }
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); chiudiMenu()?.focus?.() }
  };
  menu.oncontextmenu = e => e.preventDefault();
}
addEventListener('pointerdown', e => { if (aperto && !aperto.menu.contains(e.target)) chiudiMenu() }, true);
addEventListener('blur', () => chiudiMenu()); addEventListener('scroll', () => chiudiMenu(), true); addEventListener('resize', () => chiudiMenu());
