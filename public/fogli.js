// Divide un foglio in colonne × righe uguali, da sinistra a destra e dall'alto in basso. Funzione pura.
export function celle(w, h, colonne, righe) {
  const out = [];
  for (let r = 0; r < righe; r++) for (let c = 0; c < colonne; c++) {
    const x = Math.round(w * c / colonne), y = Math.round(h * r / righe);
    out.push({ x, y, w: Math.round(w * (c + 1) / colonne) - x, h: Math.round(h * (r + 1) / righe) - y });
  }
  return out;
}
