// 로그인과 서버 저장만 담당한다. 화면은 app.js 가 그린다.
const Account = (() => {
  const cfg = window.GRAD_CONFIG || {};

  // 관리자용 키는 보안 규칙을 건너뛰므로, 실수로 넣었으면 아예 쓰지 않는다.
  function isAdminKey(key) {
    if (key.startsWith("sb_secret_")) return true;
    try {
      const body = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(body)).role === "service_role";
    } catch (e) {
      return false;
    }
  }

  let client = null;
  let problem = "";
  if (cfg.url && cfg.key) {
    if (isAdminKey(cfg.key)) problem = "config.js에 관리자용 키가 들어 있어 로그인을 껐어요.";
    else if (!window.supabase) problem = "로그인 기능을 불러오지 못했어요. 새로고침해 보세요.";
    else client = window.supabase.createClient(cfg.url, cfg.key);
  }

  const MESSAGES = {
    invalid_credentials: "학번 또는 비밀번호가 맞지 않아요.",
    user_already_exists: "이미 가입된 학번이에요. 로그인해 주세요.",
    email_exists: "이미 가입된 학번이에요. 로그인해 주세요.",
    weak_password: "더 긴 비밀번호를 써 주세요.",
    over_request_rate_limit: "시도가 너무 많았어요. 잠시 뒤에 다시 해 주세요.",
    over_email_send_rate_limit: "사이트 설정 문제예요: Supabase에서 Confirm email을 꺼야 해요.",
    email_not_confirmed: "사이트 설정 문제예요: Supabase에서 Confirm email을 꺼야 해요.",
    email_address_invalid: "사이트 설정 문제예요: config.js의 loginDomain을 Supabase가 받지 않아요.",
    signup_disabled: "지금은 새로 가입할 수 없어요.",
  };
  const explain = (error) =>
    new Error(MESSAGES[error.code] || "서버에 연결하지 못했어요. 잠시 뒤에 다시 해 주세요.");

  const credentials = (studentId, password) => ({
    email: `${studentId}@${cfg.loginDomain}`,
    password,
  });

  return {
    enabled: !!client,
    problem,

    /** 이미 로그인돼 있으면 사용자 id, 아니면 null */
    async current() {
      const { data, error } = await client.auth.getSession();
      if (error) throw explain(error);
      return data.session ? data.session.user.id : null;
    },
    async signIn(studentId, password) {
      const { data, error } = await client.auth.signInWithPassword(credentials(studentId, password));
      if (error) throw explain(error);
      return data.user.id;
    },
    async signUp(studentId, password) {
      const { data, error } = await client.auth.signUp(credentials(studentId, password));
      if (error) throw explain(error);
      if (!data.session) throw new Error(MESSAGES.email_not_confirmed);
      return data.user.id;
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw explain(error);
    },
    /** 다른 탭에서 로그아웃하거나 다른 사람으로 로그인했을 때 알려 준다. */
    onChange(callback) {
      client.auth.onAuthStateChange((event, session) => callback(session ? session.user.id : null));
    },

    /** 저장된 계획(JSON) 또는 null */
    async load(userId) {
      const { data, error } = await client.from("plans").select("data").eq("user_id", userId).maybeSingle();
      if (error) throw explain(error);
      return data ? data.data : null;
    },
    async save(userId, plan) {
      const { error } = await client.from("plans").upsert({ user_id: userId, data: plan });
      if (error) throw explain(error);
    },
  };
})();
