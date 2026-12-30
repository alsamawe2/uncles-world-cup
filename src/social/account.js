/* حالة الحساب: الجلسة، الملف الشخصي، الأصدقاء، الكلانات، وترتيب الأسبوع.
   الألعاب نفسها لا تمر من هنا. كل تغيير يطلق حدث "account" فتعيد الواجهات رسم نفسها. */
import { emit, on } from "../core/bus.js";
import { rememberName, rememberSignIn, setAccountIdentity } from "../core/identity.js";
import { squareJpeg } from "../core/image.js";
import { store } from "../core/storage.js";
import { cleanText } from "../net/guard.js";
import { mergeAccountStats, readStats } from "../ui/progress.js";
import { boardGame, serializeStats } from "../ui/progress-rules.js";
import { AccountError, callRpc, getClient } from "./client.js";

const ONLINE_MS = 150_000;
const HEARTBEAT_MS = 60_000;
const FRESH_MS = 30_000;
const NAME_LENGTH = 24;
const ID_LENGTH = 6;
const STATS_OWNER_KEY = "statsOwner";
const PENDING_CLAN_KEY = "pendClan";

const signedOut = () => ({
  user: null,
  me: null,
  people: {},
  friends: [],
  incoming: [],
  outgoing: [],
  clans: [],
  board: null, // نتائج الأسبوع، تُطلب عند فتح الترتيب
  invites: [],
  isOffline: false, // فشل آخر تحميل
});

export const account = signedOut();

const changed = () => emit("account", account);

export const isOnline = (person) => Date.now() - Date.parse(person?.last_seen ?? 0) < ONLINE_MS;

const onlineFirst = (a, b) => isOnline(b) - isOnline(a) || a.name.localeCompare(b.name);

/* ===== الجلسة ===== */

let started = null;
let live = null;
let heartbeat = 0;

/** يحمّل الحساب المحفوظ على الجهاز، ويتابع الدخول والخروج. */
export function startAccount() {
  started ??= (async () => {
    const client = await getClient();
    /* استدعاء الخادم من داخل المستمع يعلّق قفل الجلسة، فنؤجّله */
    client.auth.onAuthStateChange((_, session) =>
      setTimeout(() => useSession(session?.user ?? null).catch(() => {})),
    );
    const { data } = await client.auth.getSession();
    await useSession(data.session?.user ?? null);
  })().catch((error) => {
    started = null;
    throw error;
  });
  return started;
}

function disconnect(client) {
  clearInterval(heartbeat);
  if (live) client.removeChannel(live);
  live = null;
}

async function useSession(user) {
  if (user?.id === account.user?.id) return;
  const client = await getClient();
  disconnect(client);
  Object.assign(account, signedOut(), { user });
  setAccountIdentity();
  changed();
  if (!user) return;
  rememberSignIn(true);
  await refresh();
  if (account.me) rememberName(account.me.name); // اسم الحساب جاهز في كل الغرف
  await loadStats(client);
  if (account.user?.id !== user.id) return; // خرج أثناء التحميل
  live = listen(client);
  touch();
  heartbeat = setInterval(() => document.hidden || touch(), HEARTBEAT_MS);
  const clan = store.get(PENDING_CLAN_KEY, "");
  if (clan) {
    store.set(PENDING_CLAN_KEY, "");
    await joinClan(clan).catch(() => {});
  }
  const { showRecentInvites } = await import("./invites.js");
  await showRecentInvites();
}

const touch = () => callRpc("touch").catch(() => {});

function listen(client) {
  const table = (name, event, fn) => ["postgres_changes", { event, schema: "public", table: name }, fn];
  return client
    .channel(`uwc-${account.user.id}`)
    .on(
      ...table("invites", "INSERT", ({ new: invite }) =>
        import("./invites.js").then((m) => m.receiveInvite(invite)),
      ),
    )
    .on(...table("friendships", "*", refresh))
    .on(...table("clan_members", "*", refresh))
    .subscribe();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !account.user) return;
  touch();
  if (Date.now() - loadedAt > FRESH_MS) refresh();
});

export async function signOut() {
  const client = await getClient();
  await client.auth.signOut({ scope: "local" }).catch(() => {});
  rememberSignIn(false);
  await useSession(null);
}

export async function deleteAccount() {
  const client = await getClient();
  await client.storage
    .from("avatars")
    .remove([photoPath()])
    .catch(() => {});
  await callRpc("delete_account");
  await signOut();
}

/* ===== البيانات ===== */

let loading = null;
let loadedAt = 0;
let isStale = false;

/** يحمّل الأصدقاء والكلانات. طلب جديد أثناء التحميل يعيده مرة واحدة بعد انتهائه. */
export function refresh() {
  if (loading) {
    isStale = true;
    return loading;
  }
  loading = load()
    .catch(() => {
      account.isOffline = true; // تبقى آخر بيانات معروضة
      changed();
    })
    .finally(() => {
      loading = null;
      if (!isStale) return undefined;
      isStale = false;
      return refresh();
    });
  return loading;
}

