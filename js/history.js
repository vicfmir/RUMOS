/* Histórico dos desafios diários neste aparelho: sequência de dias, média e recorde.
   Formato salvo: { dia: { 'AAAA-MM-DD': total }, uf: {…} }. */

/* contas de calendário em UTC, para o horário de verão não pular nem repetir um dia */
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const record = (history, { mode, day, total }) => ({ ...history, [mode]: { ...history?.[mode], [day]: total } });

/* dias seguidos com pelo menos um desafio diário terminado, Brasil ou Estado.
   Quem ainda não jogou hoje mantém a sequência até a meia-noite. */
export function streak(history, today) {
  const played = day => ['dia', 'uf'].some(mode => day in (history?.[mode] || {}));
  let day = played(today) ? today : addDays(today, -1), n = 0;
  while (played(day)) { n++; day = addDays(day, -1); }
  return n;
}

/* média e recorde de um dos desafios diários */
export function summary(history, mode) {
  const totals = Object.values(history?.[mode] || {});
  if (!totals.length) return null;
  return { average: Math.round(totals.reduce((a, b) => a + b, 0) / totals.length), best: Math.max(...totals) };
}
