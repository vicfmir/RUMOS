/* Ranking dos desafios e métricas de uso, no Supabase configurado em config.js. */
import { RANK } from './config.js';
import { esc, store } from './util.js';

const headers = () => ({ apikey: RANK.key, Authorization: 'Bearer ' + RANK.key });
const insert = (table, row, extra = {}) => fetch(`${RANK.url}/rest/v1/${table}`, {
  method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
  body: JSON.stringify(row), ...extra,
});

export async function postScore(row) {
  const r = await insert('scores', row);
  if (!r.ok) throw new Error(`ranking: ${r.status}`);
}

/* Métricas sem cookies: eventos anônimos na tabela events.
   Um código aleatório fica só neste aparelho para contar quem volta no dia seguinte.
   Não guarda IP, nome nem localização. Respeita o Global Privacy Control e não conta a prévia nem testes locais. */
const MUTED = navigator.globalPrivacyControl || /claude|anthropic|localhost|127\.0\.0\.1/.test(location.hostname);
export function track(ev, { mode = null, info = null, score = null } = {}) {
  if (!RANK.url || MUTED) return;
  let aid = store.get('rumos-aid');
  if (!aid) { aid = Math.random().toString(36).slice(2, 12); store.set('rumos-aid', aid); }
  insert('events', { aid, ev, mode, info, score }, { keepalive: true }).catch(() => {});
}

export async function showRanking(el, { code, me, title, limit = 100, empty = 'Ninguém jogou ainda. Seja o primeiro!' }) {
  const put = body => { el.innerHTML = `<h3>${esc(title)}</h3>${body}`; };
  el.hidden = false;
  if (!RANK.url) { title = 'Ranking'; put('<p>O ranking entra no ar em breve.</p>'); return; }
  put('<p>Carregando…</p>');
  try {
    const q = `challenge=eq.${encodeURIComponent(code)}&select=name,total&order=total.desc,created_at.asc&limit=${limit}`;
    const r = await fetch(`${RANK.url}/rest/v1/scores?${q}`, { headers: headers() });
    if (!r.ok) throw new Error(`ranking: ${r.status}`);
    const list = await r.json();
    put(list.length
      ? `<ol>${list.map(x => `<li class="${x.name === me ? 'me' : ''}"><b>${esc(x.name)}</b><span class="tnum">${+x.total}</span></li>`).join('')}</ol>`
      : `<p>${esc(empty)}</p>`);
  } catch { put('<p>Não foi possível carregar o ranking. Tente de novo mais tarde.</p>'); }
}
