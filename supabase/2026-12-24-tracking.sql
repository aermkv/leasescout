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
