create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '' check (length(description) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'completed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_user_id_idx on public.tasks(user_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index ai_requests_user_time_idx on public.ai_requests(user_id, created_at desc);

alter table public.tasks enable row level security;
alter table public.ai_requests enable row level security;

create policy "Users can select their tasks"
on public.tasks for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users can insert their tasks"
on public.tasks for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "Users can update their tasks"
on public.tasks for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users can delete their tasks"
on public.tasks for delete to authenticated
using (user_id = (select auth.uid()));

create policy "Users can select their AI requests"
on public.ai_requests for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users can insert their AI requests"
on public.ai_requests for insert to authenticated
with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert on public.ai_requests to authenticated;
grant usage, select on sequence public.ai_requests_id_seq to authenticated;

revoke all on public.tasks from anon;
revoke all on public.ai_requests from anon;
revoke all on sequence public.ai_requests_id_seq from anon;
