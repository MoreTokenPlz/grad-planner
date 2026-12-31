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

  /* ---- 계획 암호화 ----
     비밀번호로 만든 열쇠로 이 브라우저에서 암호화한 뒤 서버에 보낸다. 열쇠는 서버로 보내지 않으므로
     사이트 관리자가 데이터베이스를 열어도 계획 내용을 읽을 수 없다.
     열쇠는 꺼내 볼 수 없는 형태(extractable: false)로 이 브라우저에만 두고, 로그아웃하면 지운다. */
  const bytes = (text) => new TextEncoder().encode(text);
  const toBase64 = (buffer) => {
    let out = "";
    for (const b of new Uint8Array(buffer)) out += String.fromCharCode(b);
    return btoa(out);
  };
  const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

  async function makeKey(userId, password) {
    const base = await crypto.subtle.importKey("raw", bytes(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: bytes("gradplanner:" + userId), iterations: 600000 },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function encrypt(userId, plan) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: bytes(userId) }, keys.get(userId), bytes(JSON.stringify(plan)));
    // items 에는 계획이 없다. 데이터베이스의 형식 검사를 통과하면서, 암호화를 모르는 예전 화면이
    // 빈 계획으로 읽고 덮어쓰지 못하도록 글자로 바꿀 수 없는 값을 넣어 불러오기 오류가 나게 한다.
    return { v: 3, items: [{ id: { toString: null, valueOf: null } }], iv: toBase64(iv), enc: toBase64(sealed) };
  }
  async function decrypt(userId, data) {
    try {
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(data.iv), additionalData: bytes(userId) }, keys.get(userId), fromBase64(data.enc));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      throw Object.assign(new Error("저장된 계획의 암호를 풀지 못했어요."), { code: "decrypt" });
    }
  }

  const keys = new Map();
  /** 브라우저 안의 열쇠 보관함(IndexedDB) */
  function keyStore(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("gradplanner", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("keys");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("keys", mode);
        const request = action(tx.objectStore("keys"));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }
  async function rememberKey(userId, password) {
    const key = await makeKey(userId, password);
    keys.set(userId, key);
    // 보관하지 못해도 이번 접속에서는 쓸 수 있고, 다음에 다시 로그인하면 된다.
    try { await keyStore("readwrite", (s) => s.put(key, userId)); } catch (e) {}
  }

  async function forgetKeys() {
    keys.clear();
    try { await keyStore("readwrite", (s) => s.clear()); } catch (e) {}
  }

  const credentials = (studentId, password) => ({
    email: `${studentId}@${cfg.loginDomain}`,
    password,
  });

  return {
    enabled: !!client,
    problem,

    /** 로그인은 돼 있지만 열쇠가 없어 비밀번호를 다시 받아야 하는 상태 */
    needsPassword: false,

    /** 이미 로그인돼 있으면 사용자 id, 아니면 null */
    async current() {
      const { data, error } = await client.auth.getSession();
      if (error) throw explain(error);
      if (!data.session) return null;
      const id = data.session.user.id;
      if (!keys.has(id)) {
        let key = null;
        try { key = await keyStore("readonly", (s) => s.get(id)); } catch (e) {}
        if (!key) {
          this.needsPassword = true;
          await client.auth.signOut({ scope: "local" });
          return null;
        }
        keys.set(id, key);
      }
      return id;
    },
    async signIn(studentId, password) {
      const { data, error } = await client.auth.signInWithPassword(credentials(studentId, password));
      if (error) throw explain(error);
      await rememberKey(data.user.id, password);
      return data.user.id;
    },
    async signUp(studentId, password) {
      const { data, error } = await client.auth.signUp(credentials(studentId, password));
      if (error) throw explain(error);
      if (!data.session) throw new Error(MESSAGES.email_not_confirmed);
      await rememberKey(data.user.id, password);
      return data.user.id;
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw explain(error);
      await forgetKeys();
    },
    /** 탈퇴: 비밀번호를 다시 확인한 뒤 계정과 계획을 지운다. 되돌릴 수 없다. */
    async remove(password) {
      const { data } = await client.auth.getSession();
      if (!data.session) throw new Error("로그인이 풀렸어요. 다시 로그인한 뒤 탈퇴해 주세요.");
      const check = await client.auth.signInWithPassword({ email: data.session.user.email, password });
      if (check.error) throw check.error.code === "invalid_credentials" ? new Error("비밀번호가 맞지 않아요.") : explain(check.error);
      const { error } = await client.rpc("delete_my_account");
      if (error) throw error.code === "PGRST202" ? new Error("사이트 설정 문제예요: Supabase에서 delete_account.sql을 실행해야 해요.") : explain(error);
      try { await client.auth.signOut({ scope: "local" }); } catch (e) {} // 계정은 이미 없으므로 실패해도 된다
      await forgetKeys();
    },
    /** 다른 탭에서 로그아웃하거나 다른 사람으로 로그인했을 때 알려 준다. */
    onChange(callback) {
      client.auth.onAuthStateChange((event, session) => callback(session ? session.user.id : null));
    },

    /** 저장된 계획 또는 null. encrypted 가 true 가 아니면 암호화를 넣기 전에 저장한 계획이다. */
    async load(userId) {
      const { data, error } = await client.from("plans").select("data").eq("user_id", userId).maybeSingle();
      if (error) throw explain(error);
      if (!data) return null;
      return data.data.enc
        ? { ...(await decrypt(userId, data.data)), encrypted: true }
        : data.data;
    },
    async save(userId, plan) {
      const { error } = await client.from("plans").upsert({ user_id: userId, data: await encrypt(userId, plan) });
      if (error) throw explain(error);
    },
  };
})();
