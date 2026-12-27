-- WORLD WAR 4: THE WAR — persistent-server schema (production build)
-- Apply to a DEDICATED Supabase project for this game (not a shared project).
-- Design: server-authoritative campaign state. Clients never write region state
-- directly; they submit actions, a server function validates them against this
-- schema (role, distance/route, idempotency key) and appends events atomically.
-- The browser prototype in this repo mirrors this shape in localStorage
-- (see src/sim.js state) so saves can migrate without changing the sim rules.

create extension if not exists pgcrypto;

-- One row per persistent world / operation season.
create table if not exists public.campaigns (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,                       -- e.g. Operation LANTERN BRIDGE
  status        text not null default 'active'       -- active | recovery | archived
                check (status in ('active','recovery','archived')),
  sim_minutes   integer not null default 480,        -- minutes since Day 1 00:00 (sim clock)
  rng_state     bigint not null default 0,           -- deterministic sim stream, server-owned
  outcome       text,                                -- hopeful | fragile | prolonged (computed at close)
  outcome_score integer,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Authoritative per-region state (one row per region per campaign).
create table if not exists public.campaign_regions (
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  region_id     text not null,                       -- calder, vess, ... (see REGIONS_SEED)
  theater_id    text not null,
  control       numeric(5,1) not null,               -- 0 opposing .. 100 friendly held
  stability     numeric(5,1) not null,
  morale        numeric(5,1) not null,
  displaced_pct numeric(5,1) not null default 0,
  damage        numeric(5,1) not null default 0,
  infra         jsonb not null,  -- {power, water, roads, comms, medical} 0..100
  supplies      jsonb not null,  -- {food, med, fuel, parts, mater} 0..100
  weather       jsonb not null,  -- {kind, temp, wind, forecast, forecast_confidence}
  report_age_h  integer not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (campaign_id, region_id)
);

-- Player service record: contribution beyond eliminations (page 88).
create table if not exists public.player_records (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  callsign      text not null,
  role          text not null default 'transport',
  fatigue       numeric(5,1) not null default 0,
  stats         jsonb not null default '{}'::jsonb,  -- deliveries, repairs, medicalAid, recon, ...
  cosmetics     jsonb not null default '{}'::jsonb,  -- cosmetic-only unlocks; never power
  last_region_id text,
  updated_at    timestamptz not null default now(),
  unique (campaign_id, callsign)
);

-- Idempotency + audit: every accepted action lands here exactly once.
create table if not exists public.action_log (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  actor         text not null,
  idempotency_key text not null,
  action        text not null,                       -- task_completed, tick, objective_changed...
  region_id     text,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  unique (campaign_id, idempotency_key)
);

-- The War Chronicle: permanent, append-only campaign history (page 50).
create table if not exists public.chronicle_events (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  sim_minutes   integer not null,
  kind          text not null,                       -- order|task|news|world|formation|operation
  region_id     text,
  text          text not null,
  confidence    integer not null default 85,
  created_at    timestamptz not null default now()
);
create index if not exists chronicle_campaign_idx
  on public.chronicle_events (campaign_id, sim_minutes desc);

-- Archived operations (pages 52-53, 82): closing one never erases history.
create table if not exists public.archived_operations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  outcome       text, outcome_score integer,
  summary       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- Row-level security: read-mostly for players; writes only via server functions.
alter table public.campaigns           enable row level security;
alter table public.campaign_regions    enable row level security;
alter table public.player_records      enable row level security;
alter table public.action_log          enable row level security;
alter table public.chronicle_events    enable row level security;
alter table public.archived_operations enable row level security;

create policy "campaigns readable" on public.campaigns
  for select using (true);
create policy "regions readable" on public.campaign_regions
  for select using (true);
create policy "chronicle readable" on public.chronicle_events
  for select using (true);
create policy "own record readable" on public.player_records
  for select using (true);
-- No client INSERT/UPDATE policies on campaign state by design:
-- mutations go through trusted server code (edge functions / service role),
-- which validates ownership, role, route access and idempotency keys first.

-- Operational notes for the production build:
-- * Tick scheduling: pg_cron (hourly sim step) or an edge-function cron hitting
--   the same tickHour() rules ported from src/sim.js; while you are away the
--   catch-up cap (72 sim-hours) applies exactly as in the prototype.
-- * Backups: PITR on the dedicated project + nightly logical dump of
--   campaigns/campaign_regions/chronicle_events (pages 41, 65, 71).
-- * Admin/moderation: separate service-role tooling, permission-based,
--   every administrative change written to action_log (pages 62, 69, 71).
