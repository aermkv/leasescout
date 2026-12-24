-- Lease Scout database. Run once in Supabase: SQL Editor → New query → paste → Run.
-- RLS is on with no policies, so only the server (service-role key) can read or write.

create extension if not exists pgcrypto;

create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new',            -- new · reviewing · outreach · comparing · closed
  name text not null,
  email text not null,
  phone text,
  updates_by text not null default 'Email',
  zip text not null,
  radius_mi int not null default 25,
  months int not null default 36,
  miles text,
  due_at_signing text,
  timing text,
  sender text not null default 'scout',          -- scout · gmail
  gmail_email text,
  tone text not null default 'vary',             -- vary · brief · friendly · business
  cars jsonb not null default '[]',
  consent jsonb not null,
  source text,
  user_agent text,
  notes text
);

create table if not exists gmail_grants (
  request_id uuid primary key references requests(id) on delete cascade,
  google_email text,
  refresh_token_enc text not null,               -- AES-256-GCM, key in TOKEN_KEY (never stored here)
  scope text,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per dealer conversation, for the voice / sender experiment (randomized by dealer).
create table if not exists dealer_threads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references requests(id) on delete cascade,
  dealer text not null,
  dealer_email text,
  car text,
  sender text not null,                          -- scout · gmail
  voice text not null,                           -- brief · friendly · business
  first_sent_at timestamptz,
  first_reply_at timestamptz,
  first_quote_at timestamptz,
  quote_complete boolean,
  monthly numeric, due_at_signing numeric, msrp numeric, selling_price numeric,
  outcome text,
  created_at timestamptz not null default now()
);

create table if not exists sent_messages (
  id bigserial primary key,
  request_id uuid references requests(id) on delete cascade,
  gmail_id text, thread_id text, to_addr text, subject text,
  sent_at timestamptz not null default now()
);

-- Added Nov 28: buy requests and specific-VIN cars (safe to re-run)
alter table requests add column if not exists deal_type text not null default 'lease';   -- lease · buy
alter table requests add column if not exists deal jsonb;                                 -- terms for either type

alter table requests enable row level security;
alter table gmail_grants enable row level security;
alter table dealer_threads enable row level security;
alter table sent_messages enable row level security;

-- Added Dec 12: car finder "find my exact car" requests (beta, handled by the operator)
create table if not exists spec_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new',            -- new · searching · sent · closed
  name text not null, email text not null,
  condition text not null default 'either', make text not null, model text not null, trim text,
  year_min int, year_max int, max_price int, max_miles int,
  must jsonb not null default '[]', colors_out jsonb not null default '[]', details text,
  zip text not null, radius text, wants_quote boolean not null default false,
  results jsonb, notes text, source text, user_agent text
);
alter table spec_requests enable row level security;

-- Added Dec 16: operator inbox token (alerts/confirmations) and finder preferences
create table if not exists ops_settings (key text primary key, value text not null, updated_at timestamptz not null default now());
alter table ops_settings enable row level security;
alter table spec_requests add column if not exists prefs jsonb;

-- Server access (works whether or not "auto-grant API access" was on)
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Added Dec 20: dealer offers (graded), the user's request page, and the standalone deal grader
create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  request_id uuid not null references requests(id) on delete cascade,
  dealer text not null, dealer_city text, car text,
  stage text not null default 'contacted',       -- contacted · replied · quoted · negotiating · final · passed
  offer jsonb, grade jsonb,
  note text,                                     -- shown to the user on their request page
  visible boolean not null default true
);
create index if not exists offers_request on offers(request_id);
alter table offers enable row level security;
alter table requests add column if not exists user_note text;   -- message to the user on their request page

create table if not exists grade_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new',            -- new · reviewed · closed
  name text, email text, car text, dealer text, zip text,
  offer jsonb, grade jsonb, details text,
  file_path text, file_name text,
  notes text, source text, user_agent text
);
alter table grade_requests enable row level security;

-- Private bucket for uploaded offer sheets (only the server can read it)
insert into storage.buckets (id, name, public) values ('offers', 'offers', false) on conflict (id) do nothing;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Spec Scout tracking (Dec 24). Safe to run more than once.
-- Your own tests, and minutes spent
alter table requests       add column if not exists is_test boolean, add column if not exists minutes int;
alter table spec_requests  add column if not exists is_test boolean, add column if not exists minutes int;
-- What the AI read and what people corrected
alter table grade_requests add column if not exists is_test boolean, add column if not exists corrections jsonb, add column if not exists ip_hash text;
-- Dealer emails: who sent, which voice, what was assigned at random, and when things happened
alter table offers add column if not exists sender text, add column if not exists voice text, add column if not exists split text,
  add column if not exists sent_at timestamptz, add column if not exists replied_at timestamptz, add column if not exists quoted_at timestamptz,
  add column if not exists first_offer jsonb;
-- Steps people reach. "visit" is a random number that lasts until the tab closes.
create table if not exists events (
  id bigserial primary key, created_at timestamptz not null default now(),
  visit text not null, step text not null, src text, is_test boolean not null default false,
  unique (visit, step)
);
alter table events enable row level security;
create or replace view event_counts with (security_invoker = on) as
  select step, coalesce(src, 'direct') as src, count(*)::int as n, min(created_at) as since from events where not is_test group by 1, 2;
revoke all on event_counts from anon, authenticated;
grant all on events, event_counts to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
