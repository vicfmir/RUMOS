/* Telas e fluxo da partida: guess (palpite) → shown (resultado da rodada) → … → end (resumo). */
import { SITE, RANK, UF_NAMES } from './config.js';
import { cities, byCode, cityAt, loadCities, loadState, shapeOf, stateAt } from './data.js';
import { contains, distance, nearest } from './geo.js';
import { friendsArt, lockArt, resultMap, scoreBar, stateArt, trainingArt, unlockArt } from './graphics.js';
import { record, streak, summary } from './history.js';
import * as view from './map.js';
import { phrase } from './phrases.js';
import { postScore, showRanking, track } from './ranking.js';
import {
  BONUS_NAMES, MAX_TIPS, MULT, TIERS, TIER_NAMES, TIPS, band, bonus, brazilCurve, canTip, drawBrazil, drawOne, drawState,
  emoji, nearestBigCity, percent, rankTitle, stateFrame, tipCost, tipsFor, ufOfDay, verdict,
} from './rules.js';
import { $, countUp, esc, fmtKm, icon, longDate, num, plain, shortDate, store, today } from './util.js';

/* As chaves e os campos salvos vêm das versões anteriores: mudar qualquer um apaga o progresso de quem já joga. */
const KEYS = { dia: 'cade-dia3', uf: 'rumos-uf', best: 'cade-best', hint: 'cade-hint', drag: 'rumos-drag', name: 'rumos-name', made: 'rumos-made', draft: 'rumos-mk', history: 'rumos-hist' };
const saveKey = g => g.mode === 'amigo' ? 'rumos-ch-' + g.code : KEYS[g.mode];

/* Partida: mode, day, q (cidades), i (rodada), res (resultados), phase, g (palpite [lat, lon]),
   curve (curva de pontos), b (área do mapa), tips (dicas usadas: rodada e tipo), uf, who e code (desafio entre amigos).
   Resultado: c (cidade), g, d (km até a divisa), np (ponto da divisa [lon, lat]), p (%), p0 (% sem bônus),
   bo (bônus), tips (dicas usadas na cidade), w (município marcado) e pts. */
let S = null;

const isTraining = () => S.mode === 'livre';
const tierOf = i => isTraining() ? cities[S.q[i]].tier : TIERS[i];
const multOf = i => isTraining() ? 1 : MULT[i];
const total = (g = S) => g.res.reduce((sum, r) => sum + r.pts, 0);
const modeName = g => ({
  dia: 'Desafio diário - Brasil', uf: `Desafio diário - ${UF_NAMES[g.uf]}`, amigo: `Desafio de ${g.who}`, livre: 'Treino',
})[g.mode];
/* um resultado do Brasil só vale se as cidades ainda forem as do dia (o dia pode ter sido sorteado de novo) */
const isCurrent = g => g.day === today() && (g.mode !== 'dia' || String(g.q) === String(drawBrazil(cities, g.day)));
const finishedToday = key => { const g = store.get(key); return g?.phase === 'end' && isCurrent(g) ? g : null; };
/* partida de hoje que ficou pela metade: recarregar a página ou trocar de modo não perde os palpites */
const underway = key => { const g = store.get(key); return g?.curve && g.phase !== 'end' && g.day === today() && isCurrent(g) ? g : null; };
/* o desafio do estado abre depois do desafio do Brasil do mesmo dia; quem já tinha começado o estado continua */
const stateLocked = () => !finishedToday(KEYS.dia) && !finishedToday(KEYS.uf) && !underway(KEYS.uf);
const keepGame = () => { if (!isTraining()) store.set(saveKey(S), S); };
const event = (ev, extra) => track(ev, { mode: S?.mode, ...extra });
const snapshot = () => window.claude?.hot?.snapshot?.(() => S);

/* ---------- partida ---------- */
function start(mode, invite = {}) {
  if (mode === 'uf' && stateLocked()) { toast('Termine o Desafio Brasil de hoje para liberar o do Estado'); return; }
  const day = today();
  const g = { mode, day, q: [], i: 0, res: [], tips: [], phase: 'guess', g: null, curve: brazilCurve(day), b: null, uf: null, who: invite.who, code: invite.code };
  if (mode === 'uf') {
    g.uf = ufOfDay(Object.keys(UF_NAMES), day);
    g.q = drawState(cities, g.uf, day);
    ({ bounds: g.b, curve: g.curve } = stateFrame(cities, g.uf, day));
  } else if (mode === 'amigo') g.q = invite.q;
  else if (mode === 'livre') g.q = [drawOne(cities, [])];
  else g.q = drawBrazil(cities, day);

  const saved = mode !== 'livre' && store.get(saveKey(g));
  closeScreens();
  if (saved && saved.phase === 'end' && (mode === 'amigo' || isCurrent(saved))) {
    S = saved;
    view.clearGuess();
    render(); showEnd();
    loadShapes().then(() => { if (S === saved) drawSummary(false); });
    return;
  }
  const paused = mode !== 'livre' && underway(saveKey(g));
  if (paused) { resume(paused); return; }
  S = g;
  view.clearGuess();
  prefetch(); render(); view.frameHome(S.b); showHint(); event('inicio');
}
async function resume(game) {
  S = game;
  view.clearGuess();
  await loadShapes();
  if (S !== game) return;   // trocou de modo enquanto carregava
  prefetch(); render();
  if (S.phase === 'guess') view.frameHome(S.b); else view.drawResults([S.res[S.i]], { fit: true });
}
const loadShapes = () => Promise.allSettled([...new Set(S.q.map(i => cities[i].uf))].map(loadState));
/* adianta a divisa da próxima cidade para o resultado sair na hora */
function prefetch() { const c = cities[S.q[S.res.length]]; if (c) loadState(c.uf).catch(() => {}); }

