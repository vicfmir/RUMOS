/* Desenhos em SVG: pinos, barra de pontos e minimapa. */
import { states } from './data.js';
import { MULT, band } from './rules.js';
import { BRAZIL } from './config.js';

const PIN = 'M0 0C-4.2-9.5-15-14-15-26.5a15 15 0 0 1 30 0C15-14 4.2-9.5 0 0z';
export const COLORS = { guess: '#cf5f3b', city: '#f7ecd6', ink: '#0e343d' };

/* palpite: pino terracota. cidade: pino areia com a agulha da marca. No fim da partida, os dois levam o número da rodada. */
export function pinSvg(kind, label = '') {
  const inner = label ? `<text y="-20.6" text-anchor="middle">${label}</text>`
    : kind === 'guess' ? `<circle cy="-26.5" r="5.5" fill="#fff"/>`
      : `<g transform="translate(0 -26.5) rotate(45)"><path d="M-3.6 0 0-10.5 3.6 0z" fill="#c8553d"/><path d="M-3.6 0 0 10.5 3.6 0z" fill="${COLORS.ink}"/></g>`;
  return `<svg viewBox="-18 -44 36 46" width="36" height="46" class="${kind}"><path d="${PIN}" fill="${COLORS[kind]}" stroke="${kind === 'guess' ? '#fff' : COLORS.ink}" stroke-width="2.5"/>${inner}</svg>`;
}

/* Barra de pontos: cada trecho tem a largura do que a rodada vale, então a barra inteira são os 1.000 pontos. */
export const scoreBar = (results, current = -1) => MULT.map((m, i) => {
  const r = results[i];
  return `<i style="flex-grow:${m}${r ? `;--w:${r.p}%;--c:var(--b${band(r.p)})` : ''}" class="${i === current ? 'now' : ''}"></i>`;
}).join('');

/* ---------- minimapa ---------- */
const KX = Math.cos(14 * Math.PI / 180) * 10;
const X = lon => lon * KX, Y = lat => -lat * 10;
const outlines = new Map();

