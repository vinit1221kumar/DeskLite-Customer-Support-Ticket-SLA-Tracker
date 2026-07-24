-- DeskLite: Customer Support Ticket & SLA Tracker
-- Complete Supabase PostgreSQL Schema, RLS Policies, Triggers & Realtime Setup
-- Run this entire script in the Supabase SQL Editor.

-- =============================================================================
-- 1. PROFILES TABLE
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'customer' check (role in ('customer', 'agent')),
  created_at timestamptz not null default now()
);

-- Helper function to check if the current user is an agent (avoids RLS recursion)
create or replace function public.is_agent()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'agent'
  );
$$;

-- Automatically create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data ->> 'role' = 'agent' then 'agent'
      else 'customer'
    end
  )
  on conflict (id) do update
  set full_name = excluded.full_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 2. TICKETS TABLE & HUMAN-READABLE TICKET CODE SEQUENCE
-- =============================================================================
create sequence if not exists public.ticket_code_seq start with 1001 increment by 1;

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique default ('TKT-' || nextval('public.ticket_code_seq')::text),
  title text not null,
  description text not null,
  category text not null check (category in ('Billing', 'Technical', 'Account', 'General')),
  priority text not null check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Waiting on Customer', 'Resolved')),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  assigned_agent_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_tickets_customer_id on public.tickets (customer_id);
create index if not exists idx_tickets_status on public.tickets (status);
create index if not exists idx_tickets_priority on public.tickets (priority);
create index if not exists idx_tickets_created_at on public.tickets (created_at desc);

-- Keep updated_at and resolved_at accurate automatically
create or replace function public.handle_ticket_before_update()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if new.status = 'Resolved' and old.status is distinct from 'Resolved' then
    new.resolved_at := now();
  elsif new.status is distinct from 'Resolved' then
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tickets_before_update on public.tickets;
create trigger trg_tickets_before_update
  before update on public.tickets
  for each row execute function public.handle_ticket_before_update();

-- =============================================================================
-- 3. TICKET MESSAGES TABLE
-- =============================================================================
create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  message text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ticket_messages_ticket_id on public.ticket_messages (ticket_id, created_at asc);

-- Touch parent ticket's updated_at when a message is posted
create or replace function public.handle_message_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.tickets
  set updated_at = now()
  where id = new.ticket_id;
  return new;
end;
$$;

drop trigger if exists trg_ticket_messages_after_insert on public.ticket_messages;
create trigger trg_ticket_messages_after_insert
  after insert on public.ticket_messages
  for each row execute function public.handle_message_after_insert();

-- =============================================================================
-- 4. ROW-LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

-- Profiles: users can view their own profile; agents can view all profiles
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_agent());

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Tickets: customers see/create only their own; agents see/update all
drop policy if exists "Customers view own tickets" on public.tickets;
create policy "Customers view own tickets"
  on public.tickets for select
  using (customer_id = auth.uid() or public.is_agent());

drop policy if exists "Customers create own tickets" on public.tickets;
create policy "Customers create own tickets"
  on public.tickets for insert
  with check (customer_id = auth.uid());

drop policy if exists "Agents update all tickets" on public.tickets;
create policy "Agents update all tickets"
  on public.tickets for update
  using (public.is_agent())
  with check (public.is_agent());

-- Messages: customers can only SELECT/INSERT non-internal messages on their own tickets
drop policy if exists "View ticket messages" on public.ticket_messages;
create policy "View ticket messages"
  on public.ticket_messages for select
  using (
    public.is_agent()
    or (
      is_internal = false
      and exists (
        select 1 from public.tickets t
        where t.id = ticket_messages.ticket_id
          and t.customer_id = auth.uid()
      )
    )
  );

drop policy if exists "Customers post public messages on own tickets" on public.ticket_messages;
create policy "Customers post public messages on own tickets"
  on public.ticket_messages for insert
  with check (
    sender_id = auth.uid()
    and (
      public.is_agent()
      or (
        is_internal = false
        and exists (
          select 1 from public.tickets t
          where t.id = ticket_messages.ticket_id
            and t.customer_id = auth.uid()
        )
      )
    )
  );

-- =============================================================================
-- 5. REALTIME
-- =============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tickets'
  ) then
    alter publication supabase_realtime add table public.tickets;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ticket_messages'
  ) then
    alter publication supabase_realtime add table public.ticket_messages;
  end if;