/* e a do estado onde o pino está, para dizer o nome do município marcado */
function prefetchGuess() { const uf = stateAt([S.g[1], S.g[0]]); if (uf) loadState(uf).catch(() => {}); }

function setGuess({ lat, lng }) {
  if (S?.phase !== 'guess' || $('go').dataset.busy) return;
  closeTips();
  const first = !S.g;
  S.g = [lat, lng];
  $('toast').classList.remove('on');
  prefetchGuess();
  view.placeGuess(S.g, p => { S.g = [p.lat, p.lng]; prefetchGuess(); snapshot(); });
  if (!first) { snapshot(); return; }
  renderSheet();
  if (!store.get(KEYS.drag)) { store.set(KEYS.drag, 1); toast('Arraste o pino para ajustar'); }
}

async function confirmGuess() {
  const game = S, go = $('go'), ci = S.q[S.i], city = cities[ci], at = S.g, point = [at[1], at[0]];
  $('toast').classList.remove('on');
  go.disabled = true; go.dataset.busy = 1; go.textContent = 'Calculando…';
  try {
    await loadState(city.uf).catch(() => {});
    const shape = shapeOf(ci), home = [city.lng, city.lat];
    let d = 0, np = point;
    if (!shape) { d = Math.max(0, distance(point, home) - 5); np = home; }
    else if (!contains(shape, point)) ({ km: d, point: np } = nearest(shape, point));
    const guessUf = d > 0 ? stateAt(point) : city.uf;
    const w = d > 0 ? await cityAt(point, guessUf) : ci;
    if (S !== game) return;   // trocou de modo enquanto calculava
    const p0 = percent(d, S.curve);
    const tips = tipsAt(S.i), cost = tipCost(tips);
    const bo = d > 0 && !cost ? bonus({ percent: p0, city, guess: point, guessUf, tier: tierOf(S.i), mode: S.mode }) : null;
    const p = Math.max(0, p0 + (bo?.v || 0) - cost);
    S.res.push({ c: ci, g: at, d, np, p, p0, bo, tips, w, pts: p * multOf(S.i) });
    S.phase = 'shown'; S.g = null;
    view.clearGuess();
    if (isTraining()) S.q.push(drawOne(cities, S.q));
    prefetch(); keepGame();
  } finally { delete go.dataset.busy; }
  render(true);
}

/* ---------- dicas ---------- */
const tipsAt = i => (S.tips || []).filter(t => t.i === i).map(t => t.kind);
function closeTips() { $('tips').hidden = true; $('tipBtn').setAttribute('aria-expanded', 'false'); }
function renderTips() {
  const used = S.tips || [], kinds = tipsFor(S.mode), left = Math.min(MAX_TIPS - used.length, kinds.filter(k => canTip(used, S.mode, k)).length);
  const show = S.phase === 'guess' && kinds.length > 0;
  $('tipBtn').hidden = !show;
  if (!show) closeTips();
  $('tipBtn').disabled = !left;
  $('tipBtn').innerHTML = `${icon('lightbulb')}<span>Dicas <small>${left ? `${left} ${left === 1 ? 'restante' : 'restantes'}` : 'acabaram'}</small></span>`;
  if (!left) closeTips();
  $('tips').innerHTML = `<div class="tips-top"><p>Desconta desta cidade e tira o bônus dela.</p><button class="icon" data-close aria-label="Fechar dicas">${icon('x')}</button></div>${kinds.map(k =>
    `<button data-tip="${k}"${canTip(used, S.mode, k) ? '' : ' disabled'}>${TIPS[k].name}<span class="tnum">${used.some(t => t.kind === k) ? 'usada' : `−${TIPS[k].cost}%`}</span></button>`).join('')}`;
  /* o que as dicas mostram vale da pergunta até o resultado da mesma cidade */
  const now = S.phase === 'end' ? [] : tipsAt(S.i), c = cities[S.q[S.i]];
  view.showBorder(S.uf || (now.includes('uf') ? c.uf : now.includes('br') ? 'BR' : null));
  const near = S.phase === 'guess' && now.includes('city') ? cities[nearestBigCity(cities, S.q[S.i])] : null;
  $('near').hidden = !near;
  $('near').textContent = near ? `Cidade grande mais próxima: ${near.name} ${near.uf}` : '';
}
$('tipBtn').onclick = () => {
  const open = $('tips').hidden;
  $('tips').hidden = !open; $('tipBtn').setAttribute('aria-expanded', open);
};
$('tips').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { closeTips(); $('tipBtn').focus(); return; }
  const kind = e.target.closest('[data-tip]')?.dataset.tip;
  if (!kind || S?.phase !== 'guess' || $('go').dataset.busy || !canTip(S.tips || [], S.mode, kind)) return;
  S.tips = [...(S.tips || []), { i: S.i, kind }];
  keepGame();   // recarregar a página não devolve a dica
  closeTips(); renderTips(); snapshot();
  $('live').textContent = kind === 'city' ? $('near').textContent : `${TIPS[kind].name} no mapa.`;
  if (kind !== 'city') view.frameHome(S.b);
});

