/* الحساب والأصدقاء والكلانات (اختياري): تسجيل الدخول بحساب Google عبر Supabase.
   - تسجيل الدخول مرة واحدة ويبقى محفوظًا على الجهاز.
   - ملف شخصي: اسم + صورة + «معرّف اللاعب» (6 أحرف) لإضافة الأصدقاء.
   - كلان دائم برمز/رابط، ودعوة فورية للأصدقاء أو للكلان إلى غرفة لعبة.
   - الألعاب نفسها تبقى P2P (PeerJS)؛ الخادم يحمل الحسابات والدعوات فقط.
   المكتبة تُحمَّل عند الحاجة فقط، فلا تؤثر على اللعب بدون حساب أو بدون إنترنت. */
import { A } from "../core/app.js";

const SB_URL = "https://elhychzjuquxlcuboxzp.supabase.co",
  SB_KEY = "sb_publishable_xRJeKCgfkUs3RXqHf4ZwdA_c--r6xZf";
const CAP = window.Capacitor;
const APP_CB = "com.unclesworldcup.app://auth";
const GAMES = ["mafia", "qz", "azm", "dom", "kon", "tar", "trx"];
const AV_OK =
  /^https:\/\/(elhychzjuquxlcuboxzp\.supabase\.co\/storage\/v1\/object\/public\/avatars\/|lh[0-9]\.googleusercontent\.com\/)[^\s"'<>]*$/;
const ONLINE_MS = 150000;
const { $, esc } = A,
  t = (k, v) => A.t(k, v);
const S = (A.Social = {
  on: false,
  me: null,
  user: null,
  friends: [],
  reqIn: [],
  reqOut: [],
  clans: [],
  invites: [],
  open: null,
  err: "",
  busy: false,
});
let sb = null,
  sbP = null,
  chan = null,
  tick = null,
  pend = null;

A.addT({
  "acc.week": ["ترتيب الأسبوع", "This week's ranking", "Clasificación semanal"],
  "acc.weekNone": [
    "ماكو نتائج هذا الأسبوع بعد. العب جولة وتظهر هنا.",
    "No results yet this week. Play a round to appear here.",
    "Aún no hay resultados esta semana. Juega una ronda para aparecer.",
  ],
  "acc.weekHint": [
    "يبدأ من جديد كل سبت. الفوز 30 نقطة والمشاركة 10، والضعف بالغرف الأونلاين.",
    "Resets every Saturday. A win is 30 XP, taking part 10, doubled in online rooms.",
    "Se reinicia cada sábado. Ganar da 30 XP, participar 10, y el doble en salas en línea.",
  ],
  "acc.lastWeek": [
    "بطل الأسبوع الماضي: {n} ({x} XP)",
    "Last week's champion: {n} ({x} XP)",
    "Campeón de la semana pasada: {n} ({x} XP)",
  ],
  "acc.wl": ["{w} فوز من {p}", "{w} wins of {p}", "{w} de {p} ganadas"],
});
A.avOk = (u) => typeof u === "string" && AV_OK.test(u);
/* صورة اللاعب أو الحرف الأول من اسمه */
A.avatar = (u, name, cls = "av") =>
  A.avOk(u)
    ? `<img class="${cls}" src="${esc(u)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="${cls} avl">${esc((String(name || "?").trim()[0] || "?").toUpperCase())}</span>`;

const client = () =>
  sbP ||
  (sbP = A.script("js/vendor/supabase.min.js")
    .then(() => {
      sb = window.supabase.createClient(SB_URL, SB_KEY, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: !A.native,
          storageKey: "uwc-auth",
        },
      });
      sb.auth.onAuthStateChange((ev, ses) => {
        setTimeout(() => onSession(ses), 0);
      });
      return sb;
    })
    .catch((e) => {
      sbP = null;
      throw e;
    }));
S.client = client;

