-- ============================================================================
-- schema.sql — Banco de dados do Controle de Plantio e Colheita (Supabase)
-- ----------------------------------------------------------------------------
-- COMO USAR:
--   1. Crie sua conta gratuita em https://supabase.com e crie um projeto novo.
--   2. No painel do projeto, abra "SQL Editor" > "New query".
--   3. Cole TODO este arquivo e clique em "Run".
--   4. Depois copie a URL do projeto e a chave "anon public"
--      (em Project Settings > API) para o arquivo js/config.js do site.
--
-- Este script pode ser rodado mais de uma vez sem apagar os dados:
-- ele só cria as tabelas/políticas que ainda não existirem.
--
-- Correspondência com o site (js/api.js):
--   talhoes   -> { id, nome, areaHa, observacoes, criadoEm }
--   plantios  -> { id, cultura, culturaNome, talhaoId, variedade, data,
--                  areaHa, quantidadePlantada, unidadePlantio, extras,
--                  observacoes, criadoEm }
--   colheitas -> { id, cultura, culturaNome, talhaoId, plantioId, data,
--                  quantidade, unidade, extras, observacoes, criadoEm }
--   lancamentos -> { id, cultura, culturaNome, tipo, fase, categoria,
--                  descricao, valor, sacas, data, safra, talhaoId, criadoEm }
-- No banco os nomes usam snake_case (area_ha); o js/api.js faz a tradução
-- para camelCase (areaHa) automaticamente. Os ids são texto para o backup
-- em JSON continuar restaurável mesmo vindo da versão local do sistema.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- Tabela: talhoes
-- Áreas da propriedade (ex.: "Talhão do fundo", 3,5 hectares).
-- ----------------------------------------------------------------------------
create table if not exists public.talhoes (
  id          text primary key default gen_random_uuid()::text,
  nome        text not null,
  area_ha     numeric not null default 0 check (area_ha >= 0),
  observacoes text not null default '',
  criado_em   timestamptz not null default now()
);

comment on table public.talhoes is 'Talhões/áreas da propriedade';


-- ----------------------------------------------------------------------------
-- Tabela: plantios
-- Cada registro de plantio de uma cultura num talhão.
-- "extras" guarda os campos específicos da cultura (ex.: espacamento no café)
-- em JSON, para não precisar criar coluna nova a cada cultura.
-- Se o talhão for excluído, o plantio continua registrado (talhao_id vira
-- null), igual ao comportamento atual do site.
-- ----------------------------------------------------------------------------
create table if not exists public.plantios (
  id                  text primary key default gen_random_uuid()::text,
  cultura             text not null,              -- ex.: 'cafe', 'milho', 'outra'
  cultura_nome        text not null default '',   -- nome exibido (ex.: 'Café')
  talhao_id           text references public.talhoes (id) on delete set null,
  variedade           text not null default '',   -- ex.: 'Arábica', 'Conilon (Robusta)'
  data                date not null,              -- data do plantio
  area_ha             numeric not null default 0 check (area_ha >= 0),
  quantidade_plantada numeric check (quantidade_plantada is null or quantidade_plantada >= 0),
  unidade_plantio     text not null default '',   -- ex.: 'mudas', 'sementes' (opcional)
  extras              jsonb not null default '{}'::jsonb,
  observacoes         text not null default '',
  criado_em           timestamptz not null default now()
);

comment on table public.plantios is 'Registros de plantio por cultura e talhão';

-- Índices para as consultas mais comuns (filtrar por cultura/talhão/data).
create index if not exists plantios_cultura_idx  on public.plantios (cultura);
create index if not exists plantios_talhao_idx   on public.plantios (talhao_id);
create index if not exists plantios_data_idx     on public.plantios (data);


-- ----------------------------------------------------------------------------
-- Tabela: colheitas
-- Cada registro de colheita. "quantidade" + "unidade" guardam o valor já na
-- unidade da cultura (sacas de 60 kg no café, toneladas na cana etc.).
-- "plantio_id" é opcional (liga a colheita a um plantio, se quiser usar).
-- "extras" guarda umidade, ATR, tipo de colheita etc. em JSON.
-- ----------------------------------------------------------------------------
create table if not exists public.colheitas (
  id          text primary key default gen_random_uuid()::text,
  cultura     text not null,
  cultura_nome text not null default '',
  talhao_id   text references public.talhoes (id) on delete set null,
  plantio_id  text references public.plantios (id) on delete set null,
  data        date not null,                      -- data da colheita
  quantidade  numeric not null default 0 check (quantidade >= 0),
  unidade     text not null default '',           -- ex.: 'sacas de 60 kg', 'toneladas'
  extras      jsonb not null default '{}'::jsonb,
  observacoes text not null default '',
  criado_em   timestamptz not null default now()
);

comment on table public.colheitas is 'Registros de colheita por cultura e talhão';

create index if not exists colheitas_cultura_idx on public.colheitas (cultura);
create index if not exists colheitas_talhao_idx  on public.colheitas (talhao_id);
create index if not exists colheitas_data_idx    on public.colheitas (data);