const isDaily = g => g.mode === 'dia' || g.mode === 'uf';
const keepDaily = g => store.set(KEYS.history, record(store.get(KEYS.history), { mode: g.mode, day: g.day, total: total(g) }));

function next() {
  if (isTraining() || S.i < 4) {
    S.i++; S.phase = 'guess'; keepGame();
    render(); view.frameHome(S.b);
    return;
  }
  S.phase = 'end';
  keepGame();
  if (isDaily(S)) keepDaily(S);
  event('fim', { score: total(), info: S.res.map(r => r.p + (r.tips || []).map(k => k[0]).join('')).join(',') });   // % e dicas de cada cidade, para calibrar os pontos
  if (total() > (store.get(KEYS.best) || 0)) store.set(KEYS.best, total());
  render(); showEnd({ unlocked: S.mode === 'dia' && !finishedToday(KEYS.uf) && !underway(KEYS.uf) });
}

/* ---------- placa da pergunta e passagem do resultado ---------- */
function render(fresh) {
  const training = isTraining(), end = S.phase === 'end', i = S.i, c = cities[S.q[i]];
  stopTrip();
  document.body.classList.remove('idle');
  document.body.classList.toggle('treino', training);
  renderTips();
  showScore(fresh ? S.res.slice(0, -1) : S.res);
  $('round').textContent = end ? 'Partida concluída' : training ? `Treino, cidade ${i + 1}`
    : `Cidade ${i + 1} de 5` + (S.mode === 'uf' ? `, ${UF_NAMES[S.uf]}` : '');
  $('tier').textContent = TIER_NAMES[tierOf(i)] + (training ? '' : ` ×${MULT[i]}`);
  $('city').textContent = end ? `${total()} pontos` : c.name;
  $('uf').textContent = c.uf;
  $('uf').hidden = $('tier').hidden = end;
  $('popl').hidden = S.phase !== 'shown' || !c.pop;
  $('popl').textContent = `${num(c.pop)} habitantes`;
  renderSheet(fresh);
  if (S.phase === 'guess') view.clearResults();
  else if (S.phase === 'shown') showTrip(S.res[i], fresh);
  else drawSummary(false);
}
function showScore(results) {
  $('score').innerHTML = `${total({ res: results })}<small> / 1000</small>`;
  $('prog').innerHTML = scoreBar(results, S.phase === 'guess' ? S.i : -1);
}
const drawSummary = fit => view.drawResults(S.res, { fit, summary: true });

function renderSheet(fresh) {
  const go = $('go'), guess = S.phase === 'guess';
  $('ticket').hidden = S.phase !== 'shown';
  $('mCopy').hidden = S.phase !== 'end';
  go.classList.toggle('second', S.phase === 'end');
  if (S.phase === 'end') resetCopy($('mCopy'));
  go.disabled = guess && !S.g;
  go.textContent = guess ? (S.g ? 'Confirmar palpite' : 'Toque no mapa para marcar')
    : S.phase === 'end' ? 'Ver resumo' : isTraining() || S.i < 4 ? 'Próxima cidade' : 'Ver resultado';
  if (S.phase === 'shown') renderTicket(fresh);
  snapshot();
}

/* a dica desconta pontos, mas não muda o quanto o palpite chegou perto */
const aim = r => r.tips?.length ? r.p0 : r.p;
const tipLine = r => `${r.p0}% − ${tipCost(r.tips)}% ${r.tips.length > 1 ? 'das dicas' : 'da dica'}`;
const place = (name, uf) => `<b>${esc(name)}</b>${uf ? ` <i>${uf}</i>` : ''}`;
function renderTicket(fresh) {
  const r = S.res[S.i], c = cities[r.c], training = isTraining(), hit = r.d <= 0;
  const from = r.w >= 0 ? place(cities[r.w].name, cities[r.w].uf) : place(r.w === -1 ? 'Fora do Brasil' : 'Seu palpite');
  const fun = phrase(r.d, r.c * 31 + S.i), points = r.pts === 1 ? 'ponto' : 'pontos';
  $('ticket').className = 'ticket' + (fresh ? ' entering' : ' landed');
  $('ticket').innerHTML = `${hit ? '' : `<dl class="trip"><div><dt>Você marcou</dt><dd>${from}</dd></div><div class="leg"><span class="tnum" id="tripKm">${fmtKm(r.d)}</span><i></i></div><div><dt>Era aqui</dt><dd>${place(c.name, c.uf)}</dd></div></dl>`}
<div class="tk-main"><div><strong>${verdict(aim(r))}</strong>${r.bo ? `<span class="bonus">Bônus de ${r.bo.v}%: ${BONUS_NAMES[r.bo.n]}</span>` : r.tips?.length ? `<span class="bonus">${tipLine(r)}</span>` : ''}</div>
<p class="stamp tnum" style="--c:var(--b${band(r.p)})"><b>${r.p}<small>%</small></b>${training ? '' : `<span>×${MULT[S.i]}</span>`}</p></div>
<p class="fun">${esc(fun)}</p>${training ? '' : `<p class="calc tnum">${MULT[S.i] > 1 ? `${r.p} × ${MULT[S.i]} = ` : ''}${r.pts} ${points}</p>`}`;
  if (!fresh) return;
  const where = hit ? 'Dentro do município' : `${fmtKm(r.d)} da divisa. ${r.w >= 0 ? `Você marcou em ${cities[r.w].name}` : r.w === -1 ? 'Você marcou fora do Brasil' : ''}`;
  $('live').textContent = `${verdict(aim(r))} ${r.p} por cento${training ? '' : `${MULT[S.i] > 1 ? `, vezes ${MULT[S.i]}` : ''}, ${r.pts} ${points}`}. ${where}. ${fun}`;
}

