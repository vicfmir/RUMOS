import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, record, streak, summary } from '../js/history.js';

const play = list => list.reduce((h, [mode, day, total]) => record(h, { mode, day, total }), null);

test('dias do calendário passam por virada de mês, de ano e ano bissexto', () => {
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('a sequência conta dias seguidos, com Brasil ou Estado', () => {
  const h = play([['dia', '2026-12-30', 800], ['uf', '2026-12-31', 700], ['dia', '2027-01-01', 900], ['uf', '2027-01-01', 500]]);
  assert.equal(streak(h, '2027-01-01'), 3);
  assert.equal(streak(h, '2027-01-02'), 3, 'ainda dá para jogar hoje');
  assert.equal(streak(h, '2027-01-03'), 0, 'perdeu um dia');
  assert.equal(streak(null, '2027-01-01'), 0);
});

test('média e recorde são separados por desafio', () => {
  const h = play([['dia', '2026-12-20', 600], ['dia', '2026-12-22', 801], ['uf', '2026-12-22', 0]]);
  assert.deepEqual(summary(h, 'dia'), { average: 701, best: 801 });
  assert.deepEqual(summary(h, 'uf'), { average: 0, best: 0 });
  assert.equal(summary(null, 'dia'), null);
});
