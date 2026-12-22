/* Mapa Leaflet: fundo, palpite arrastável e desenho do resultado. */
import { BRAZIL, IN_CLAUDE, RELIEF, SATELLITE } from './config.js';
import { cities, shapeOf } from './data.js';
import { pinSvg } from './graphics.js';
import { $, esc, reduceMotion } from './util.js';

const L = window.L;
let map, results, guess = null;

const pinIcon = (kind, { label, drop } = {}) => L.divIcon({
  className: 'pin' + (drop ? ' drop' : ''), iconSize: [36, 46], iconAnchor: [18, 44], html: pinSvg(kind, label),
});

export function createMap(onPick) {
  if (map) return;
  map = L.map('map', {
    zoomSnap: .25, minZoom: 3, maxZoom: IN_CLAUDE ? 10 : 17, maxBounds: [[-45, -95], [16, -20]], zoomControl: false,
  });
  map.attributionControl.setPrefix(false);
  if (IN_CLAUDE) {
    L.imageOverlay(RELIEF.url, RELIEF.bounds, { attribution: 'Relevo: Natural Earth' }).addTo(map);
    map.getContainer().classList.add('relief');
  } else {
    L.tileLayer(SATELLITE, { maxZoom: 17, attribution: 'Imagens: Esri, Maxar, Earthstar Geographics' }).addTo(map);
  }
  map.fitBounds(BRAZIL);
  results = L.layerGroup().addTo(map);
  map.on('click', e => onPick(e.latlng));
  $('zoomIn').onclick = () => map.zoomIn();
  $('zoomOut').onclick = () => map.zoomOut();
}

/* área livre entre o cartão da pergunta e o painel de baixo */
const padding = (side = 20) => {
  const top = $('top').offsetHeight, bottom = $('sheet').offsetHeight;
  return { paddingTopLeft: [side, top + 12], paddingBottomRight: [side, bottom + 12] };
};

export function frameHome(bounds, animate = true) {
  map.flyToBounds(bounds || BRAZIL, { ...padding(12), duration: reduceMotion || !animate ? 0 : .6 });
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

/* um resultado (com nomes) ou a partida inteira (pinos numerados) */
export function drawResults(list, { fit, summary }) {
  clearResults();
  const seen = [];
  list.forEach((r, i) => {
    const c = cities[r.c], home = [c.lat, c.lng], shape = shapeOf(r.c), n = summary ? i + 1 : '';
    if (shape) {
      const rings = shape.rings.map(f => Array.from({ length: f.length / 2 }, (_, k) => [f[k * 2 + 1], f[k * 2]]));
      const area = L.polygon(rings.map(x => [x]), { className: 'muni', interactive: false }).addTo(results);
      seen.push(area.getBounds());
    }
    if (r.d > 0) {
      const line = [r.g, [r.np[1], r.np[0]]];
      L.polyline(line, { className: 'miss under', interactive: false }).addTo(results);
      L.polyline(line, { className: 'miss', interactive: false }).addTo(results);
    }
    const mine = L.marker(r.g, { icon: pinIcon('guess', { label: n }), interactive: false }).addTo(results);
    if (!summary && r.d > 0 && r.w >= 0) label(mine, cities[r.w].name, 'mine');
    label(L.marker(home, { icon: pinIcon('city', { label: n, drop: fit }), interactive: false, zIndexOffset: 500 }).addTo(results), c.name);
    seen.push(L.latLngBounds([home, r.g]));
  });
  if (!fit || !seen.length) return;
  const bounds = seen.reduce((a, b) => a.extend(b), L.latLngBounds(seen[0].getSouthWest(), seen[0].getNorthEast()));
  const pad = padding(64);
  pad.paddingTopLeft[0] += 20; pad.paddingBottomRight[0] += 24;   // nomes embaixo dos pinos e botões à direita
  pad.paddingTopLeft[1] += 40; pad.paddingBottomRight[1] += 24;
  map.flyToBounds(bounds, { ...pad, maxZoom: IN_CLAUDE ? 10 : 13, duration: reduceMotion ? 0 : .8 });
}