/* O tracejado sai do palpite e vai até a cidade. A passagem acompanha: o mesmo trecho se desenha,
   os quilômetros contam junto e o selo com a nota cai na chegada. O botão já funciona desde o começo. */
let stopTrip = () => {};
function showTrip(r, fresh) {
  const ticket = $('ticket'), km = $('tripKm');
  const stop = view.drawResults([r], {
    fit: fresh, travel: fresh,
    onTravel(k) {
      ticket.style.setProperty('--k', k);
      if (km) km.textContent = `${num(Math.round(r.d * k))} km`;
    },
    onArrive() {
      ticket.style.setProperty('--k', 1);
      if (km) km.textContent = fmtKm(r.d);
      ticket.classList.replace('entering', 'landed');
      showScore(S.res);
    },
  });
  stopTrip = () => { stop(); stopTrip = () => {}; };
}

/* ---------- fim da partida ---------- */
function showEnd({ unlocked = false } = {}) {
  const t = total();
  $('endTitle').textContent = rankTitle(t);
  $('endSub').textContent = `${modeName(S)} · ${longDate(S.day)}`;
  drawStats();
  $('endBar').innerHTML = scoreBar(S.res);
  $('endMap').innerHTML = resultMap(S);
  $('rows').innerHTML = S.res.map((r, i) => {
    const c = cities[r.c];
    const miss = r.d <= 0 ? 'dentro do município' : fmtKm(r.d) + (r.w >= 0 ? ` · marcou em ${cities[r.w].name}` : r.w === -1 ? ' · marcou fora do Brasil' : '');
    return `<li style="--c:var(--b${band(r.p)})"><span class="n">${i + 1}</span><div><b>${esc(c.name)} <i>${c.uf}</i></b><span class="km tnum">${r.tips?.length ? icon('lightbulb') : ''}${r.d <= 0 ? 'na mosca' : fmtKm(r.d)}</span><small>${esc(miss)}</small>${r.bo ? `<small class="bn">${r.p0}% + ${r.bo.v}% ${BONUS_NAMES[r.bo.n]}</small>` : r.tips?.length ? `<small class="bn">${tipLine(r)}</small>` : ''}</div><em class="tnum" aria-label="${r.p} de 100${MULT[i] > 1 ? `, vale ${MULT[i]} vezes` : ''}">${r.p}<span class="x">×${MULT[i]}</span></em></li>`;
  }).join('');
  drawRankEntry();
  $('moreModes').innerHTML = modeTiles(S.mode, unlocked);
  prepareShare(S, $('copy'), $('wa'), $('xx'), $('copied'));
  openScreen('end');
  countUp($('endTotal'), t, 900);
}

function drawStats() {
  const el = $('stats'), history = store.get(KEYS.history), sum = isDaily(S) && summary(history, S.mode);
  el.hidden = !sum;
  if (!sum) return;
  const days = streak(history, today());
  el.innerHTML = [['Sequência', days, days === 1 ? 'dia' : 'dias'], ['Média', sum.average, ''], ['Recorde', sum.best, '']]
    .map(([name, value, unit]) => `<div><dt>${name}</dt><dd class="tnum">${value}${unit ? ` <small>${unit}</small>` : ''}</dd></div>`).join('');
}

const whatsapp = text => 'https://api.whatsapp.com/send?text=' + encodeURIComponent(text);   // o wa.me estraga os emojis no Android
function shareText(g) {
  const head = g.mode === 'uf' ? UF_NAMES[g.uf] : g.mode === 'amigo' ? `Desafio de ${g.who}` : 'Brasil 🇧🇷';
  return [`RUMO - ${head}`, `Desafio ${shortDate(g.day)}`, g.res.map(r => r.p + emoji(r.p) + (r.tips?.length ? '💡' : '')).join(' '), `Score: ${total(g)}`,
    g.mode === 'amigo' ? `${SITE}#desafio-${g.code}` : SITE].join('\n');
}
async function copyTo(button, text, done) {
  try { await navigator.clipboard.writeText(text); } catch { return false; }
  button.innerHTML = icon('check') + done;
  return true;
}
const resetCopy = button => { button.innerHTML = icon('copy') + 'Copiar resultado'; };
/* o mesmo compartilhar aparece no resumo, no mapa depois do resumo e no início de quem já jogou hoje */
let doneToday = null;
function prepareShare(game, copy, wa, x, message) {
  const text = shareText(game);
  resetCopy(copy); message.textContent = '';
  wa.href = whatsapp(text);
  x.href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(text);
}
async function copyResult(game, button, tell) {
  const text = shareText(game);
  track('compartilhar', { mode: game.mode, info: 'copiar' });
  tell(await copyTo(button, text, 'Copiado') ? 'Agora é só colar.' : 'Não deu para copiar. Selecione o texto: ' + text);
}
$('copy').onclick = () => copyResult(S, $('copy'), t => { $('copied').textContent = t; });
$('dCopy').onclick = () => copyResult(doneToday, $('dCopy'), t => { $('dCopied').textContent = t; });
$('mCopy').onclick = () => copyResult(S, $('mCopy'), toast);
for (const [id, info] of [['wa', 'whatsapp'], ['xx', 'x'], ['dWa', 'whatsapp'], ['dXx', 'x']]) {
  $(id).addEventListener('click', () => track('compartilhar', { mode: (S || doneToday).mode, info }));
}