async function load() {
  const { user } = account;
  if (!user) return;
  const client = await getClient();
  const [profiles, friendships, clans] = await Promise.all([
    client.from("profiles").select("id,pid,name,avatar,last_seen"),
    client.from("friendships").select("a,b,status"),
    client.from("clans").select("id,name,code,owner,clan_members(user_id)"),
  ]);
  const failed = profiles.error ?? friendships.error ?? clans.error;
  if (failed) throw failed;
  if (account.user?.id !== user.id) return;

  const people = Object.fromEntries(profiles.data.map((person) => [person.id, person]));
  const pick = (rows, side) =>
    rows
      .map((row) => people[side(row)])
      .filter(Boolean)
      .sort(onlineFirst);
  const pending = friendships.data.filter((row) => row.status === "pending");
  loadedAt = Date.now();
  account.isOffline = false;
  account.people = people;
  account.me = people[user.id] ?? null;
  account.friends = pick(
    friendships.data.filter((row) => row.status === "accepted"),
    (row) => (row.a === user.id ? row.b : row.a),
  );
  account.incoming = pick(
    pending.filter((row) => row.b === user.id),
    (row) => row.a,
  );
  account.outgoing = pick(
    pending.filter((row) => row.a === user.id),
    (row) => row.b,
  );
  account.clans = clans.data
    .map(({ id, name, code, owner, clan_members: members }) => ({
      id,
      name,
      code,
      owner,
      members: pick(members, (member) => member.user_id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (account.me) setAccountIdentity({ name: account.me.name, avatar: account.me.avatar ?? "" });
  changed();
}

export async function loadBoard() {
  const rows = await callRpc("board");
  account.board = Array.isArray(rows) ? rows : [];
  changed();
}

/* ===== الملف الشخصي ===== */

async function updateProfile(fields) {
  const client = await getClient();
  const { error } = await client.from("profiles").update(fields).eq("id", account.user.id);
  if (error) throw new AccountError("acc.errNet");
  await refresh();
}

export async function rename(text) {
  const name = cleanText(text, NAME_LENGTH);
  if (!name) throw new AccountError("net.needName");
  await updateProfile({ name });
  rememberName(name);
}

const photoPath = () => `${account.user.id}/a.jpg`;

export async function setPhoto(file) {
  const client = await getClient();
  const bucket = client.storage.from("avatars");
  try {
    const { error } = await bucket.upload(photoPath(), await squareJpeg(file), {
      upsert: true,
      contentType: "image/jpeg",
      cacheControl: "60",
    });
    if (error) throw error;
    const { publicUrl } = bucket.getPublicUrl(photoPath()).data;
    await updateProfile({ avatar: `${publicUrl}?v=${Date.now()}` });
  } catch {
    throw new AccountError("acc.errPhoto");
  }
}

/* ===== الأصدقاء والكلانات ===== */

const normalizeId = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** يعيد نتيجة الطلب: sent | accepted | already | self | notfound | limit. */
export async function requestFriend(text) {
  const p = normalizeId(text);
  if (p.length !== ID_LENGTH) throw new AccountError("acc.badId");
  const result = await callRpc("friend_request", { p });
  await refresh();
  return result;
}

const thenRefresh =
  (rpc, toArgs) =>
  async (...args) => {
    const result = await callRpc(rpc, toArgs(...args));
    await refresh();
    return result;
  };

export const acceptFriend = thenRefresh("friend_accept", (u) => ({ u }));
export const removeFriend = thenRefresh("friend_remove", (u) => ({ u }));
export const createClan = thenRefresh("clan_create", (n) => ({ n }));
export const leaveClan = thenRefresh("clan_leave", (c) => ({ c }));
export const kickMember = thenRefresh("clan_kick", (c, u) => ({ c, u }));

/** يعيد معرّف الكلان. */
export async function joinClan(text) {
  const cd = normalizeId(text);
  if (cd.length !== ID_LENGTH) throw new AccountError("acc.badCode");
  const id = await callRpc("clan_join", { cd });
  if (!id) throw new AccountError("acc.noClan");
  await refresh();
  return id;
}

/** رابط كلان فُتح قبل تسجيل الدخول: ننضم إليه بعده. */
export async function joinClanWhenReady(code) {
  if (account.user) return joinClan(code);
  store.set(PENDING_CLAN_KEY, normalizeId(code).slice(0, ID_LENGTH));
  return null;
}

/* ===== المستوى والنتائج ===== */

/* إحصائيات الجهاز تُدمج إن كانت لهذا الحساب أو لضيف، ولا تنتقل من حساب إلى آخر */
async function loadStats(client) {
  const { id } = account.user;
  const { data, error } = await client.from("progress").select("stats").eq("user_id", id).maybeSingle();
  if (error || account.user?.id !== id) return;
  const owner = store.get(STATS_OWNER_KEY, null);
  mergeAccountStats(data?.stats, !owner || owner === id);
  store.set(STATS_OWNER_KEY, id);
  await saveStats();
}

async function saveStats() {
  const { user } = account;
  if (!user || store.get(STATS_OWNER_KEY, null) !== user.id) return;
  const client = await getClient();
  await client.from("progress").upsert({ user_id: user.id, stats: serializeStats(readStats()) });
}

/* نقاط ترتيب الأسبوع يحسبها الخادم من نتيجة الجولة */
on("round", async ({ game, win, solo }) => {
  if (!account.user) return;
  try {
    await saveStats();
    await callRpc("add_result", { g: boardGame(game), win: Boolean(win), solo: Boolean(solo) });
    if (account.board) await loadBoard();
  } catch {
    /* بلا إنترنت: المستوى محفوظ على الجهاز ويُرفع مع الجولة القادمة */
  }
});