end $$;

-- =============================================================================
-- 6. OPTIONAL SEED DATA (run AFTER creating the two demo users in Supabase Auth)
-- =============================================================================
-- Replace the emails below if your demo accounts use different addresses.
/*
do $$
declare
  v_customer_id uuid;
  v_agent_id uuid;
  v_t1 uuid;
  v_t2 uuid;
  v_t3 uuid;
  v_t4 uuid;
  v_t5 uuid;
begin
  select id into v_customer_id from auth.users where email = 'customer@desklite.demo' limit 1;
  select id into v_agent_id from auth.users where email = 'agent@desklite.demo' limit 1;

  if v_customer_id is null or v_agent_id is null then
    raise notice 'Seed skipped: create customer@desklite.demo and agent@desklite.demo first.';
    return;
  end if;

  update public.profiles set full_name = 'Alex Rivera', role = 'customer' where id = v_customer_id;
  update public.profiles set full_name = 'Jordan Lee', role = 'agent' where id = v_agent_id;

  insert into public.tickets (title, description, category, priority, status, customer_id, assigned_agent_id, created_at, updated_at)
  values
    ('Production webhook returning 502 errors', 'Since 09:15 UTC our Stripe webhook endpoint has been receiving intermittent 502 Bad Gateway responses.', 'Technical', 'Urgent', 'In Progress', v_customer_id, v_agent_id, now() - interval '3 hours', now() - interval '20 minutes')
  returning id into v_t1;

  insert into public.tickets (title, description, category, priority, status, customer_id, assigned_agent_id, created_at, updated_at)
  values
    ('Duplicate charge on April invoice #INV-4092', 'We were billed twice for our Team plan renewal this morning. Please refund the duplicate charge.', 'Billing', 'High', 'Open', v_customer_id, null, now() - interval '6 hours 30 minutes', now() - interval '6 hours 30 minutes')
  returning id into v_t2;

  insert into public.tickets (title, description, category, priority, status, customer_id, assigned_agent_id, created_at, updated_at)
  values
    ('Need to add SSO SAML metadata for Okta', 'Can you share the ACS URL and Entity ID so we can finish configuring Okta SSO for our workspace?', 'Account', 'Medium', 'Waiting on Customer', v_customer_id, v_agent_id, now() - interval '12 hours', now() - interval '2 hours')
  returning id into v_t3;

  insert into public.tickets (title, description, category, priority, status, customer_id, assigned_agent_id, created_at, updated_at)
  values
    ('Export CSV button missing in Reports tab', 'Two managers on our team cannot see the Export CSV option under Monthly Reports.', 'General', 'Low', 'Open', v_customer_id, null, now() - interval '5 hours', now() - interval '5 hours')
  returning id into v_t4;

  insert into public.tickets (title, description, category, priority, status, customer_id, assigned_agent_id, created_at, updated_at, resolved_at)
  values
    ('Reset 2FA device after phone upgrade', 'Lost access to my authenticator app after switching phones. Please reset 2FA on my account.', 'Account', 'High', 'Resolved', v_customer_id, v_agent_id, now() - interval '1 day', now() - interval '1 hour', now() - interval '1 hour')
  returning id into v_t5;

  insert into public.ticket_messages (ticket_id, sender_id, message, is_internal, created_at)
  values
    (v_t1, v_agent_id, 'Hi Alex, we are investigating the 502 responses on our webhook relay now. I will update you within 30 minutes.', false, now() - interval '2 hours 10 minutes'),
    (v_t1, v_agent_id, 'Checked Datadog logs — upstream worker pool hit 100% CPU during burst. Escalating to infra.', true, now() - interval '1 hour 40 minutes'),
    (v_t1, v_customer_id, 'Thanks Jordan, we are queuing retries on our side in the meantime.', false, now() - interval '20 minutes'),
    (v_t3, v_agent_id, 'I sent over the ACS URL and Entity ID. Let us know once the Okta metadata XML is ready to upload.', false, now() - interval '2 hours'),
    (v_t5, v_agent_id, 'Verified identity and reset 2FA. You can re-enroll on your next sign-in.', false, now() - interval '1 hour');
end $$;
*/