/* contorno simplificado, sem divisas: os estados são pintados da mesma cor e se fundem */
function outline(uf) {
  if (outlines.has(uf)) return outlines.get(uf);
  const step = uf ? .3 : 1.2;
  let d = '';
  for (const [name, shape] of states) {
    if (uf && name !== uf) continue;
    for (const r of shape.rings) {
      let lx = Infinity, ly = Infinity, part = '', n = 0;
      for (let i = 0; i < r.length; i += 2) {
        if (r[i] > -34) continue;               // ilhas oceânicas
        const x = X(r[i]), y = Y(r[i + 1]);
        if (Math.abs(x - lx) + Math.abs(y - ly) < step) continue;
        part += `${n++ ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; lx = x; ly = y;
      }
      if (n > 3) d += part + 'z';
    }
  }
  outlines.set(uf, d);
  return d;
}

function frame(uf, points) {
  const s = uf && states.get(uf);
  let [w, n, e, b] = s ? [X(s.w), Y(s.n), X(s.e), Y(s.s)]
    : [X(BRAZIL[0][1]), Y(BRAZIL[1][0]), X(BRAZIL[1][1]), Y(BRAZIL[0][0])];
  for (const [lon, lat] of points) { w = Math.min(w, X(lon)); e = Math.max(e, X(lon)); n = Math.min(n, Y(lat)); b = Math.max(b, Y(lat)); }
  const pad = Math.max(e - w, b - n) * .06;
  return [w - pad, n - pad, e - w + 2 * pad, b - n + 2 * pad];
}

export function resultMap(game) {
  const marks = game.res.map(r => ({ r, guess: [r.g[1], r.g[0]], city: r.np }));
  const box = frame(game.uf, marks.flatMap(m => [m.guess, m.city]));
  const u = Math.max(box[2] * .62, box[3]) / 100;   // 1% do lado maior
  const at = ([lon, lat]) => `${X(lon).toFixed(1)} ${Y(lat).toFixed(1)}`;
  const xy = ([lon, lat], a = 'cx', b = 'cy') => `${a}="${X(lon).toFixed(1)}" ${b}="${Y(lat).toFixed(1)}"`;
  return `<svg class="minimap" viewBox="${box.map(v => v.toFixed(1)).join(' ')}" role="img" aria-label="Mapa com os seus cinco palpites ligados às cidades certas">
<path class="land" d="${outline(game.uf || null)}" stroke-width="${game.uf ? .3 : 1.4}"/>
${marks.map(({ r, guess, city }) => r.d > 0 ? `<path class="leg" d="M${at(guess)}L${at(city)}" stroke-width="${(u * .7).toFixed(2)}" stroke-dasharray="${(u * .1).toFixed(2)} ${(u * 1.7).toFixed(2)}"/><circle class="guess" ${xy(guess)} r="${(u * 1.7).toFixed(2)}" stroke-width="${(u * .6).toFixed(2)}"/>` : '').join('')}
${marks.map(({ r, city }, i) => `<g style="--c:var(--b${band(r.p)})"><circle class="city" ${xy(city)} r="${(u * 3.7).toFixed(2)}" stroke-width="${(u * .8).toFixed(2)}"/><text ${xy(city, 'x', 'y')} dy=".36em" font-size="${(u * 5).toFixed(2)}">${i + 1}</text></g>`).join('')}</svg>`;
}

/* desenhos dos atalhos de modo: o contorno do Brasil ou de um estado, e um palpite ligado à cidade e duas pessoas */
export function stateArt(uf, label = '') {
  const [x, y, w, h] = frame(uf, []), side = Math.max(w, h);
  return `<svg class="art" viewBox="${(x - (side - w) / 2).toFixed(1)} ${(y - (side - h) / 2).toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}" aria-hidden="true"><path class="land" d="${outline(uf)}" stroke-width="${uf ? .3 : 1.4}"/>${label ? `<text x="${(x + w * .58).toFixed(1)}" y="${(y + h * .48).toFixed(1)}" dy=".3em" font-size="${(side * .56).toFixed(1)}">${label}</text>` : ''}</svg>`;
}
/* cadeado do desafio do estado; com opening, ele abre e dá lugar ao mapa */
const lock = '<g class="lock"><path class="shackle" d="M16 24v-7a8 8 0 0 1 16 0v7" fill="none" stroke="var(--sand)" stroke-width="4"/><rect x="10" y="22" width="28" height="21" rx="3" fill="var(--sand)"/><path d="M24 29v7" stroke="var(--solid)" stroke-width="4" stroke-linecap="round"/></g>';
export const lockArt = () => `<svg class="art" viewBox="0 0 48 48" aria-hidden="true">${lock}</svg>`;
export const unlockArt = () => `<span class="unlock">${stateArt(null, '?')}<svg class="art" viewBox="0 0 48 48" aria-hidden="true">${lock}</svg></span>`;
export const trainingArt = () => `<svg class="art" viewBox="0 0 48 48" aria-hidden="true"><path d="M13 42 36 21" fill="none" stroke="var(--sand)" stroke-width="2.6" stroke-linecap="round" stroke-dasharray=".1 5"/><path d="${PIN}" transform="translate(12 43) scale(.62)" fill="${COLORS.guess}"/><path d="${PIN}" transform="translate(37 22) scale(.5)" fill="${COLORS.city}"/></svg>`;
export const friendsArt = () => `<svg class="art" viewBox="0 0 48 48" aria-hidden="true"><g fill="${COLORS.city}"><circle cx="32" cy="15" r="7"/><path d="M19 41V38a13 13 0 0 1 26 0v3z"/></g><g fill="${COLORS.guess}" stroke="var(--raise)" stroke-width="3" paint-order="stroke"><circle cx="17" cy="19" r="7.5"/><path d="M3 45V41a14 14 0 0 1 28 0v4z"/></g></svg>`;
