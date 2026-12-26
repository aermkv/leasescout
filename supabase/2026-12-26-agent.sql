-- Dealer agent and sign-in (Dec 26). Safe to run more than once.
create extension if not exists pg_cron;
create extension if not exists pg_net;
alter table requests add column if not exists agent jsonb;
alter table offers add column if not exists dealer_email text, add column if not exists email_page text, add column if not exists website text,
  add column if not exists thread_id text, add column if not exists code text, add column if not exists agent jsonb;
create index if not exists offers_thread on offers(thread_id);
create unique index if not exists offers_code on offers(code);
-- Every email to and from a dealer. Drafts wait here until you approve them.
create table if not exists agent_messages (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  request_id uuid not null references requests(id) on delete cascade, offer_id uuid not null references offers(id) on delete cascade,
  direction text not null, kind text not null, status text not null,      -- in/out · first, nudge, reply, press, dealer · draft, sending, sent, discarded, received
  to_addr text, subject text, body text, flags jsonb not null default '[]', error text,
  gmail_id text unique, message_id text, sent_at timestamptz
);
create index if not exists agent_messages_request on agent_messages(request_id);
-- One-time sign-in codes (only a scrambled copy is stored)
create table if not exists login_codes (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  email text not null, code_hash text not null, ip_hash text, tries int not null default 0, used_at timestamptz
);
create index if not exists login_codes_email on login_codes(email, created_at);
alter table agent_messages enable row level security;
alter table login_codes enable row level security;
revoke all on agent_messages, login_codes from anon, authenticated;
grant all on agent_messages, login_codes to service_role;
-- A private password, made here, that lets the database wake the agent every 5 minutes. You never need to see or copy it.
insert into ops_settings (key, value) values ('tick_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (key) do nothing;
insert into ops_settings (key, value, updated_at) values ('tick_lock', '-', '2000-01-01') on conflict (key) do nothing;
select cron.schedule('spec-scout-agent', '*/5 * * * *', $$
  select net.http_post(url := 'https://specscout.io/api/admin/tick', body := '{}'::jsonb, timeout_milliseconds := 5000,
    headers := jsonb_build_object('content-type', 'application/json', 'x-tick', (select value from public.ops_settings where key = 'tick_secret')));
$$);
notify pgrst, 'reload schema';
