-- Ranking dos desafios do Rumos. Cole no SQL Editor do Supabase e rode uma vez.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  challenge text not null check (char_length(challenge) between 10 and 80),
  day date not null,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  total int not null check (total between 0 and 1000),
  rounds int[] not null,
  created_at timestamptz not null default now()
);
create index if not exists scores_challenge_idx on public.scores (challenge, total desc);

alter table public.scores enable row level security;

-- Qualquer pessoa pode ver o ranking.
-- Projetos novos do Supabase não dão acesso automático à chave pública.
grant usage on schema public to anon;
grant select, insert on public.scores to anon;

create policy "ler ranking" on public.scores for select to anon using (true);

-- Qualquer pessoa pode entrar no ranking, mas só no dia do desafio.
create policy "entrar no ranking" on public.scores for insert to anon
  with check (day = (now() at time zone 'America/Sao_Paulo')::date
              and challenge like '%-' || to_char(day, 'YYYYMMDD') || '-%');

-- =====================================================================
-- Métricas de uso sem cookies (história #5 do roadmap).
-- O site grava eventos anônimos; ninguém de fora consegue ler a tabela.
-- Você lê as métricas no SQL Editor:  select * from metricas_dia;  select * from retencao_d1;
-- =====================================================================
create table if not exists public.events (
  id bigint generated always as identity primary key,
  aid text not null check (char_length(aid) between 6 and 16),   -- código aleatório do aparelho
  ev text not null check (ev in ('abrir','inicio','fim','compartilhar','criar_desafio','ranking')),
  mode text check (char_length(mode) <= 10),
  info text check (char_length(info) <= 40),                      -- origem da visita ou canal do compartilhamento
  score int check (score between 0 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists events_created_idx on public.events (created_at);
create index if not exists events_aid_idx on public.events (aid, created_at);

alter table public.events enable row level security;
-- Só gravar. Sem política de leitura: a chave pública não lê nada.
grant insert on public.events to anon;
create policy "gravar evento" on public.events for insert to anon with check (true);

-- Funil por dia (horário de Brasília)
create or replace view public.metricas_dia with (security_invoker = true) as
with e as (select *, (created_at at time zone 'America/Sao_Paulo')::date as dia from public.events)
select dia,
  count(distinct aid) as jogadores,
  count(distinct aid) filter (where ev = 'inicio') as comecaram,
  count(*) filter (where ev = 'fim') as partidas_terminadas,
  round(100.0 * count(distinct aid) filter (where ev = 'fim') / nullif(count(distinct aid) filter (where ev = 'inicio'), 0)) as pct_terminam,
  count(*) filter (where ev = 'compartilhar') as compartilhamentos,
  round(100.0 * count(*) filter (where ev = 'compartilhar' and info in ('copiar','whatsapp','x')) / nullif(count(*) filter (where ev = 'fim' and mode <> 'livre'), 0)) as pct_compartilham,
  count(*) filter (where ev = 'abrir' and info = 'convite') as vieram_por_convite,
  round(avg(score) filter (where ev = 'fim' and mode = 'dia')) as media_desafio_brasil
from e group by dia order by dia desc;

-- D1: dos aparelhos vistos pela primeira vez num dia, quantos voltaram no dia seguinte
create or replace view public.retencao_d1 with (security_invoker = true) as
with d as (select distinct aid, (created_at at time zone 'America/Sao_Paulo')::date as dia from public.events),
     f as (select aid, min(dia) as dia from d group by aid)
select f.dia, count(*) as novos,
  count(d.aid) as voltaram_d1,
  round(100.0 * count(d.aid) / count(*)) as pct_d1
from f left join d on d.aid = f.aid and d.dia = f.dia + 1
group by f.dia order by f.dia desc;

-- Origem das visitas
create or replace view public.origem_visitas with (security_invoker = true) as
select (created_at at time zone 'America/Sao_Paulo')::date as dia, info as origem, count(*) as visitas
from public.events where ev = 'abrir' group by 1, 2 order by 1 desc, 3 desc;

-- As views só ficam visíveis para você no painel, nunca pela chave pública.
revoke all on public.metricas_dia, public.retencao_d1, public.origem_visitas from anon, authenticated;
