import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

globalThis.matchMedia = () => ({ matches: false });
globalThis.fetch = async url => ({ ok: true, json: async () => JSON.parse(await readFile(new URL('../' + url, import.meta.url))) });

const data = await import('../js/data.js');
const { cities, loadCities, loadState, shapeOf } = data;
const { contains, nearest } = await import('../js/geo.js');
const { bonus, brazilCurve, canTip, drawBrazil, drawState, nearestBigCity, percent, stateFrame, tipCost } = await import('../js/rules.js');
await loadCities();
await Promise.all([...new Set(cities.map(c => c.uf))].map(loadState));
const names = list => list.map(i => `${cities[i].name}/${cities[i].uf}`);

test('toda cidade sorteável tem contorno, e a sede fica perto dele', () => {
  // folga de 10 km: a fonte traz São Caetano (PE) com a sede 8 km fora do município
  const lost = cities.filter((c, i) => {
    if (!c.tier) return false;
    const shape = shapeOf(i), at = [c.lng, c.lat];
    return !shape || !(contains(shape, at) || nearest(shape, at).km < 10);
  });
  assert.deepEqual(lost.map(c => c.name), []);
});

test('o sorteio de um dia não muda', () => {
  assert.deepEqual(names(drawBrazil(cities, '2026-12-21')), ['Aracati/CE', 'Sorocaba/SP', 'Patrocínio/MG', 'Bonito/PE', 'Granja/CE']);
  assert.deepEqual(names(drawBrazil(cities, '2026-12-25')), ['Ipatinga/MG', 'Curitiba/PR', 'Biguaçu/SC', 'Jardim/CE', 'Itapuranga/GO']);
  for (const uf of ['RR', 'AP', 'MG']) assert.equal(new Set(drawState(cities, uf, '2026-12-22')).size, 5);
});

test('22/12/2026 foi sorteado de novo, sem repetir as cidades do primeiro sorteio', () => {
  const first = ['Caucaia/CE', 'Guarapari/ES', 'Guanambi/BA', 'São Lourenço/MG', 'Estreito/MA'];
  const now = drawBrazil(cities, '2026-12-22');
  assert.equal(new Set([...first, ...names(now)]).size, 10);
  assert.deepEqual(now.map(i => cities[i].tier), [1, 1, 2, 3, 3]);
});

test('curva de pontos', () => {
  assert.deepEqual([0, 50, 300, 1000, 1500, 2000, 2500, 3000].map(d => percent(d)), [100, 96, 80, 44, 25, 11, 0, 0]);
});

test('a curva nova só vale a partir de 26/12/2026', () => {
  assert.deepEqual([0, 50, 300, 1000].map(d => percent(d, brazilCurve('2026-12-25'))), [100, 98, 81, 31]);
  assert.equal(percent(300, brazilCurve('2026-12-26')), 80);
  const rio = day => percent(78, stateFrame(cities, 'RJ', day).curve);
  assert.deepEqual([rio('2026-12-25'), rio('2026-12-26')], [61, 72]);
});

test('bônus: só até 85%, só o maior, soma até 92%', () => {
  const city = { uf: 'MG', lat: -20, lng: -44 }, base = { city, guess: [-44.1, -15], guessUf: 'MG', tier: 3, mode: 'dia' };
  assert.equal(bonus({ ...base, percent: 86 }), null);
  assert.deepEqual(bonus({ ...base, percent: 50 }), { n: 'uf', v: 7 });
  assert.deepEqual(bonus({ ...base, percent: 50, mode: 'uf' }), { n: 'lon', v: 7 });
  assert.deepEqual(bonus({ ...base, percent: 50, guess: [-40, -15], guessUf: 'SP' }), { n: 'reg', v: 4 });
});

test('dicas: até 2 por partida, sem repetir, e só a da cidade no desafio do estado', () => {
  const br = { i: 0, kind: 'br' }, uf = { i: 1, kind: 'uf' };
  assert.ok(canTip([], 'dia', 'uf') && canTip([br], 'dia', 'uf') && canTip([br], 'amigo', 'city'));
  assert.ok(!canTip([br], 'dia', 'br') && !canTip([br, uf], 'dia', 'city'));
  assert.ok(canTip([], 'uf', 'city') && !canTip([], 'uf', 'uf') && !canTip([], 'uf', 'br') && !canTip([], 'livre', 'city'));
  assert.equal(tipCost(['br', 'uf']), 20);
});

test('a cidade grande da dica tem 250 mil habitantes ou mais e nunca é a própria resposta', () => {
  const near = name => { const i = cities.findIndex(c => c.name === name); return names([nearestBigCity(cities, i)])[0]; };
  assert.equal(near('Holambra'), 'Campinas/SP');
  assert.notEqual(near('Campinas'), 'Campinas/SP');
  cities.forEach((c, i) => { if (c.tier) assert.ok(cities[nearestBigCity(cities, i)].pop >= 250000); });
});

test('o contorno do Brasil contém as cidades sorteáveis', () => {
  // folga de 5 km para sedes no litoral e na fronteira
  const out = cities.filter(c => c.tier && !contains(data.country, [c.lng, c.lat]) && nearest(data.country, [c.lng, c.lat]).km > 5);
  assert.deepEqual(out.map(c => c.name), []);
});
