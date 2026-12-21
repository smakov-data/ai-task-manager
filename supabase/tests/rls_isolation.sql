-- Run after applying the migration. Any failed assertion aborts the script.
begin;

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'rls-user-a@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'rls-user-b@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now()
  )
on conflict (id) do nothing;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

insert into public.tasks (title)
values ('RLS isolation test task');

do $$
declare
  inserted_owner uuid;
begin
  select user_id into inserted_owner
  from public.tasks
  where title = 'RLS isolation test task';

  if inserted_owner = '11111111-1111-4111-8111-111111111111'::uuid then
    raise notice 'PASS: user A inserted a task owned by user A via auth.uid() default';
  else
    raise exception 'FAIL: user A task was not created with the expected owner';
  end if;
end
$$;

select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

do $$
declare
  visible_count integer;
  affected_count integer;
  blocked_insert boolean := false;
begin
  select count(*) into visible_count
  from public.tasks
  where title = 'RLS isolation test task';

  if visible_count = 0 then
    raise notice 'PASS: user B cannot select user A task';
  else
    raise exception 'FAIL: user B selected user A task';
  end if;

  update public.tasks
  set title = 'RLS update should not happen'
  where title = 'RLS isolation test task';
  get diagnostics affected_count = row_count;

  if affected_count = 0 then
    raise notice 'PASS: user B cannot update user A task';
  else
    raise exception 'FAIL: user B updated user A task';
  end if;

  delete from public.tasks
  where title = 'RLS isolation test task';
  get diagnostics affected_count = row_count;

  if affected_count = 0 then
    raise notice 'PASS: user B cannot delete user A task';
  else
    raise exception 'FAIL: user B deleted user A task';
  end if;

  begin
    insert into public.tasks (user_id, title)
    values (
      '11111111-1111-4111-8111-111111111111',
      'RLS forged owner should not insert'
    );
  exception
    when insufficient_privilege then
      blocked_insert := true;
  end;

  if blocked_insert then
    raise notice 'PASS: user B cannot insert a task owned by user A';
  else
    raise exception 'FAIL: user B inserted a task owned by user A';
  end if;
end
$$;

reset role;
rollback;

select 'PASS: all task RLS isolation checks completed' as result;
