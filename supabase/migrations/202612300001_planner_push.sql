-- Additive only; existing dashboard_data and its RLS are untouched.
create table if not exists public.planner_push_subscriptions (
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null check (length(endpoint) between 1 and 2048),
 subscription jsonb not null,
 created_at timestamptz not null default now(),
 primary key (user_id, endpoint),
 check (subscription->>'endpoint' = endpoint)
);
alter table public.planner_push_subscriptions enable row level security;
revoke all on public.planner_push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.planner_push_subscriptions to authenticated;
grant select, insert, update, delete on public.planner_push_subscriptions to service_role;
create policy planner_push_owner on public.planner_push_subscriptions
 for all to authenticated using (
  user_id = auth.uid() and exists (select 1 from public.dashboard_data d where d.user_id = auth.uid())
 ) with check (
  user_id = auth.uid() and exists (select 1 from public.dashboard_data d where d.user_id = auth.uid())
 );
create table if not exists public.planner_push_deliveries (
 user_id uuid not null,
 endpoint text not null,
 reminder_key text not null,
 created_at timestamptz not null default now(),
 primary key (user_id, endpoint, reminder_key),
 foreign key (user_id,endpoint) references public.planner_push_subscriptions(user_id,endpoint) on delete cascade
);
alter table public.planner_push_deliveries enable row level security;
revoke all on public.planner_push_deliveries from anon, authenticated;
grant select,insert,delete on public.planner_push_deliveries to service_role;
