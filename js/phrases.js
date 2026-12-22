/* Frases que dão escala à distância do palpite. */
import { fmtKm, num } from './util.js';

function approx(n) {
  if (n < 10) return num(Math.round(n * 10) / 10);
  const m = 10 ** (Math.floor(Math.log10(n)) - 1);
  return num(Math.round(n / m) * m);
}
function duration(h) {
  if (h < 1) {
    const min = h < 1 / 6 ? Math.max(1, Math.round(h * 60)) : Math.round(h * 6) * 10;
    return min === 1 ? '1 minuto' : `${min} minutos`;
  }
  if (h < 48) { const r = Math.round(h); return r === 1 ? '1 hora' : `${r} horas`; }
  return `${num(Math.round(h / 24))} dias`;
}
const count = (x, one, many) => { const v = x < 10 ? Math.max(1, Math.round(x)) : approx(x); return `${v} ${v === 1 ? one : many}`; };
const times = x => `${approx(x)} ${x < 1.05 ? 'vez' : 'vezes'}`;
const share = (d, total) => Math.max(1, Math.round(d / total * 100)) + '%';

/* [de km, até km, frase]. Medidas: campo 105 m, piscina olímpica 50 m, Cristo Redentor 38 m,
   ônibus 12 m, Sapucaí 700 m, praia de Copacabana 4 km, Av. Paulista 2,8 km, ponte Rio-Niterói 13,3 km,
   São Silvestre 15 km, maratona 42,195 km, Rio–SP 360 km e Brasília–SP 870 km em linha reta,
   Oiapoque ao Chuí cerca de 4.400 km, rio Amazonas 6.992 km. Velocidades: a pé 5, bicicleta 15,
   carro 80, avião 800 e preguiça 0,24 km/h. */
const PHRASES = [
  [0, 5, d => `São ${count(d*1000/105,'campo','campos')} de futebol de distância.`],
  [0, 5, d => `Dá ${count(d*1000/50,'piscina olímpica','piscinas olímpicas')}, uma atrás da outra.`],
  [0, 3, d => `São ${count(d*1000/38,'Cristo Redentor deitado','Cristos Redentores deitados')} em fila.`],
  [0, 6, d => `São ${count(d*1000/12,'ônibus','ônibus')} enfileirados no trânsito.`],
  [0, 2, d => `Dá para ir a pé em ${duration(d/5)}. Quase vizinho!`],
  [0.7, 15, d => `É como desfilar ${times(d/0.7)} a Sapucaí inteira.`],
  [4, 40, d => `Dá ${count(d/4,'praia de Copacabana','praias de Copacabana')} em fila.`],
  [2.8, 30, d => `São ${count(d/2.8,'avenida Paulista','avenidas Paulistas')} de ponta a ponta.`],
  [3, 80, d => `Uma caminhada de ${duration(d/5)}.`],
  [20, 150, d => `São ${count(d/13.3,'ponte Rio-Niterói','pontes Rio-Niterói')} enfileiradas.`],
  [5, 120, d => `De bicicleta, dá ${duration(d/15)} pedalando.`],
  [15, 200, d => `Dá ${count(d/15,'corrida de São Silvestre','corridas de São Silvestre')}.`],
  [63, 400, d => `São ${count(d/42.195,'maratona','maratonas')} seguidas.`],
  [20, 500, d => `Dá ${duration(d/80)} de carro na estrada.`],
  [10, 400, d => `Uma preguiça levaria ${duration(d/0.24)} para chegar lá.`],
  [100, 1500, d => `Dá ${duration(d/80)} de carro, sem parar nem para o pão de queijo.`],
  [100, 3000, d => `A pé, seriam ${duration(d/5)} de caminhada. Leve protetor solar.`],
  [360, 2500, d => `Dá ${times(d/360)} a distância entre Rio e São Paulo.`],
  [300, 6000, d => `Daria ${duration(d/800)} de avião. Aperte o cinto!`],
  [200, 6000, d => `Seriam ${count(d/42.195,'maratona','maratonas')}. Bom treino!`],
  [400, 6000, d => `Uma preguiça levaria ${count(d/0.24/24/30,'mês','meses')} para chegar.`],
  [400, 6000, d => `É ${share(d,4400)} do caminho do Oiapoque ao Chuí.`],
  [870, 6000, d => `Dá ${times(d/870)} a distância entre Brasília e São Paulo.`],
  [1000, 8000, d => `Dá ${share(d,6992)} do rio Amazonas inteiro.`],
  [600, 6000, d => `Pedalando sem parar, ${duration(d/15)} de bicicleta.`],
];
const INSIDE = [
  'Nem precisa de GPS: você está dentro.',
  'Em cheio. Já pode pedir um cafezinho na padaria da praça.',
  'Acertou em casa. O prefeito manda lembranças.',
  'Na mosca! Dá para ir de chinelo.',
  'Você mora aí ou foi pura intuição?',
  'Bem no município. Pode tocar a campainha.',
];

/* a mesma semente devolve sempre a mesma frase */
export function phrase(km, seed) {
  const h = Math.abs(Math.imul(seed + 1, 2654435761)) >>> 0;
  if (km <= 0) return INSIDE[h % INSIDE.length];
  const fit = PHRASES.filter(([from, to]) => km >= from && km < to);
  return fit.length ? fit[h % fit.length][2](km) : `São ${fmtKm(km)} de distância.`;
}