/* ===== الدخول / الخروج ===== */
/* هل فُعّل Google في لوحة Supabase؟ بدونه تظهر صفحة خطأ خارج التطبيق، فنعرض رسالة بدلها */
async function googleOn() {
  try {
    const r = await fetch(SB_URL + "/auth/v1/settings", { headers: { apikey: SB_KEY } });
    const j = await r.json();
    return !j || !j.external || j.external.google !== false;
  } catch (e) {
    return true;
  }
}
async function signIn() {
  S.err = "";
  render();
  try {
    if (!(await googleOn())) {
      S.err = t("acc.noGoogle");
      render();
      return;
    }
    await client();
    A.store.set("sbOn", 1);
    if (A.native) {
      const { data, error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: APP_CB, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
      await CAP.Plugins.Browser.open({ url: data.url });
    } else {
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: location.origin + location.pathname,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    }
  } catch (e) {
    S.err = t("acc.errLogin");
    render();
  }
}
/* سبب الفشل القادم من Google/Supabase ← رسالة مفهومة */
const loginErr = (d) =>
  t(
    /exchange external code|invalid_client|client secret/i.test(d || "")
      ? "acc.errSetup"
      : /access_denied|denied/i.test(d || "")
        ? "acc.errCancel"
        : "acc.errLogin",
  );
/* عودة تطبيق أندرويد من المتصفح: com.unclesworldcup.app://auth?code=... */
async function fromApp(url) {
  if (!url || !url.startsWith(APP_CB)) return;
  try {
    CAP.Plugins.Browser.close();
  } catch (e) {}
  const q = new URL(url.replace(APP_CB, "https://x/auth")).searchParams,
    code = q.get("code");
  if (!code) {
    S.err = loginErr(q.get("error_description") || q.get("error"));
    render();
    return;
  }
  try {
    await client();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } catch (e) {
    S.err = t("acc.errLogin");
    render();
  }
}
async function signOut() {
  try {
    await sb.auth.signOut();
  } catch (e) {}
  A.store.set("sbOn", 0);
  onSession(null);
}

async function onSession(ses) {
  const u = (ses && ses.user) || null;
  if ((u && u.id) === (S.user && S.user.id)) return;
  S.user = u;
  S.on = !!u;
  if (chan) {
    try {
      sb.removeChannel(chan);
    } catch (e) {}
    chan = null;
  }
  clearInterval(tick);
  tick = null;
  if (!u) {
    S.me = null;
    S.friends = [];
    S.reqIn = [];
    S.reqOut = [];
    S.clans = [];
    S.invites = [];
    S.board = [];
    headBtn();
    render();
    return;
  }
  A.store.set("sbOn", 1);
  /* إزالة ?code= من العنوان بعد الدخول على الويب */
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("code")) {
      q.delete("code");
      history.replaceState(
        history.state,
        "",
        location.pathname + (q.toString() ? "?" + q : "") + location.hash,
      );
    }
  } catch (e) {}
  await loadAll();
  await syncStats();
  live();
  touch();
  tick = setInterval(() => {
    if (!document.hidden) touch();
  }, 60000);
  const pc = A.store.get("pendClan", "");
  if (pc) {
    A.store.set("pendClan", "");
    clanJoin(pc);
  }
  recentInvites();
}
/* المستوى يُحفظ بالحساب. إحصائيات الجهاز تُدمج إذا كانت لهذا الحساب أو لضيف، ولا تنتقل من حساب إلى آخر */
async function syncStats() {
  const uid = S.user && S.user.id;
  if (!uid) return;
  const { data, error } = await sb.from("progress").select("stats").eq("user_id", uid).limit(1);
  if (error || !S.user || S.user.id !== uid) return;
  const own = A.store.get("statsOwner", null);
  A.Stats.merge(data && data[0] && data[0].stats, !own || own === uid);
  A.store.set("statsOwner", uid);
  saveStats();
}
const saveStats = () =>
  S.user &&
  A.store.get("statsOwner", null) === S.user.id &&
  sb
    .from("progress")
    .upsert({ user_id: S.user.id, stats: A.Stats.raw() })
    .then(
      () => {},
      () => {},
    );
