/* Cidades, contornos dos estados e divisas municipais (carregadas por estado, só quando preciso). */
import { contains, makeShape } from './geo.js';

export const cities = [];
export const byCode = new Map();   // código IBGE → posição em cities
export const states = new Map();   // UF → contorno
export let country = null;          // contorno do Brasil
const shapes = new Map();          // código IBGE → contorno do município
const loading = new Map();         // UF → promessa

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

export async function loadCities() {
  if (cities.length) return;
  const d = await getJson('data.json');
  d.name.forEach((name, i) => {
    cities.push({ name, uf: d.ufs[d.uf[i]], lat: d.lat[i] / 1e4, lng: d.lng[i] / 1e4, tier: d.tier[i], id: d.id[i], pop: d.pop[i], metro: d.metro[i] });
    byCode.set(d.id[i], i);
  });
  for (const uf in d.states) states.set(uf, makeShape(d.states[uf]));
  country = makeShape(d.country);
}

export function loadState(uf) {
  if (!loading.has(uf)) loading.set(uf, getJson(`mun/${uf}.json`).then(d => {
    for (const id in d) if (d[id].length) shapes.set(+id, makeShape(d[id]));
  }).catch(e => { loading.delete(uf); throw e; }));
  return loading.get(uf);
}

export const shapeOf = i => shapes.get(cities[i].id) || null;

export function stateAt(point) {
  for (const [uf, shape] of states) if (contains(shape, point)) return uf;
  return null;
}

/* município onde caiu o ponto: posição em cities, -1 fora do Brasil, -2 não deu para saber */
export async function cityAt(point, uf) {
  if (!uf) return -1;
  try { await loadState(uf); } catch { return -2; }
  const i = cities.findIndex((c, i) => c.uf === uf && shapeOf(i) && contains(shapeOf(i), point));
  return i < 0 ? -2 : i;
}
