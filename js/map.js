/* Mapa Leaflet: fundo, palpite arrastável e desenho do resultado. */
import { BRAZIL, IN_CLAUDE, RELIEF, SATELLITE } from './config.js';
import { cities, country, shapeOf, states } from './data.js';
import { pinSvg } from './graphics.js';
import { $, esc, reduceMotion } from './util.js';

const L = window.L;
let map, results, guess = null, border = null, borderUf = null;

const pinIcon = (kind, { label, drop } = {}) => L.divIcon({
  className: 'pin' + (drop ? ' drop' : ''), iconSize: [36, 46], iconAnchor: [18, 44], html: pinSvg(kind, label),
});

export function createMap(onPick) {
  if (map) return;
  /* limites com folga: com o mapa pequeno, o Leaflet recentraliza nos limites e jogaria a cidade para trás do painel */
  map = L.map('map', {
    zoomSnap: .25, minZoom: 2, maxZoom: IN_CLAUDE ? 10 : 17, maxBounds: [[-78, -140], [68, 25]], zoomControl: false, scrollWheelZoom: false,
  });
  map.attributionControl.setPrefix(false);
  if (IN_CLAUDE) {
    L.imageOverlay(RELIEF.url, RELIEF.bounds, { attribution: 'Relevo: Natural Earth' }).addTo(map);
    map.getContainer().classList.add('relief');
  } else {
    /* updateWhenZooming: no meio da pinça ou do voo, só estica o que já tem; as imagens novas vêm no fim, em vez de uma leva por nível.
       A camada de baixo, com poucas imagens grandes, aparece no lugar do vazio enquanto as nítidas carregam. */
    const tiles = { updateWhenZooming: false };
    L.tileLayer(SATELLITE, { ...tiles, minZoom: 6, maxZoom: 10, maxNativeZoom: 5, zIndex: 0 }).addTo(map);
    L.tileLayer(SATELLITE, { ...tiles, maxZoom: 17, className: 'sat', attribution: 'Imagens: Esri, Maxar, Earthstar Geographics' }).addTo(map);
  }
  map.fitBounds(BRAZIL);
  results = L.layerGroup().addTo(map);
  map.on('click', e => onPick(e.latlng));
  $('zoomIn').onclick = () => zoomBy(1);
  $('zoomOut').onclick = () => zoomBy(-1);
  map.on('zoom', e => { if (e.pinch) warmPinch(); });
  map.on('zoomend', () => { if (goal !== null) glide(); });
  map.on('movestart', () => { if (!gliding) goal = null; });
  map.getContainer().addEventListener('wheel', e => {
    e.preventDefault();
    zoomBy(L.DomEvent.getWheelDelta(e) / 100, map.mouseEventToContainerPoint(e));
  }, { passive: false });
}

/* O Leaflet ignora toques e giros da roda enquanto uma aproximação ainda anima.
   Aqui eles somam em goal, e a animação seguinte vai direto até lá. */
let goal = null, anchor = null, gliding = false, rest = 0;
function zoomBy(delta, at = null) {
  goal = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), (goal ?? map.getZoom()) + delta));
  anchor = at;
  if (!gliding) glide();
}
function glide() {
  const to = Math.round(goal * 4) / 4;
  gliding = to !== map.getZoom();
  clearTimeout(rest);
  if (!gliding) { rest = setTimeout(() => { goal = null; }, 200); return; }   // giros bem curtos ainda podem somar
  map.stop();
  if (anchor) map.setZoomAround(anchor, to); else map.setZoom(to);
}

/* pede as imagens de uma vista antes de o mapa chegar nela, para ele já aparecer nítido */
function warm(center, zoom) {
  if (IN_CLAUDE) return;
  const z = Math.round(zoom), middle = map.project(center, z), half = map.getSize().multiplyBy(map.getZoomScale(z, zoom) / 2);
  const from = middle.subtract(half).divideBy(256).floor(), to = middle.add(half).divideBy(256).floor();
  for (let x = from.x; x <= to.x; x++) for (let y = Math.max(0, from.y); y <= Math.min(to.y, 2 ** z - 1); y++)
    new Image().src = L.Util.template(SATELLITE, { x, y, z });
}
/* na pinça, pede as imagens do nível em que os dedos param um instante */
let level = null, settle = 0;
function warmPinch() {
  const now = Math.round(map.getZoom());
  if (now === level) return;
  level = now; clearTimeout(settle);
  settle = setTimeout(() => warm(map.getCenter(), map.getZoom()), 120);
}
function warmBounds(bounds, { paddingTopLeft: a, paddingBottomRight: b, maxZoom = 17 }) {
  const box = L.latLngBounds(bounds), zoom = Math.min(maxZoom, map.getBoundsZoom(box, false, L.point(a).add(b)));
  const middle = map.project(box.getSouthWest(), zoom).add(map.project(box.getNorthEast(), zoom)).add(L.point(b).subtract(a)).divideBy(2);
  warm(map.unproject(middle, zoom), zoom);
}
const stopGlide = () => { goal = null; gliding = false; };
function fly(bounds, options) { stopGlide(); warmBounds(bounds, options); map.flyToBounds(bounds, options); }

const latLngs = shape => shape.rings.map(f => [Array.from({ length: f.length / 2 }, (_, k) => [f[k * 2 + 1], f[k * 2]])]);