/* نهاية جولة: نقاط الأسبوع يحسبها الخادم */
S.result = (game, x) => {
  if (!S.on || !sb) return;
  saveStats();
  sb.rpc("add_result", { g: game, win: !!x.win, solo: !!x.solo }).then(loadBoard, () => {});
};
async function loadBoard() {
  if (!S.user) return;
  try {
    const { data, error } = await sb.rpc("board");
    if (!error) {
      S.board = Array.isArray(data) ? data : [];
      render();
    }
  } catch (e) {}
}
/* ترتيب الأسبوع بين الأصدقاء أو داخل كلان */
function boardHtml() {
  const k = S.clans.some((c) => c.id === S.bsel) ? S.bsel : "",
    cl = S.clans.find((c) => c.id === k),
    ps = cl ? cl.members : [S.me, ...S.friends].filter(Boolean);
  const at = (id, cur) => (S.board || []).find((r) => r.user_id === id && !!r.cur === cur);
  const rows = ps
    .map((p) => ({ p, r: at(p.id, true) }))
    .filter((x) => x.r)
    .sort((a, b) => b.r.xp - a.r.xp || b.r.wins - a.r.wins);
  const old = ps
    .map((p) => ({ p, r: at(p.id, false) }))
    .filter((x) => x.r)
    .sort((a, b) => b.r.xp - a.r.xp)[0];
  return `<h2>${esc(t("acc.week"))}</h2>${S.clans.length ? `<div class="chips wrap">${[["", t("acc.friends")], ...S.clans.map((c) => [c.id, c.name])].map(([i, n]) => `<button class="chip" data-a="board" data-id="${esc(i)}" aria-pressed="${i === k}">${esc(n)}</button>`).join("")}</div>` : ""}
      ${old ? `<p class="note">👑 ${esc(t("acc.lastWeek", { n: old.p.name, x: +old.r.xp }))}</p>` : ""}
      ${rows.length ? `<ol class="wboard">${rows.map(({ p, r }, i) => `<li class="mrow${p.id === S.user.id ? " me" : ""}"><b class="rk">${["🥇", "🥈", "🥉"][i] || i + 1}</b><span class="who">${A.avatar(p.avatar, p.name)}${esc(p.name)}</span><small>${esc(t("acc.wl", { w: +r.wins, p: +r.plays }))}</small><b dir="ltr">${+r.xp} XP</b></li>`).join("")}</ol>` : `<p class="note">${esc(t("acc.weekNone"))}</p>`}
      <p class="lh">${esc(t("acc.weekHint"))}</p>`;
}
const touch = () =>
  sb.rpc("touch").then(
    () => {},
    () => {},
  );
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.on) {
    touch();
    loadAll();
  }
});

