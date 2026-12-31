-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run 한 번.
-- 한 사람당 한 줄: 수강 계획 전체를 JSON 한 덩어리로 저장한다.

create table public.plans (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  constraint plans_data_shape check (coalesce(jsonb_typeof(data -> 'items') = 'array', false)),
  constraint plans_data_size  check (octet_length(data::text) <= 100000)
);

-- 행 단위 보안(RLS): 로그인한 사람은 user_id 가 자기 것인 줄만 다룰 수 있다.
-- 웹에 공개되는 키로 접속해도 이 규칙을 지나야 하므로, 이 부분이 실제 보안 장치다.
alter table public.plans enable row level security;

revoke all on public.plans from anon, authenticated;
grant select, insert, update, delete on public.plans to authenticated;

create policy "read own plan" on public.plans
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "create own plan" on public.plans
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "update own plan" on public.plans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "delete own plan" on public.plans
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 저장 시각은 브라우저가 보낸 값이 아니라 서버 시각으로 기록한다.
create function public.set_plan_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger plans_updated_at
  before insert or update on public.plans
  for each row execute function public.set_plan_updated_at();
