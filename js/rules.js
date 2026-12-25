/* Regras do jogo, sem tela: sorteio, pontos e bônus. */
import { distance } from './geo.js';

export const MULT = [1, 1, 2, 3, 3];
export const TIERS = [1, 1, 2, 3, 3];
export const TIER_NAMES = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };

/* ---------- pontos ---------- */

/* Exponencial que chega a zero em reach: a escala é 3/4 dele, e o que sobraria naquela distância é descontado.
   No Brasil: 50 km ≈ 96%, 100 km ≈ 93%, 300 km ≈ 80%, 1.000 km ≈ 44%, 1.500 km ≈ 25%, 2.000 km ≈ 11%, 2.500 km = 0.
   No desafio do estado, reach é o tamanho dele. */
const BRAZIL_REACH = 2500;
const REST = Math.exp(-4 / 3);
/* Calibragem de 12/2026: a curva anterior quase não separava quem erra pouco (mediana de 853 no Brasil).
   A troca vale a partir de um dia inteiro, para todos os resultados do mesmo dia serem comparáveis. */
const NEW_CURVE_FROM = '2026-12-26';
const oldCurve = scale => ({ scale, power: 1.4 });

export function percent(km, { reach, scale, power } = { reach: BRAZIL_REACH }) {
  if (km <= 0) return 100;
  if (!reach) return Math.round(100 * Math.exp(-((km / scale) ** power)));
  return Math.max(0, Math.round(100 * (Math.exp(-km / (.75 * reach)) - REST) / (1 - REST)));
}
export const brazilCurve = day => day < NEW_CURVE_FROM ? oldCurve(900) : { reach: BRAZIL_REACH };

/* Bônus de consolação: só para palpites de até 85%, só o maior, e a soma nunca passa de 92%. */
const REGIONS = { N: 'AC AM AP PA RO RR TO', NE: 'AL BA CE MA PB PE PI RN SE', CO: 'DF GO MS MT', SE: 'ES MG RJ SP', S: 'PR RS SC' };
const REGION_OF = Object.fromEntries(Object.entries(REGIONS).flatMap(([r, ufs]) => ufs.split(' ').map(uf => [uf, r])));
export const BONUS_NAMES = { reg: 'mesma região', uf: 'mesmo estado', lat: 'mesma latitude', lon: 'mesma longitude' };

export function bonus({ percent: p, city, guess: [lon, lat], guessUf, tier, mode }) {
  if (p > 85) return null;
  const strong = [3, 5, 7][tier - 1], weak = [2, 3, 4][tier - 1];
  const won = [];
  if (mode !== 'uf' && guessUf) {
    if (guessUf === city.uf) won.push(['uf', strong]);
    else if (REGION_OF[guessUf] === REGION_OF[city.uf]) won.push(['reg', weak]);
  }
  if (Math.abs(lat - city.lat) <= .2) won.push(['lat', strong]);
  if (Math.abs(lon - city.lng) <= .2) won.push(['lon', strong]);
  if (!won.length) return null;
  const [name, max] = won.reduce((a, b) => b[1] > a[1] ? b : a);
  const v = Math.min(max, 92 - p);
  return v > 0 ? { n: name, v } : null;
}

/* ---------- dicas ----------
   O custo sai da nota da cidade (0 a 100), antes do multiplicador, e a cidade com dica não ganha bônus.
   Assim a dica compensa para quem está perdido e não compensa para quem já tem um bom palpite. */
export const TIPS = {
  br: { name: 'Contorno do Brasil', cost: 10 },
  city: { name: 'Cidade grande mais próxima', cost: 15 },
  uf: { name: 'Contorno do estado', cost: 20 },
};
export const MAX_TIPS = 2;
/* no desafio do estado, os contornos já fazem parte do mapa ou não ajudam; no treino não há nota a descontar */
export const tipsFor = mode => mode === 'livre' ? [] : mode === 'uf' ? ['city'] : Object.keys(TIPS);
export const canTip = (used, mode, kind) => tipsFor(mode).includes(kind) && used.length < MAX_TIPS && !used.some(t => t.kind === kind);
export const tipCost = kinds => kinds.reduce((sum, kind) => sum + TIPS[kind].cost, 0);