/* ===== تحميل البيانات ===== */
async function loadAll() {
  if (!S.user) return;
  const uid = S.user.id;
  const [p, f, c] = await Promise.all([
    sb.from("profiles").select("id,pid,name,avatar,last_seen"),
    sb.from("friendships").select("a,b,status"),
    sb.from("clans").select("id,name,code,owner,clan_members(user_id,joined_at)"),
  ]);
  if (p.error || f.error || c.error) {
    S.err = t("acc.errNet");
    render();
    return;
  }
  const P = {};
  (p.data || []).forEach((x) => (P[x.id] = x));
  S.people = P;
  S.me = P[uid] || null;
  if (S.me && S.me.name) {
    A.store.set("joinName", S.me.name);
    ["qzName", "azmName", "domName", "konName", "tarName", "trxName", "jname"].forEach((k) => {
      const i = $(k);
      if (i && !i.value) {
        i.value = S.me.name;
        i.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }); // الاسم جاهز في كل الغرف
  }
  const fr = f.data || [],
    o = (x) => (x.a === uid ? x.b : x.a);
  S.friends = fr
    .filter((x) => x.status === "accepted")
    .map(o)
    .map((id) => P[id])
    .filter(Boolean)
    .sort((a, b) => onl(b) - onl(a) || a.name.localeCompare(b.name));
  S.reqIn = fr
    .filter((x) => x.status === "pending" && x.b === uid)
    .map((x) => P[x.a])
    .filter(Boolean);
  S.reqOut = fr
    .filter((x) => x.status === "pending" && x.a === uid)
    .map((x) => P[x.b])
    .filter(Boolean);
  S.clans = (c.data || [])
    .map((k) => ({
      id: k.id,
      name: k.name,
      code: k.code,
      owner: k.owner,
      members: (k.clan_members || [])
        .map((m) => P[m.user_id])
        .filter(Boolean)
        .sort((a, b) => onl(b) - onl(a)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  S.err = "";
  headBtn();
  render();
  loadBoard();
}
const onl = (p) => (p && Date.now() - new Date(p.last_seen).getTime() < ONLINE_MS ? 1 : 0);

/* ===== التحديث الفوري: الدعوات وطلبات الصداقة ===== */
function live() {
  chan = sb
    .channel("uwc-" + S.user.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "invites" }, (e) => gotInvite(e.new))
    .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => loadAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "clan_members" }, () => loadAll())
    .subscribe();
}
async function recentInvites() {
  const since = new Date(Date.now() - 180000).toISOString();
  const { data } = await sb
    .from("invites")
    .select("*")
    .gt("created_at", since)
    .neq("from_user", S.user.id)
    .order("created_at", { ascending: false })
    .limit(5);
  (data || []).reverse().forEach(gotInvite);
}
async function gotInvite(v) {
  if (!v || !S.user || v.from_user === S.user.id || !GAMES.includes(v.game)) return;
  if (Date.now() - new Date(v.created_at).getTime() > 300000) return;
  if (S.invites.some((x) => x.id === v.id)) return;
  await loadAll();
  const who = S.people && S.people[v.from_user];
  const clan = v.clan_id && S.clans.find((c) => c.id === v.clan_id);
  S.invites.unshift({
    id: v.id,
    game: v.game,
    code: String(v.code)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, ""),
    who,
    clan,
    at: Date.now(),
  });
  S.invites = S.invites.slice(0, 5);
  toast();
  render();
  if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
}

/* ===== شريط الدعوة ===== */
let toastEl = null;
function toast() {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "invtoast hide";
    toastEl.setAttribute("role", "alert");
    document.body.appendChild(toastEl);
    toastEl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const v = S.invites.find((x) => x.id === b.dataset.id);
      S.invites = S.invites.filter((x) => x !== v);
      if (b.dataset.k === "go" && v) acceptInvite(v);
      toast();
      render();
    });
  }
  const v = S.invites.find((x) => Date.now() - x.at < 90000);
  toastEl.classList.toggle("hide", !v);
  if (!v) return;
  toastEl.innerHTML = `${A.avatar(v.who && v.who.avatar, v.who && v.who.name)}<span class="txt">${esc(inviteText(v))}</span>
      <button class="main" data-k="go" data-id="${esc(v.id)}">${esc(t("acc.joinNow"))}</button><button class="icon x" data-k="x" data-id="${esc(v.id)}" aria-label="×">${A.ico("close")}</button>`;
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(toast, 90000);
}
const inviteText = (v) =>
  t(v.clan ? "acc.invClan" : "acc.inv", {
    n: v.who ? v.who.name : "?",
    g: t("tab." + v.game),
    c: v.clan ? v.clan.name : "",
  });
function acceptInvite(v) {
  if (!/^[A-Z0-9]{4,8}$/.test(v.code)) return;
  A.closeSheet(() => enter(v));
}
function enter(v) {
  A.go(v.game);
  if (v.game === "mafia") A.mafiaJoinCode && A.mafiaJoinCode(v.code);
  else {
    const L = A.lobbies && A.lobbies[v.game];
    L && L.joinCode(v.code);
  }
}