-- ----------------------------------------------------------------------------
-- Tabela: lancamentos
-- Lançamentos financeiros da lavoura: gastos e ganhos por fase/categoria
-- (ex.: fase 'Preparo da terra', categoria 'Calagem'; fase 'Receita',
-- categoria 'Venda de café'). "sacas" guarda a quantidade vendida nas
-- culturas medidas em sacas de 60 kg (opcional). "safra" é texto livre
-- (ex.: '2026/27'). Se o talhão for excluído, o lançamento continua
-- registrado como geral (talhao_id vira null).
-- ----------------------------------------------------------------------------
create table if not exists public.lancamentos (
  id           text primary key default gen_random_uuid()::text,
  cultura      text not null,              -- ex.: 'cafe', 'milho', 'outra'
  cultura_nome text not null default '',   -- nome exibido (ex.: 'Café')
  tipo         text not null check (tipo in ('gasto', 'ganho')),
  fase         text not null,              -- ex.: 'Preparo da terra', 'Receita'
  categoria    text not null,              -- ex.: 'Calagem', 'Venda de café'
  descricao    text not null default '',   -- ex.: '2 t de calcário'
  valor        numeric not null check (valor > 0),
  sacas        numeric check (sacas is null or sacas >= 0),
  data         date not null,              -- data do lançamento
  safra        text not null default '',   -- ex.: '2026/27'
  talhao_id    text references public.talhoes (id) on delete set null,
  criado_em    timestamptz not null default now()
);

comment on table public.lancamentos is 'Lançamentos financeiros (gastos e ganhos) por cultura, fase e categoria';

create index if not exists lancamentos_cultura_idx on public.lancamentos (cultura);
create index if not exists lancamentos_talhao_idx  on public.lancamentos (talhao_id);
create index if not exists lancamentos_data_idx    on public.lancamentos (data);
create index if not exists lancamentos_safra_idx   on public.lancamentos (safra);


-- ============================================================================
-- SEGURANÇA (RLS — Row Level Security)
-- ----------------------------------------------------------------------------
-- O Supabase exige RLS ligado para a chave pública ("anon") poder acessar
-- as tabelas pelo site. As políticas abaixo são SIMPLES de propósito:
-- qualquer pessoa que tenha o link do site consegue ler e gravar os dados,
-- porque o sistema foi pensado para USO PESSOAL, sem tela de login.
--
-- ATENÇÃO: não divulgue o link publicamente se os dados forem sensíveis.
-- A chave "anon" pode ficar no site (ela é pública por design); NUNCA coloque
-- a chave "service_role" no site nem no GitHub.
--
-- COMO RESTRINGIR DEPOIS (quando quiser login):
--   1. Ative o login em Authentication > Providers (ex.: e-mail/senha).
--   2. Adicione uma coluna dono_id uuid em cada tabela, com
--      default auth.uid(), referenciando auth.users (id).
--   3. Troque as políticas abaixo por políticas só para usuários logados
--      e donos dos registros, por exemplo:
--        create policy "dono le os proprios" on public.talhoes
--          for select to authenticated using (auth.uid() = dono_id);
--        create policy "dono grava os proprios" on public.talhoes
--          for insert to authenticated with check (auth.uid() = dono_id);
--        create policy "dono edita os proprios" on public.talhoes
--          for update to authenticated
--          using (auth.uid() = dono_id) with check (auth.uid() = dono_id);
--        create policy "dono exclui os proprios" on public.talhoes
--          for delete to authenticated using (auth.uid() = dono_id);
--      (repita para plantios, colheitas e lancamentos e apague as políticas "uso pessoal")
--   4. No site, faça o login com supabase.auth antes de usar o sistema.
-- ============================================================================

alter table public.talhoes     enable row level security;
alter table public.plantios    enable row level security;
alter table public.colheitas   enable row level security;
alter table public.lancamentos enable row level security;

-- Políticas simples de uso pessoal (leitura e gravação com a chave anon).
-- O "drop policy if exists" antes de cada uma permite rodar o script de novo.
drop policy if exists "uso pessoal - acesso total" on public.talhoes;
create policy "uso pessoal - acesso total" on public.talhoes
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "uso pessoal - acesso total" on public.plantios;
create policy "uso pessoal - acesso total" on public.plantios
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "uso pessoal - acesso total" on public.colheitas;
create policy "uso pessoal - acesso total" on public.colheitas
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists "uso pessoal - acesso total" on public.lancamentos;
create policy "uso pessoal - acesso total" on public.lancamentos
  for all to anon, authenticated
  using (true) with check (true);

-- Permissões de acesso às tabelas para as chaves do site (anon/authenticated).
-- Sem estes GRANTs, o Supabase bloqueia a consulta mesmo com a política acima.
grant select, insert, update, delete on public.talhoes     to anon, authenticated;
grant select, insert, update, delete on public.plantios    to anon, authenticated;
grant select, insert, update, delete on public.colheitas   to anon, authenticated;
grant select, insert, update, delete on public.lancamentos to anon, authenticated;

-- Pronto! Agora copie a URL e a chave anon do projeto para js/config.js.
