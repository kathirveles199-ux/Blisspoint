-- Blisspoint enquiry list: database setup for crm.html
--
-- Run this in Supabase: SQL Editor > New query > paste everything > Run.
-- It only adds new things. It does not change the packages table, the
-- admin page or any existing rule. It is safe to run again.
--
-- BEFORE YOU RUN IT: replace the address below with the email you use to
-- sign in to admin.html. For more people, separate them with commas:
--   array['first@example.com', 'second@example.com']
-- Each person needs an account first: Authentication > Users > Add user.

begin;

-- 1. Who may open the enquiry list ----------------------------------------
create table if not exists public.crm_team (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
-- No policies and no grants: the website can never read or change this table.
alter table public.crm_team enable row level security;
revoke all on public.crm_team from public, anon, authenticated;

do $$
declare
  team_emails text[] := array['CHANGE-ME@example.com'];
  team_email  text;
  member_id   uuid;
begin
  foreach team_email in array team_emails loop
    select id into member_id
      from auth.users
     where lower(email) = lower(trim(team_email))
       and email_confirmed_at is not null;
    if member_id is null then
      raise exception 'No confirmed account for "%". Use the email you sign in to admin.html with, or add the person under Authentication > Users. Nothing was changed.', team_email;
    end if;
    insert into public.crm_team (user_id) values (member_id)
      on conflict (user_id) do nothing;
  end loop;
end
$$;

-- Tells the signed-in person whether they are on the team, and nothing else.
create or replace function public.is_crm_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.crm_team where user_id = (select auth.uid()));
$$;
revoke all on function public.is_crm_member() from public, anon;
grant execute on function public.is_crm_member() to authenticated;

-- 2. The enquiries ---------------------------------------------------------
create table if not exists public.crm_leads (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(trim(name)) between 1 and 120),
  organisation   text check (char_length(organisation) <= 160),
  phone          text not null check (char_length(trim(phone)) between 5 and 30),
  trip_type      text check (char_length(trip_type) <= 40),
  group_size     integer check (group_size between 1 and 10000),
  destination    text check (char_length(destination) <= 160),
  travel_date    date,
  status         text not null default 'New'
                 check (status in ('New', 'Contacted', 'Quote sent', 'Confirmed', 'Travelled', 'Lost')),
  next_follow_up date,
  notes          text check (char_length(notes) <= 4000),
  -- Tick only when the customer has agreed to receive offers on WhatsApp.
  offers_ok      boolean not null default false,
  source         text check (char_length(source) <= 40),
  -- When WhatsApp was last opened with a message, and when they answered it.
  messaged_on    date,
  replied_on     date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create or replace function public.crm_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;
revoke all on function public.crm_touch_updated_at() from public, anon, authenticated;

create or replace trigger crm_leads_touch
  before update on public.crm_leads
  for each row execute function public.crm_touch_updated_at();

-- 3. Only the team can see or change enquiries -----------------------------
alter table public.crm_leads enable row level security;
revoke all on public.crm_leads from public, anon, authenticated;
grant select, insert, update, delete on public.crm_leads to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'crm_leads' and policyname = 'CRM team only'
  ) then
    create policy "CRM team only" on public.crm_leads
      for all to authenticated
      using ((select public.is_crm_member()))
      with check ((select public.is_crm_member()));
  end if;
end
$$;

commit;

-- Ask the website's data service to notice the new table straight away.
notify pgrst, 'reload schema';

select 'Enquiry list is ready' as result, count(*) as people_with_access from public.crm_team;

-- To remove someone later, run this on its own with their email:
--   delete from public.crm_team
--    where user_id = (select id from auth.users where email = 'person@example.com');