/* ===== إرسال الدعوات ===== */
/* تُستدعى من شاشة الغرفة عند فتحها؛ إن كان هناك «ابدأ لعبة» معلّق ترسل الدعوة تلقائيًا */
S.roomOpen = (game, code) => {
  if (!S.on || !pend || !pend.start || pend.start.game !== game) return;
  const x = pend.start;
  pend = null;
  sendInvites(game, code, x.to);
};
async function sendInvites(game, code, to) {
  if (!S.on || !code) return 0;
  const rows = to.map((x) => (x.clan ? { clan_id: x.clan, game, code } : { to_user: x.user, game, code }));
  const { error } = await sb.from("invites").insert(rows);
  A.flash(t(!error ? "acc.sent" : /limit/.test(error.message) ? "acc.errLimit" : "acc.errNet"));
  return error ? 0 : rows.length;
}
/* «ابدأ لعبة» من صفحة صديق أو كلان: نفتح غرفة في اللعبة ونرسل الدعوة عند جاهزيتها */
function startWith(game, to) {
  if (!GAMES.includes(game)) return;
  pend = { start: { game, to } };
  A.go && A.go(game);
  if (game === "mafia") A.mafiaHostRoom && A.mafiaHostRoom();
  else {
    const L = A.lobbies && A.lobbies[game];
    L && L.hostAuto();
  }
}
/* نافذة اختيار من ندعو (من داخل غرفة مفتوحة) */
S.pickInvite = (game, code) => {
  if (!S.on) {
    A.go("acct");
    return;
  }
  const opts = [
    ...S.clans.map((c) => ({ k: "c:" + c.id, n: "👥 " + c.name })),
    ...S.friends.map((f) => ({ k: "u:" + f.id, n: (onl(f) ? "🟢 " : "") + f.name })),
  ];
  const dlg = A.sheet(
    t("acc.inviteTo", { g: t("tab." + game) }),
    `${
      opts.length
        ? `<div class="chips wrap">${opts.map((o) => `<button class="chip" data-k="${esc(o.k)}" aria-pressed="false">${esc(o.n)}</button>`).join("")}</div>
      <div class="row"><button class="main" data-k="send" disabled>${esc(t("acc.send"))}</button></div>`
        : `<p class="note">${esc(t("acc.noOne"))}</p>`
    }`,
  );
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    if (b.dataset.k === "send") {
      const to = [...dlg.querySelectorAll('.chip[aria-pressed="true"]')].map((c) => {
        const [k, id] = c.dataset.k.split(":");
        return k === "c" ? { clan: id } : { user: id };
      });
      b.disabled = true;
      await sendInvites(game, code, to);
      A.closeSheet();
      return;
    }
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    dlg.querySelector('[data-k="send"]').disabled = !dlg.querySelector('.chip[aria-pressed="true"]');
  });
};
S.inviteBtn = (game, code) =>
  S.on
    ? `<button class="main alt" data-inv="${esc(game)}" data-code="${esc(code)}">${A.ico("users")} ${esc(t("acc.inviteBtn"))}</button>`
    : "";
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-inv]");
  if (b) S.pickInvite(b.dataset.inv, b.dataset.code);
});

/* ===== الأصدقاء والكلانات ===== */
async function rpc(fn, args) {
  S.busy = true;
  render();
  const { data, error } = await sb.rpc(fn, args);
  S.busy = false;
  if (error) {
    S.err = t(
      /limit/.test(error.message)
        ? "acc.errLimit"
        : /full/.test(error.message)
          ? "acc.errFull"
          : "acc.errNet",
    );
    render();
    return undefined;
  }
  S.err = "";
  return data;
}
async function addFriend(pid) {
  pid = String(pid || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (pid.length !== 6) {
    S.err = t("acc.badId");
    render();
    return;
  }
  const r = await rpc("friend_request", { p: pid });
  if (r === undefined) return;
  S.note = t("acc.fr." + r);
  await loadAll();
}
async function clanJoin(code) {
  code = String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) {
    S.err = t("acc.badCode");
    render();
    return;
  }
  const r = await rpc("clan_join", { cd: code });
  if (r === undefined) return;
  if (!r) {
    S.err = t("acc.noClan");
    render();
    return;
  }
  S.open = r;
  await loadAll();
}

/* ===== أيقونة الحساب في الرأس ===== */
function headBtn() {
  const b = $("acctBtn");
  if (!b) return;
  const n = S.reqIn.length;
  b.innerHTML = S.me ? A.avatar(S.me.avatar, S.me.name, "av hav") : A.ico("user");
  b.classList.toggle("dot", n > 0);
}