function drawRankEntry() {
  const el = $('rk');
  el.hidden = S.mode !== 'amigo' || !RANK.url;
  if (el.hidden) return;
  const game = S, me = store.get('rumos-rk-' + S.code), title = 'Ranking de hoje';
  if (me || S.day !== today()) { showRanking(el, { code: S.code, me, title }); return; }
  el.innerHTML = `<h3>Entre no ranking</h3><p>Coloque seu nome para aparecer no ranking de hoje do desafio de ${esc(S.who)}.</p>
<form><input maxlength="20" autocomplete="nickname" aria-label="Seu nome" placeholder="Seu nome" required><button>Entrar</button></form>`;
  const form = el.querySelector('form'), input = form.elements[0], button = form.elements[1];
  input.value = store.get(KEYS.name) || '';
  form.onsubmit = async e => {
    e.preventDefault();
    const name = input.value.trim().slice(0, 20);
    if (!name) return;
    button.disabled = true; button.textContent = 'Enviando…';
    try {
      await postScore({ challenge: game.code, day: game.day, name, total: total(game), rounds: game.res.map(r => r.p) });
      store.set('rumos-rk-' + game.code, name); store.set(KEYS.name, name);
      event('ranking', { score: total(game) });
      showRanking(el, { code: game.code, me: name, title });
    } catch {
      button.disabled = false; button.textContent = 'Tentar de novo';
      el.querySelector('p').textContent = 'Não foi possível entrar no ranking. Verifique a conexão e tente de novo.';
    }
  };
}

/* ---------- modos e menu ---------- */
function modeList(current) {
  const dia = finishedToday(KEYS.dia), uf = finishedToday(KEYS.uf);
  const done = g => `Feito hoje: ${total(g)} pontos`, half = { dia: underway(KEYS.dia), uf: underway(KEYS.uf) };
  return [
    ['dia', 'Desafio diário - Brasil', dia ? done(dia) : half.dia ? stoppedAt(half.dia) : 'As mesmas 5 cidades para todo mundo', dia],
    ['uf', 'Desafio diário - Estado', uf ? `${UF_NAMES[uf.uf]}. ${done(uf)}` : half.uf ? `${UF_NAMES[half.uf.uf]}. ${stoppedAt(half.uf)}` : stateLocked() ? 'Termine o do Brasil para liberar' : 'Um estado por dia. Clique para descobrir', uf, stateLocked()],
    madeToday() ? ['make', 'Seu desafio de hoje', 'Veja o ranking de quem já jogou'] : ['make', 'Desafie seus amigos!', 'Escolha 5 cidades e mande o link'],
    ['livre', 'Treino', 'Todas as dificuldades, sem placar final'],
  ].map(([id, name, sub, ok, locked]) =>
    `<button data-go="${id}" class="mode${id === current ? ' cur' : ''}"${id === current ? ' aria-current="true"' : ''}${locked ? ' aria-disabled="true"' : ''}><b>${name}</b>${ok ? icon('check') : locked ? icon('lock') : ''}<small>${esc(sub)}</small></button>`).join('');
}
const stoppedAt = g => g.res.length < 5 ? `Continue da cidade ${g.res.length + 1}\u00a0de\u00a05` : 'Falta só ver o resultado';
/* atalhos com desenho para os outros modos, no início e no fim da partida */
function modeTiles(current, unlocked) {
  const locked = stateLocked();
  const dia = finishedToday(KEYS.dia), uf = finishedToday(KEYS.uf), half = { dia: underway(KEYS.dia), uf: underway(KEYS.uf) };
  return [
    madeToday() ? ['make', 'Seu desafio de hoje', 'Veja o ranking de quem já jogou', friendsArt] : ['make', 'Desafie seus amigos!', 'Escolha 5 cidades e mande o link', friendsArt],
    ['dia', 'Desafio diário\u00a0- Brasil', dia ? `Você fez ${total(dia)}` : half.dia ? stoppedAt(half.dia) : 'As 5 cidades de hoje', () => stateArt(null)],
    ['uf', 'Desafio diário\u00a0- Estado', uf ? `${UF_NAMES[uf.uf]}: ${total(uf)} pontos` : half.uf ? stoppedAt(half.uf) : locked ? 'Jogue o do Brasil antes' : unlocked ? 'Liberado! Qual será o de hoje?' : 'Qual será o de hoje?',
      () => locked ? lockArt() : unlocked ? unlockArt() : uf || half.uf ? stateArt((uf || half.uf).uf) : stateArt(null, '?')],
    ['livre', 'Treino', 'Jogue quantas quiser', trainingArt],
  ].filter(([id]) => id !== current).map(([id, name, sub, art]) =>
    `<button data-go="${id}" class="tile${id === 'make' ? ' full' : ''}${id === 'uf' && unlocked ? ' fresh' : ''}"${id === 'uf' && locked ? ' aria-disabled="true"' : ''}>${art()}<span><b>${name}</b><small>${esc(sub)}</small></span></button>`).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  closeDrawer();
  if (b.dataset.go === 'make') openMake(); else start(b.dataset.go);
});
let opener = null;
function openDrawer(e) {
  opener = e?.currentTarget;
  $('drawerList').innerHTML = modeList(S?.mode);
  $('drawer').hidden = false; $('menuBtn').setAttribute('aria-expanded', 'true');
  syncInert(); $('drawerNav').focus();
}
function closeDrawer() {
  if ($('drawer').hidden) return;
  $('drawer').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false');
  syncInert(); opener?.focus({ preventScroll: true });
}
$('menuBtn').onclick = openDrawer;
$('drawerBack').onclick = $('drawerClose').onclick = closeDrawer;
$('dHelp').onclick = () => { closeDrawer(); showStart(); $('rules').open = true; };

