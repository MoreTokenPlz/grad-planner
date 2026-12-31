// Supabase 연결 설정. 비워 두면 로그인 없이 "이 브라우저에만 저장" 방식으로 동작합니다.
window.GRAD_CONFIG = {
  // 대시보드의 Project URL (예: https://abcdefgh.supabase.co)
  url: "https://ustdeledtngzadjhfcet.supabase.co",
  // Publishable key (sb_publishable_ 로 시작). 공개돼도 되는 키입니다.
  // secret key(sb_secret_)나 service_role 키는 절대 넣지 마세요.
  key: "sb_publishable_sL2I9eVL01d6aUB7KYnEag_cHYXmBi2",
  // 학번을 Supabase가 요구하는 이메일 모양으로 바꿀 때 붙이는 주소.
  // .invalid 는 실제로 존재할 수 없게 예약된 주소라 메일이 남에게 갈 일이 없습니다.
  // 남이 가진 실제 도메인으로 바꾸면 비밀번호 재설정 메일을 그쪽이 받을 수 있으니 주의하세요.
  loginDomain: "gradplanner.invalid",
};