/* ===== صفحة الحساب ===== */
function render() {
  const box = $("acct");
  if (!box || box.classList.contains("hide")) return;
  if (!S.on) {
    box.innerHTML = `<h1 class="ph">${esc(t("acc.h"))}</h1><p class="sub">${esc(t("acc.why"))}</p>
        ${S.err ? `<p class="note err">${esc(S.err)}</p>` : ""}
        <button class="main gbtn" data-a="in"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4" stroke="none"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853" stroke="none"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z" fill="#FBBC05" stroke="none"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" fill="#EA4335" stroke="none"/></svg> ${esc(t("acc.google"))}</button>
        <p class="note">${esc(t("acc.offline"))}</p>`;
    return;
  }
  const me = S.me || { name: "…", pid: "……" };
  const pl = (p) =>
    `<span class="who">${A.avatar(p.avatar, p.name)}<i class="on${onl(p) ? " y" : ""}"></i>${esc(p.name)}</span>`;
  const gameChips = (k) =>
    `<div class="chips wrap gch">${GAMES.map((g) => `<button class="chip" data-a="play" data-g="${g}" data-to="${esc(k)}">${esc(t("tab." + g))}</button>`).join("")}</div>`;
  const inv = S.invites.length
    ? `<h2>${esc(t("acc.invites"))}</h2><ul class="slist">${S.invites.map((v) => `<li class="mrow">${A.avatar(v.who && v.who.avatar, v.who && v.who.name)}<span>${esc(inviteText(v))}</span><button class="chip" data-a="inv" data-id="${esc(v.id)}">${esc(t("acc.joinNow"))}</button></li>`).join("")}</ul>`
    : "";
  const open = S.clans.find((c) => c.id === S.open);
  box.innerHTML = `<div class="prof">
        <label class="avpick" title="${esc(t("acc.photo"))}">${A.avatar(me.avatar, me.name, "av big")}<input type="file" accept="image/*" id="avFile" hidden><small>${esc(t("acc.photo"))}</small></label>
        <div class="pinfo"><div class="mrow"><input class="qin" id="accName" maxlength="24" value="${esc(me.name)}"><button class="chip" data-a="name">${esc(t("acc.save"))}</button></div>
        <div class="mrow"><span>${esc(t("acc.myId"))}</span><b class="pid" dir="ltr">${esc(me.pid)}</b><button class="chip" data-a="copyId">${esc(t("acc.copy"))}</button></div></div>
      </div>
      ${S.err ? `<p class="note err">${esc(S.err)}</p>` : S.note ? `<p class="note">${esc(S.note)}</p>` : ""}
      ${inv}
      ${boardHtml()}
      <h2>${esc(t("acc.clans"))}</h2>
      ${
        S.clans.length
          ? `<ul class="slist">${S.clans
              .map(
                (
                  c,
                ) => `<li><button class="clanrow" data-a="clan" data-id="${c.id}" aria-expanded="${c.id === S.open}"><b>${esc(c.name)}</b><small>${esc(t("acc.members", { n: c.members.length, o: c.members.filter(onl).length }))}</small></button>
        ${
          c.id === S.open
            ? `<div class="clanbox">
          <div class="mrow"><span>${esc(t("acc.clanCode"))}</span><b class="pid" dir="ltr">${esc(c.code)}</b><button class="chip" data-a="clanLink" data-code="${esc(c.code)}">${esc(t("room.link"))}</button></div>
          <p class="lh">${esc(t("acc.startClan"))}</p>${gameChips("c:" + c.id)}
          <ol class="mall">${c.members.map((m) => `<li class="mrow">${pl(m)}${m.id === c.owner ? `<small>${esc(t("acc.owner"))}</small>` : ""}${c.owner === S.user.id && m.id !== S.user.id ? `<button class="chip" data-a="kick" data-c="${c.id}" data-u="${m.id}">${esc(t("room.kick"))}</button>` : ""}</li>`).join("")}</ol>
          <button class="main alt" data-a="leave" data-id="${c.id}">${esc(t("acc.leave"))}</button></div>`
            : ""
        }</li>`,
              )
              .join("")}</ul>`
          : `<p class="note">${esc(t("acc.noClans"))}</p>`
      }
      <div class="mrow"><input class="qin" id="clanName" maxlength="30" placeholder="${esc(t("acc.clanName"))}"><button class="chip" data-a="mkClan">${esc(t("acc.create"))}</button></div>
      <div class="mrow"><input class="qin code" id="clanCode" maxlength="6" placeholder="${esc(t("acc.code"))}" dir="ltr"><button class="chip" data-a="joinClan">${esc(t("net.join"))}</button></div>
      <h2>${esc(t("acc.friends"))}</h2>
      <div class="mrow"><input class="qin code" id="frId" maxlength="6" placeholder="${esc(t("acc.idph"))}" dir="ltr"><button class="chip" data-a="addFr">${esc(t("acc.add"))}</button></div>
      ${S.reqIn.length ? `<h3 class="lh">${esc(t("acc.reqIn"))}</h3><ul class="slist">${S.reqIn.map((p) => `<li class="mrow">${pl(p)}<button class="chip" data-a="acc" data-u="${p.id}">${esc(t("acc.accept"))}</button><button class="chip" data-a="rm" data-u="${p.id}">${esc(t("acc.reject"))}</button></li>`).join("")}</ul>` : ""}
      ${S.friends.length ? `<ul class="slist">${S.friends.map((p) => `<li><div class="mrow">${pl(p)}<button class="chip" data-a="fplay" data-u="${p.id}" aria-expanded="${S.fopen === p.id}">${esc(t("acc.play"))}</button></div>${S.fopen === p.id ? `${gameChips("u:" + p.id)}<button class="chip" data-a="rm" data-u="${p.id}">${esc(t("acc.unfriend"))}</button>` : ""}</li>`).join("")}</ul>` : `<p class="note">${esc(t("acc.noFriends"))}</p>`}
      ${S.reqOut.length ? `<h3 class="lh">${esc(t("acc.reqOut"))}</h3><ul class="slist">${S.reqOut.map((p) => `<li class="mrow">${pl(p)}<button class="chip" data-a="rm" data-u="${p.id}">${esc(t("acc.cancel"))}</button></li>`).join("")}</ul>` : ""}
      <div class="row" style="margin-top:18px"><button class="main alt" data-a="out">${esc(t("acc.out"))}</button><button class="main alt danger" data-a="del">${esc(t("acc.del"))}</button></div>`;
}
S.render = render;