/* ---------- telas sobre o mapa ---------- */
const SCREENS = ['start', 'end', 'loading', 'make', 'invite'];
const openScreenId = () => SCREENS.find(id => !$(id).hidden);
/* o que está atrás de uma tela aberta sai do teclado e do leitor de tela */
function syncInert() {
  const drawer = !$('drawer').hidden;
  $('game').inert = drawer || !!openScreenId();
  for (const id of SCREENS) $(id).inert = drawer;
}
function closeScreens() { for (const id of SCREENS) $(id).hidden = true; syncInert(); }
function openScreen(id) {
  closeScreens();
  $(id).hidden = false; syncInert();
  const card = $(id).querySelector('.card');
  card.scrollTop = 0; card.focus({ preventScroll: true });
}
function leaveGame() {
  document.body.classList.add('idle');
  document.body.classList.remove('treino');
  view.showBorder(null);
}
function showStart() {
  leaveGame();
  stopTrip(); S = null; view.clearGuess(); view.clearResults();
  if (location.hash.startsWith('#desafio-')) history.replaceState(null, '', location.pathname + location.search);
  const done = doneToday = finishedToday(KEYS.dia), half = underway(KEYS.dia);
  $('dShare').hidden = !done; $('bDia').classList.toggle('second', !!done);
  if (done) prepareShare(done, $('dCopy'), $('dWa'), $('dXx'), $('dCopied'));
  $('lead').textContent = done ? `Hoje você fez ${total(done)} pontos.` : half ? `${stoppedAt(half)}.` : `Ache no mapa as 5 cidades de hoje, ${longDate(today()).replaceAll(' ', '\u00a0')}.`;
  $('bDia').textContent = done ? 'Ver resultado de hoje' : half ? 'Continuar' : 'Iniciar';
  const days = streak(store.get(KEYS.history), today()), run = days > 1 ? `Sequência de ${days} dias. ` : '';
  $('bDiaSub').textContent = done ? run + 'Novas cidades à meia-noite.'
    : run && !finishedToday(KEYS.uf) ? run + 'Jogue hoje para não perder.' : 'Desafio diário - Brasil: igual para todo mundo';
  $('rules').open = false;
  $('startModes').innerHTML = modeTiles('dia');
  openScreen('start');
  view.frameHome(null, { beside: $('start').querySelector('.card') });
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.toggle('over', !!openScreenId());
  $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
function showHint() {
  if (store.get(KEYS.hint)) return;
  store.set(KEYS.hint, 1);
  setTimeout(() => S && !S.g && toast(matchMedia('(pointer: coarse)').matches ? 'Use dois dedos para aproximar o mapa' : 'Use a roda do mouse para aproximar o mapa'), 700);
}

$('go').onclick = () => {
  if (!S) return;
  if (S.phase === 'shown') next();
  else if (S.phase === 'end') showEnd();
  else if (S.g) confirmGuess();
};
$('recenter').onclick = () => {
  if (!S || S.phase === 'guess') view.frameHome(S?.b);
  else if (S.phase === 'end') drawSummary(true);
  else { stopTrip(); view.drawResults([S.res[S.i]], { fit: true }); }
};
$('bDia').onclick = () => start('dia');
for (const b of document.querySelectorAll('[data-home]')) b.onclick = showStart;
const lookAtMap = () => { $('end').hidden = true; syncInert(); drawSummary(true); };
$('endClose').onclick = lookAtMap;
$('end').addEventListener('click', e => { if (e.target.id === 'end') lookAtMap(); });

/* ---------- desafio entre amigos ----------
   O link leva o nome, a data e os códigos IBGE em base 36: #desafio-nome-AAAAMMDD-c1-c2-c3-c4-c5 */
let draft = [], made = null;
const madeToday = () => { const m = store.get(KEYS.made); return m?.day === today() ? m : null; };
const slug = t => plain(t).replace(/[^a-z0-9]/g, '').slice(0, 20) || 'amigo';

function openMake() {
  leaveGame(); stopTrip();
  openScreen('make');
  if (madeToday()) { showMade(madeToday()); return; }
  $('makeT').textContent = 'Desafiar amigos'; $('makeP').textContent = 'Escolha 5 cidades e mande o link. As últimas valem mais pontos.';
  draft = store.get(KEYS.draft) || [];
  $('cname').value = store.get(KEYS.name) || ''; $('csearch').value = ''; $('hits').innerHTML = '';
  $('makeForm').hidden = false; $('makeDone').hidden = true;
  drawPicks();
}
function drawPicks() {
  const full = draft.length === 5;
  $('picks').innerHTML = MULT.map((m, k) => {
    const c = cities[draft[k]];
    return c ? `<li class="on"><span>×${m}</span><b>${esc(c.name)} <i>${c.uf}</i></b><button class="icon" data-rm="${k}" aria-label="Tirar ${esc(c.name)}">${icon('x')}</button></li>`
      : `<li><span>×${m}</span>Escolha uma cidade</li>`;
  }).join('');
  $('searchBox').hidden = full;
  $('mkGo').disabled = !(full && $('cname').value.trim());
  store.set(KEYS.draft, draft);
}
$('picks').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]');
  if (!b) return;
  draft.splice(+b.dataset.rm, 1); drawPicks(); $('csearch').focus();
});
$('cname').addEventListener('input', () => { store.set(KEYS.name, $('cname').value); drawPicks(); });
let searchable = null;
$('csearch').addEventListener('input', () => {
  const t = plain($('csearch').value.trim());
  if (t.length < 2) { $('hits').innerHTML = ''; return; }
  searchable ||= cities.map(c => plain(c.name));
  const starts = [], has = [];
  searchable.forEach((name, i) => {
    if (draft.includes(i)) return;
    const at = name.indexOf(t);
    if (at === 0) starts.push(i); else if (at > 0) has.push(i);
  });
  const byPop = (a, b) => cities[b].pop - cities[a].pop;
  const hits = [...starts.sort(byPop), ...has.sort(byPop)].slice(0, 5);
  $('hits').innerHTML = hits.map(i => `<button data-add="${i}"><b>${esc(cities[i].name)} <i>${cities[i].uf}</i></b><small class="tnum">${num(cities[i].pop)} hab.</small></button>`).join('')
    || '<p class="fine">Nenhuma cidade com esse nome.</p>';
});
$('hits').addEventListener('click', e => {
  const b = e.target.closest('[data-add]');
  if (!b || draft.length >= 5) return;
  draft.push(+b.dataset.add); $('csearch').value = ''; $('hits').innerHTML = '';
  drawPicks();
  if (draft.length < 5) $('csearch').focus(); else $('mkGo').focus();
});
$('mkGo').onclick = () => {
  if (madeToday()) { showMade(madeToday()); return; }
  const day = today();
  const code = [slug($('cname').value), day.replace(/-/g, ''), ...draft.map(i => cities[i].id.toString(36))].join('-');
  const m = { day, url: `${SITE}#desafio-${code}`, code };
  store.set(KEYS.made, m); store.set(KEYS.draft, []);
  showMade(m, true); event('criar_desafio');
};
function showMade(m, fresh) {
  made = m;
  $('mkLink').textContent = m.url;
  $('makeForm').hidden = true; $('makeDone').hidden = false;
  $('makeT').textContent = fresh ? 'Desafio criado!' : 'Seu desafio de hoje';
  $('makeP').textContent = fresh ? 'Mande o link. O ranking aparece aqui conforme a turma joga.' : 'Veja quem já jogou e mande o link para mais gente.';
  /* recém-criado: compartilhar vem primeiro; voltando depois: o ranking vem primeiro */
  const box = $('makeDone'), acts = box.querySelector('.acts');
  if (fresh) box.append($('mkRk')); else box.insertBefore($('mkRk'), acts);
  $('mkCopy').innerHTML = icon('copy') + 'Copiar link';
  $('mkMsg').textContent = fresh ? 'Desafio criado. Ele vale até meia-noite.' : 'Você já criou o desafio de hoje. Amanhã dá para criar outro.';
  $('mkWa').href = whatsapp(`Te desafio no rumo! Escolhi 5 cidades do Brasil. Será que você acha no mapa? Vale só hoje.\n${m.url}`);
  madeRanking();
}
/* o ranking do desafio criado aparece direto, sem precisar procurar (feedback dos testes, 22/12) */
const madeRanking = () => showRanking($('mkRk'), { code: made.code, title: 'Ranking do seu desafio', empty: 'Ninguém jogou ainda. Mande o link para a turma!' });
$('mkWa').addEventListener('click', () => event('compartilhar', { info: 'convite-whatsapp' }));
$('mkCopy').onclick = async () => {
  event('compartilhar', { info: 'convite-copiar' });
  $('mkMsg').textContent = await copyTo($('mkCopy'), made.url, 'Link copiado') ? 'Agora é só colar na conversa.' : 'Não deu para copiar. Selecione o link acima.';
};
$('mkRank').onclick = madeRanking;

