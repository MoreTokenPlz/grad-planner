-- 탈퇴 기능. Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run 한 번.
-- 로그인한 사람이 자기 계정만 지운다. 저장된 계획(plans)도 on delete cascade 로 함께 지워진다.
--
-- 이용자에게는 계정 테이블(auth.users)을 지울 권한이 없으므로 security definer 로 만든다.
-- 대신 지울 대상을 입력으로 받지 않고 로그인 토큰의 본인 id 로만 정해, 남의 계정은 지울 수 없다.

create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