const BIG_CITY = 250000;
export function nearestBigCity(cities, i) {
  const from = [cities[i].lng, cities[i].lat];
  let best = -1, km = Infinity;
  cities.forEach((c, j) => {
    if (j === i || c.pop < BIG_CITY) return;
    const d = distance(from, [c.lng, c.lat]);
    if (d < km) { km = d; best = j; }
  });
  return best;
}

/* ---------- faixas de resultado ---------- */
export const band = p => p >= 90 ? 1 : p >= 70 ? 2 : p >= 45 ? 3 : 4;
export const verdict = p => p === 100 ? 'Na mosca!' : p >= 90 ? 'Quase lá!' : p >= 70 ? 'Perto' : p >= 45 ? 'Meio longe' : 'Bem longe';
export const rankTitle = t => t >= 920 ? 'Mestre do mapa' : t >= 780 ? 'Viajante experiente' : t >= 600 ? 'Bom de mapa' : t >= 400 ? 'Turista curioso' : 'Hora de viajar mais';
export const emoji = p => p === 100 ? '🎯' : p >= 95 ? '👑' : p >= 90 ? '🔥' : p >= 80 ? '🌟' : p >= 65 ? '🏅' : p >= 45 ? '👍' : p >= 25 ? '🧭' : '🐢';

/* ---------- sorteio ----------
   O gerador, as sementes e a ordem de data.json definem as cidades do dia.
   Mudar qualquer um deles troca o desafio de quem está jogando. */
export function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (const c of seed) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => {
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const choose = (list, random) => list[Math.floor(random() * list.length)];
const indexes = (cities, test) => cities.flatMap((c, i) => test(c) ? [i] : []);

function draw(pools, random) {
  const out = [];
  for (const t of TIERS) {
    let i, tries = 0;
    do i = choose(pools[t], random); while (out.includes(i) && ++tries < 50);
    out.push(i);
  }
  return out;
}

/* Dias com novo sorteio pedido depois de o desafio já estar no ar: o sufixo muda a semente só daquele dia. */
const REDRAWN = { '2026-12-22': '-2' };

export function drawBrazil(cities, day) {
  const pool = t => indexes(cities, c => c.tier === t);
  return draw({ 1: pool(1), 2: pool(2), 3: pool(3) }, rng('cade-' + day + (REDRAWN[day] || '')));
}

export function ufOfDay(ufs, day) {
  return choose(ufs.filter(u => u !== 'DF').sort(), rng('rumos-uf-' + day));
}

/* níveis pela posição da cidade no estado: 4% maiores e famosas, até 20%, até 50% */
export function drawState(cities, uf, day) {
  const all = indexes(cities, c => c.uf === uf).sort((a, b) => cities[b].pop - cities[a].pop);
  const easy = Math.max(3, Math.round(all.length * .04));
  const mid = Math.max(easy + 3, Math.round(all.length * .2));
  const hard = Math.max(mid + 3, Math.round(all.length * .5));
  const famous = i => cities[i].tier === 1;
  const pools = {
    1: [...new Set([...all.slice(0, easy), ...all.filter(famous)])],
    2: all.slice(easy, mid).filter(i => !famous(i)),
    3: all.slice(mid, hard).filter(i => !famous(i) && !cities[i].metro),
  };
  for (const t of [1, 2, 3]) if (!pools[t].length) pools[t] = all;
  return draw(pools, rng('rumos-ufc-' + day + uf));
}

/* treino: dificuldade ao acaso, sem repetir cidade */
export function drawOne(cities, used) {
  const tier = 1 + Math.floor(Math.random() * 3);
  return choose(indexes(cities, c => c.tier === tier).filter(i => !used.includes(i)), Math.random);
}

/* área do estado pelas sedes dos municípios e a curva de pontos que combina com o tamanho dela */
export function stateFrame(cities, uf, day) {
  const own = cities.filter(c => c.uf === uf), lat = own.map(c => c.lat), lng = own.map(c => c.lng);
  const [s, n, w, e] = [Math.min(...lat), Math.max(...lat), Math.min(...lng), Math.max(...lng)];
  const size = distance([w, s], [e, n]);
  return {
    bounds: [[s - .3, w - .3], [n + .3, e + .3]],
    curve: day < NEW_CURVE_FROM ? oldCurve(Math.max(100, size / 3.5)) : { reach: Math.min(BRAZIL_REACH, Math.max(350, size)) },
  };
}