function readInvite() {
  const m = /^#desafio-([a-z0-9]{1,20})-(\d{4})(\d\d)(\d\d)((?:-[a-z0-9]{3,6}){5})$/.exec(location.hash);
  if (!m) return null;
  const [, who, y, mo, d, codes] = m, q = codes.slice(1).split('-').map(x => byCode.get(parseInt(x, 36)));
  if (q.includes(undefined) || new Set(q).size < 5) return null;
  return { who: who[0].toUpperCase() + who.slice(1), q, code: `${who}-${y}${mo}${d}${codes}`, day: `${y}-${mo}-${d}` };
}
function showInvite(v) {
  leaveGame();
  const saved = store.get('rumos-ch-' + v.code), played = saved?.phase === 'end' && saved, half = underway('rumos-ch-' + v.code), old = v.day !== today();
  $('invT').textContent = old ? `Desafio de ${v.who} encerrado` : `${v.who} te desafiou!`;
  $('invP').textContent = old ? `Esse desafio valia só em ${longDate(v.day)}.${RANK.url ? ' Veja como ficou o ranking.' : ''}`
    : played ? `Você já jogou e fez ${total(played)} pontos.` : `Ache as 5 cidades que ${v.who} escolheu. Vale até meia-noite. As últimas valem mais pontos.`;
  $('invGo').hidden = old && !played;
  $('invGo').textContent = played ? 'Ver meu resultado' : half ? 'Continuar' : 'Aceitar desafio';
  $('invGo').onclick = () => start('amigo', v);
  $('invRk').hidden = !RANK.url;
  if (RANK.url) showRanking($('invRk'), { code: v.code, me: store.get('rumos-rk-' + v.code), title: old ? 'Ranking final' : 'Ranking de hoje', limit: 5 });
  openScreen('invite');
}

