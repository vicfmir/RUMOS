# rumo

Jogo para achar cidades brasileiras num mapa de satélite. Cada partida tem 5 cidades (fácil, fácil, média, difícil, difícil) com multiplicadores 1, 1, 2, 3 e 3, somando até 1000 pontos. Marcar dentro do município vale 100%; fora dele, a porcentagem cai com a distância até a divisa.

## Código

Site estático, sem etapa de build. Para rodar: `python3 -m http.server` e abrir http://localhost:8000.

| Arquivo | O que tem |
| --- | --- |
| `js/config.js` | endereço do site, Supabase, camadas do mapa |
| `js/app.js` | telas e fluxo da partida |
| `js/rules.js` | sorteio, pontos e bônus |
| `js/geo.js` | distância e ponto dentro do município |
| `js/data.js` | carga das cidades e das divisas |
| `js/map.js`, `js/graphics.js` | mapa, pinos, barra de pontos e minimapa |
| `js/phrases.js` | frases de distância |
| `js/history.js` | sequência de dias, média e recorde |
| `js/ranking.js` | ranking e métricas |
| `tools/` | scripts que geram `data.json` e `mun/` |

Testes: `node --test tests/*.mjs`. Eles garantem que toda cidade sorteável tem contorno e que o sorteio de um dia não muda sem querer. A ordem de `data.json` faz parte do sorteio.

## Dados

- Coordenadas dos municípios (IBGE): kelvins/municipios-brasileiros
- População 2021 (IBGE): mapaslivres/municipios-br
- Divisas municipais (IBGE): tbrugz/geodata-br
- Relevo de reserva: Natural Earth
- Imagens de satélite: Esri World Imagery

## Ranking e métricas (Supabase)

O ranking dos desafios e as métricas de uso usam o mesmo projeto Supabase (plano gratuito).

1. Crie um projeto em supabase.com (região São Paulo).
2. No **SQL Editor**, cole o conteúdo de `supabase.sql` e rode uma vez.
3. Em **Project Settings > API**, copie a *Project URL* e a chave *anon public* e coloque em `RANK`, no `js/config.js`.

As métricas não usam cookies: cada aparelho ganha um código aleatório no `localStorage`, e o site grava só eventos (abrir, início, fim, compartilhar, criar desafio, ranking). A chave pública só consegue gravar, nunca ler. Para ver os números, rode no SQL Editor:

- `select * from metricas_dia;` jogadores, partidas terminadas, % que terminam e % que compartilham, por dia
- `select * from retencao_d1;` quantos voltaram no dia seguinte (D1)
- `select * from origem_visitas;` de onde vieram as visitas (convite, direto ou site de origem)

O evento `fim` leva em `info` a % de cada cidade, na ordem (`100,96,73,54,27`), com uma letra para cada dica usada (`b` Brasil, `c` cidade, `u` estado), para calibrar a curva de pontos.

A prévia dentro do Claude, `localhost` e navegadores com Global Privacy Control não enviam eventos.

## Licenças de terceiros

Leaflet (BSD-2), fonte Archivo (OFL, em `fonts/OFL.txt`) e ícones Phosphor (MIT, em `icons/phosphor-LICENSE.txt`) vão junto do site.
