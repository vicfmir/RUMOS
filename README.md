# Rumos

Jogo para achar cidades brasileiras num mapa de satélite. Cada partida tem 5 cidades (fácil, fácil, média, difícil, difícil) com multiplicadores 1, 1, 2, 3 e 3, somando até 1000 pontos. Marcar dentro do município vale 100%; fora dele, a porcentagem cai com a distância até a divisa.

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
3. Em **Project Settings > API**, copie a *Project URL* e a chave *anon public* e coloque em `const RANK={url:'…',key:'…'}` no `index.html`.

As métricas não usam cookies: cada aparelho ganha um código aleatório no `localStorage`, e o site grava só eventos (abrir, início, fim, compartilhar, criar desafio, ranking). A chave pública só consegue gravar, nunca ler. Para ver os números, rode no SQL Editor:

- `select * from metricas_dia;` jogadores, partidas terminadas, % que terminam e % que compartilham, por dia
- `select * from retencao_d1;` quantos voltaram no dia seguinte (D1)
- `select * from origem_visitas;` de onde vieram as visitas (convite, direto ou site de origem)

A prévia dentro do Claude, `localhost` e navegadores com Global Privacy Control não enviam eventos.
