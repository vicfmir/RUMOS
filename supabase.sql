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
create policy "ler ranking" on public.scores for select to anon using (true);

-- Qualquer pessoa pode entrar no ranking, mas só no dia do desafio.
create policy "entrar no ranking" on public.scores for insert to anon
  with check (day = (now() at time zone 'America/Sao_Paulo')::date
              and challenge like '%-' || to_char(day, 'YYYYMMDD') || '-%');