/* contorno do estado do dia ou da dica: a UF, 'BR' para o Brasil, ou nada, que deixa o mapa sem divisas */
export function showBorder(uf) {
  if (uf === borderUf) return;
  border?.remove(); border = null; borderUf = uf;
  const shape = uf === 'BR' ? country : states.get(uf);
  if (shape) border = L.polygon(latLngs(shape), { className: 'uf-border', interactive: false }).addTo(map).bringToBack();
}

/* área livre entre o cartão da pergunta e o painel de baixo */
const padding = (side = 20) => {
  const top = $('top').offsetHeight, bottom = $('sheet').offsetHeight;
  return { paddingTopLeft: [side, top + 12], paddingBottomRight: [side, bottom + 12] };
};

/* na abertura, o Brasil fica centralizado no espaço ao lado do painel (no celular, o painel cobre o mapa) */
export function frameHome(bounds, { beside } = {}) {
  const area = bounds || BRAZIL;
  if (!beside) { fly(area, { ...padding(12), duration: reduceMotion ? 0 : .6 }); return; }
  const side = beside.offsetWidth < innerWidth * .7 ? beside.offsetWidth : 0;
  stopGlide();
  map.stop().fitBounds(area, { paddingTopLeft: [side + 24, 24], paddingBottomRight: [24, 24], animate: false });
}

export function placeGuess(at, onMove) {
  if (guess) { guess.setLatLng(at); return; }
  guess = L.marker(at, { icon: pinIcon('guess', { drop: true }), draggable: true, keyboard: false, autoPan: true }).addTo(map);
  guess.on('dragend', e => onMove(e.target.getLatLng()));
}
export function clearGuess() { guess?.remove(); guess = null; }
export function clearResults() { results?.clearLayers(); }

const label = (marker, text, cls = '') => marker.bindTooltip(esc(text), {
  permanent: true, direction: 'bottom', className: 'lbl ' + cls, offset: [0, 2],
});

const line = (from, to, cls) => L.polyline([from, to], { className: cls, interactive: false, smoothFactor: 0 }).addTo(results);
const town = (c, n, drop) => label(L.marker([c.lat, c.lng], {
  icon: pinIcon('city', { label: n, drop }), interactive: false, zIndexOffset: 500,
}).addTo(results), c.name);

/* Um resultado (com nomes) ou a partida inteira (pinos numerados).
   Com travel, o tracejado anda do palpite até a divisa e só então a cidade aparece.
   Devolve uma função que interrompe a animação. */
export function drawResults(list, { fit, summary, travel, onTravel, onArrive } = {}) {
  clearResults();
  const seen = [], animate = travel && !reduceMotion;
  let arrive = () => {}, trip = null;
  list.forEach((r, i) => {
    const c = cities[r.c], shape = shapeOf(r.c), n = summary ? i + 1 : '';
    const area = shape && L.polygon(latLngs(shape),
      { className: 'muni' + (animate ? ' fresh' : ''), interactive: false });
    const end = [r.np[1], r.np[0]];
    const legs = r.d > 0 ? ['miss under', 'miss'].map(cls => line(r.g, animate ? r.g : end, cls)) : [];
    const mine = L.marker(r.g, { icon: pinIcon('guess', { label: n }), interactive: false }).addTo(results);
    if (!summary && r.d > 0 && r.w >= 0) label(mine, cities[r.w].name, 'mine');
    seen.push(L.latLngBounds([[c.lat, c.lng], r.g]));
    if (area) seen.push(area.getBounds());
    arrive = () => { legs.forEach(l => l.setLatLngs([r.g, end])); area?.addTo(results); town(c, n, animate); };
    if (animate) trip = { from: r.g, to: end, legs }; else arrive();
  });
  if (fit && seen.length) frameResults(seen);
  if (!animate) { onArrive?.(); return () => {}; }
  return runTrip(trip, { onTravel, onArrive() { arrive(); onArrive?.(); } });
}

function frameResults(seen) {
  const bounds = seen.reduce((a, b) => a.extend(b), L.latLngBounds(seen[0].getSouthWest(), seen[0].getNorthEast()));
  const pad = padding(64), free = innerHeight - $('top').offsetHeight - $('sheet').offsetHeight;
  pad.paddingTopLeft[0] += 20; pad.paddingBottomRight[0] += 24;   // botões à direita
  pad.paddingTopLeft[1] += 40;                                    // altura do pino
  pad.paddingBottomRight[1] += free < 260 ? 12 : 24;              // nome embaixo do pino
  fly(bounds, { ...pad, maxZoom: IN_CLAUDE ? 10 : 13, duration: reduceMotion ? 0 : FLY });
}

/* espera a câmera chegar e desenha o trajeto; a duração acompanha o tamanho dele na tela */
const FLY = .55;
function runTrip({ from, to, legs }, { onTravel, onArrive }) {
  let raf = 0, timer = 0, t0 = 0;
  const go = () => {
    map.off('moveend', go); clearTimeout(timer);
    if (t0) return;
    t0 = performance.now();
    const a = map.project(from), b = map.project(to), zoom = map.getZoom();
    const ms = legs.length ? Math.min(1000, Math.max(420, 300 + a.distanceTo(b) * 1.8)) : 120;
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      if (t >= 1) { onArrive(); return; }
      const at = map.unproject(a.add(b.subtract(a).multiplyBy(k)), zoom);
      for (const l of legs) l.setLatLngs([from, at]);
      onTravel(k);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  onTravel(0);
  map.on('moveend', go);
  timer = setTimeout(go, FLY * 1000 + 250);   // se a câmera não precisar se mover, não há moveend
  return () => { map.off('moveend', go); clearTimeout(timer); cancelAnimationFrame(raf); t0 ||= 1; };
}
