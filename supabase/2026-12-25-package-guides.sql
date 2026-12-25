-- Package guides (Dec 25): what each model year's packages include, researched once and reused. Safe to run more than once.
create table if not exists package_guides (
  key text primary key, make text not null, model text not null, year int not null,
  state text not null default 'running', guide jsonb, error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table package_guides enable row level security;
revoke all on package_guides from anon, authenticated;
grant all on package_guides to service_role;
notify pgrst, 'reload schema';