/* تصغير الصورة إلى 256×256 (قص من المنتصف) ثم رفعها */
function resize(file) {
  return new Promise((ok, no) => {
    const img = new Image(),
      u = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const s = Math.min(img.width, img.height),
        x = (img.width - s) / 2,
        y = (img.height - s) / 2;
      c.getContext("2d").drawImage(img, x, y, s, s, 0, 0, 256, 256);
      URL.revokeObjectURL(u);
      c.toBlob((b) => (b ? ok(b) : no(new Error("img"))), "image/jpeg", 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(u);
      no(new Error("img"));
    };
    img.src = u;
  });
}
async function setPhoto(file) {
  if (!file || !/^image\//.test(file.type)) return;
  S.busy = true;
  S.note = t("acc.uploading");
  render();
  try {
    const blob = await resize(file),
      path = S.user.id + "/a.jpg";
    const up = await sb.storage
      .from("avatars")
      .upload(path, blob, { upsert: true, contentType: "image/jpeg", cacheControl: "60" });
    if (up.error) throw up.error;
    const url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
    const r = await sb.from("profiles").update({ avatar: url }).eq("id", S.user.id);
    if (r.error) throw r.error;
    S.note = "";
    await loadAll();
  } catch (e) {
    S.busy = false;
    S.note = "";
    S.err = t("acc.errPhoto");
    render();
  }
}
async function setName(n) {
  n = A.RoomUtil.clean(n).slice(0, 24);
  if (!n) return;
  const r = await sb.from("profiles").update({ name: n }).eq("id", S.user.id);
  if (r.error) {
    S.err = t("acc.errNet");
    render();
    return;
  }
  A.store.set("joinName", n);
  S.note = t("acc.saved");
  await loadAll();
}
const clanLink = (code) => `${A.siteUrl()}?clan=${code}#acct`;

S.init = function () {
  const box = $("acct");
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    S.note = "";
    if (a === "in") signIn();
    else if (a === "out") signOut();
    else if (a === "del") {
      if (!confirm(t("acc.delQ"))) return;
      try {
        await sb.storage.from("avatars").remove([S.user.id + "/a.jpg"]);
      } catch (e) {}
      if ((await rpc("delete_account", {})) !== undefined) signOut();
    } else if (a === "name") setName($("accName").value);
    else if (a === "copyId") A.copy(S.me.pid, b);
    else if (a === "addFr") addFriend($("frId").value);
    else if (a === "acc") {
      if ((await rpc("friend_accept", { u: b.dataset.u })) !== undefined) loadAll();
    } else if (a === "rm") {
      if ((await rpc("friend_remove", { u: b.dataset.u })) !== undefined) {
        S.fopen = null;
        loadAll();
      }
    } else if (a === "fplay") {
      S.fopen = S.fopen === b.dataset.u ? null : b.dataset.u;
      render();
    } else if (a === "mkClan") {
      const n = $("clanName").value.trim();
      if (!n) return;
      const id = await rpc("clan_create", { n });
      if (id) {
        S.open = id;
        loadAll();
      }
    } else if (a === "joinClan") clanJoin($("clanCode").value);
    else if (a === "board") {
      S.bsel = b.dataset.id;
      render();
    } else if (a === "clan") {
      S.open = S.open === b.dataset.id ? null : b.dataset.id;
      render();
    } else if (a === "clanLink") {
      const u = clanLink(b.dataset.code);
      if (navigator.share) navigator.share({ title: t("acc.clanShare"), url: u }).catch(() => {});
      else A.copy(u, b);
    } else if (a === "leave") {
      if (confirm(t("acc.leaveQ")) && (await rpc("clan_leave", { c: b.dataset.id })) !== undefined) {
        S.open = null;
        loadAll();
      }
    } else if (a === "kick") {
      if ((await rpc("clan_kick", { c: b.dataset.c, u: b.dataset.u })) !== undefined) loadAll();
    } else if (a === "play") {
      const [k, id] = b.dataset.to.split(":");
      startWith(b.dataset.g, [k === "c" ? { clan: id } : { user: id }]);
    } else if (a === "inv") {
      const v = S.invites.find((x) => x.id === b.dataset.id);
      S.invites = S.invites.filter((x) => x !== v);
      toast();
      if (v) acceptInvite(v);
    }
  });
  box.addEventListener("change", (e) => {
    if (e.target.id === "avFile") setPhoto(e.target.files[0]);
  });
  box.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const m = { frId: "addFr", clanName: "mkClan", clanCode: "joinClan", accName: "name" }[e.target.id];
    if (m) {
      const b = box.querySelector(`[data-a="${m}"]`);
      b && b.click();
    }
  });
  document.addEventListener("langchange", () => {
    render();
    toast();
  });
  if (A.native && CAP.Plugins.App) {
    CAP.Plugins.App.addListener("appUrlOpen", (d) => fromApp(d && d.url));
    CAP.Plugins.App.getLaunchUrl()
      .then((d) => d && fromApp(d.url))
      .catch(() => {});
  }
  const q = new URLSearchParams(location.search);
  if (q.get("clan")) A.store.set("pendClan", String(q.get("clan")).slice(0, 6));
  /* عودة من Google بخطأ: نعرض السبب وننظّف العنوان */
  if (q.get("error")) {
    S.err = loginErr(q.get("error_description") || q.get("error"));
    try {
      history.replaceState(history.state, "", location.pathname + "#acct");
    } catch (e) {}
  }
  /* نحمّل المكتبة فقط إذا سجّل المستخدم دخوله سابقًا أو عاد من صفحة Google */
  if (A.store.get("sbOn", 0) || q.has("code"))
    client()
      .then((c) => c.auth.getSession())
      .then((r) => onSession(r.data.session))
      .catch(() => {});
  headBtn();
};
/* عند فتح صفحة الحساب */
S.show = () => {
  if (!sb && !S.on && A.store.get("sbOn", 0)) client().catch(() => {});
  render();
  if (S.on) loadAll();
};
