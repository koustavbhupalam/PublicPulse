-- Public Pulse schema (Postgres / Supabase). Idempotent: safe to run on every start.
-- The Express API is the only client. It connects as the table owner, which RLS does not
-- restrict. RLS is enabled with no policies so Supabase's public REST API (reachable with
-- the publishable key) cannot read or write any of these tables.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  email         text not null unique,
  phone         text not null default '',
  password_hash text not null,
  role          text not null default 'citizen' check (role in ('citizen', 'authority', 'admin')),
  designation   text not null default '',
  department    text not null default '',
  j_state       text not null default '',
  j_district    text not null default '',
  j_ward        text not null default '',
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
  email_verified          boolean not null default false,
  verification_code       text,
  verification_expires_at timestamptz,
);
create index if not exists users_role_designation_idx on users (role, designation);

create table if not exists services (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  category     text not null,
  description  text not null default '',
  address      text not null default '',
  ward         text not null default '',
  district     text not null default '',
  state        text not null default '',
  lat          double precision,
  lng          double precision,
  avg_rating   double precision not null default 0,
  rating_count integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists ratings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  service_id uuid not null references services (id) on delete cascade,
  score      integer not null check (score between 1 and 5),
  review     text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, service_id)
);
create index if not exists ratings_service_idx on ratings (service_id);

create table if not exists routing_rules (
  id              uuid primary key default gen_random_uuid(),
  category        text not null,
  sub_type        text not null default '',
  department      text not null,
  j_state         text not null default '',
  j_district      text not null default '',
  j_ward          text not null default '',
  primary_role    text not null,
  escalation_role text not null,
  sla_low         integer not null default 168,
  sla_medium      integer not null default 72,
  sla_high        integer not null default 48,
  sla_critical    integer not null default 24,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists complaints (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  citizen_id        uuid not null references users (id),
  category          text not null,
  sub_type          text not null default '',
  service_id        uuid references services (id) on delete set null,
  title             text not null check (char_length(title) <= 140),
  description       text not null check (char_length(description) <= 3000),
  photos            text[] not null default '{}',
  address           text not null default '',
  ward              text not null default '',
  district          text not null default '',
  state             text not null default '',
  lat               double precision,
  lng               double precision,
  severity          text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  status            text not null default 'SUBMITTED'
                    check (status in ('SUBMITTED', 'IN_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
  department        text not null default '',
  primary_role      text not null default '',
  escalation_role   text not null default '',
  routing_rule_id   uuid references routing_rules (id) on delete set null,
  assigned_to       uuid references users (id),
  escalation_level  integer not null default 0,
  escalated_to      uuid references users (id),
  escalated_at      timestamptz,
  sla_due_at        timestamptz,
  resolved_at       timestamptz,
  feedback_score    integer check (feedback_score between 1 and 5),
  feedback_comment  text not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists complaints_status_sla_idx on complaints (status, sla_due_at);
create index if not exists complaints_assigned_idx on complaints (assigned_to, status);
create index if not exists complaints_escalated_idx on complaints (escalated_to);
create index if not exists complaints_citizen_idx on complaints (citizen_id);
create index if not exists complaints_ward_idx on complaints (ward);

create table if not exists complaint_updates (
  id           uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints (id) on delete cascade,
  status       text not null,
  type         text not null default 'status' check (type in ('status', 'escalation', 'assignment', 'note', 'feedback')),
  note         text not null default '',
  by_user      uuid references users (id),
  created_at   timestamptz not null default clock_timestamp(),
  updated_at   timestamptz not null default clock_timestamp()
);
create index if not exists complaint_updates_complaint_idx on complaint_updates (complaint_id, created_at);

create table if not exists notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  message      text not null,
  complaint_id uuid references complaints (id) on delete cascade,
  read         boolean not null default false,
  created_at   timestamptz not null default clock_timestamp(),
  updated_at   timestamptz not null default clock_timestamp()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

-- Complaint codes PP-<year>-<seq>: a named counter, reset by the seed.
create table if not exists counters (
  name text primary key,
  seq  integer not null default 0
);

alter table users             enable row level security;
alter table services          enable row level security;
alter table ratings           enable row level security;
alter table routing_rules     enable row level security;
alter table users add column if not exists email_verified boolean not null default false;
alter table users add column if not exists verification_code text;
alter table users add column if not exists verification_expires_at timestamptz;
alter table complaints        enable row level security;
alter table complaint_updates enable row level security;
alter table notifications     enable row level security;
alter table counters          enable row level security;