/* ---------- endereço, teclado e virada do dia ---------- */
/* #reset no endereço apaga o progresso salvo neste aparelho (para testes) */
function resetLocal() {
  store.keys().filter(k => /^(cade|rumos)-/.test(k)).forEach(store.remove);
  history.replaceState(null, '', location.pathname + location.search);
  showStart(); toast('Progresso deste aparelho apagado');
}
addEventListener('hashchange', () => {
  if (!cities.length) return;
  if (location.hash === '#reset') { resetLocal(); return; }
  const v = readInvite();
  if (v) showInvite(v);
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('drawer').hidden) closeDrawer(); else if (!$('tips').hidden) { closeTips(); $('tipBtn').focus(); } else if (!$('end').hidden) lookAtMap(); return; }
  const free = document.activeElement === document.body || document.activeElement === $('map');
  if (e.key === 'Enter' && !e.repeat && free && $('drawer').hidden && !openScreenId() && !$('go').disabled) { e.preventDefault(); $('go').click(); }
});
let currentDay = today();
function checkDay() {
  if (today() === currentDay || !cities.length) return;
  currentDay = today();
  if ((S?.mode === 'dia' || S?.mode === 'uf') && S.phase !== 'end') { toast('Virou o dia: as cidades mudaram'); showStart(); return; }
  if (!$('start').hidden) showStart();
  else if (!$('invite').hidden) { const v = readInvite(); if (v) showInvite(v); }
}
setInterval(checkDay, 30000);
addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
new ResizeObserver(() => {
  const root = document.documentElement.style;
  root.setProperty('--top-h', $('top').offsetHeight + 'px'); root.setProperty('--sheet-h', $('sheet').offsetHeight + 'px');
}).observe($('top'));
new ResizeObserver(() => document.documentElement.style.setProperty('--sheet-h', $('sheet').offsetHeight + 'px')).observe($('sheet'));

/* ---------- abertura ---------- */
/* até 22/12/2026, municípios sem contorno gravavam resultados quebrados: apaga esses para a partida poder ser refeita */
function dropBroken() {
  store.keys().filter(k => /^(cade-dia3|rumos-uf|rumos-ch-.*)$/.test(k) && store.get(k)?.res?.some(r => !r.np)).forEach(store.remove);
}
/* a prévia dentro do Claude devolve a partida em andamento depois de uma atualização da página */
const usable = g => g && Array.isArray(g.q) && g.q.every(i => cities[i]) && Array.isArray(g.res) && g.res.every(r => 'pts' in r && r.np)
  && (g.mode === 'livre' || g.day === today() || g.phase === 'end');

/* quem jogou antes de o histórico existir começa com a última partida de cada desafio diário */
function seedHistory() {
  for (const key of [KEYS.dia, KEYS.uf]) {
    const g = store.get(key);
    if (g?.phase === 'end' && !(g.day in (store.get(KEYS.history)?.[g.mode] || {}))) keepDaily(g);
  }
}

async function boot(saved) {
  $('loading').classList.remove('failed');
  $('loadMsg').textContent = 'Carregando o mapa…';
  try { await loadCities(); } catch {
    $('loading').classList.add('failed');
    $('loadMsg').textContent = 'Não foi possível carregar o mapa. Verifique sua conexão e tente de novo.';
    return;
  }
  view.createMap(setGuess);
  dropBroken(); seedHistory();
  const from = /^#desafio-/.test(location.hash) ? 'convite' : referrer();
  if (location.hash === '#reset') resetLocal();
  else if (usable(saved)) {
    S = saved; closeScreens();
    await loadShapes();
    const g = S.g; S.g = null;
    render(S.phase === 'shown');
    if (g) setGuess({ lat: g[0], lng: g[1] });
    if (S.phase === 'end') showEnd();
  } else { const v = readInvite(); if (v) showInvite(v); else showStart(); }
  event('abrir', { info: from });
}
function referrer() {
  try { return new URL(document.referrer).hostname.replace(/^www\./, '').slice(0, 40); } catch { return 'direto'; }
}
$('retry').onclick = () => boot(null);
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
