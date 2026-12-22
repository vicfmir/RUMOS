export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* localStorage pode falhar (modo privado, cota): o jogo segue sem salvar */
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
  remove(k) { try { localStorage.removeItem(k); } catch { /* sem armazenamento */ } },
  keys() { try { return Object.keys(localStorage); } catch { return []; } },
};

/* datas sempre como AAAA-MM-DD no horário do aparelho */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const shortDate = day => { const [, m, d] = day.split('-').map(Number); return `${d}/${MONTHS[m - 1]}`; };
export const longDate = day => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
};

export const num = n => n.toLocaleString('pt-BR');
export const fmtKm = d => (d < 10 ? d.toFixed(1).replace('.', ',') : num(Math.round(d))) + ' km';

export function countUp(el, to, ms) {
  if (reduceMotion) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    el.textContent = Math.round(to * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
