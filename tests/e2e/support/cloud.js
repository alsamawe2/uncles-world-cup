/* خدمات الإنترنت التي يستعملها التطبيق، كلها وهمية وبالذاكرة: الاختبار لا يلمس الخوادم الحقيقية.
   نسخة واحدة لكل اختبار، تشترك بها كل أجهزته. */
import { Realtime } from "./realtime.js";
import { Signalling } from "./signalling.js";

const SUPABASE = "https://elhychzjuquxlcuboxzp.supabase.co";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
  "access-control-expose-headers": "*",
};
const DAY_MS = 86_400_000;

const token = (user) =>
  [
    "header",
    JSON.stringify({ sub: user, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }),
    "signature",
  ]
    .map((part) => Buffer.from(part).toString("base64url"))
    .join(".");

export const sessionOf = (user) => ({
  access_token: token(user),
  refresh_token: "refresh",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: user,
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  },
});

/** خطأ برسالة كما ترميه دوال قاعدة البيانات (raise exception). */
class RpcError extends Error {}

export class Cloud {
  signalling = new Signalling();
  realtime = new Realtime();
  #ids = 0;
  tables = { profiles: [], friendships: [], clans: [], members: [], invites: [], results: [], progress: [] };

  addUser(id, name, pid) {
    this.tables.profiles.push({ id, pid, name, avatar: null, last_seen: new Date().toISOString() });
  }

  befriend(a, b) {
    this.tables.friendships.push({ a, b, status: "accepted" });
  }

  /** يوصل جهازًا بالخدمات، ويمنع أي طلب آخر خارج الجهاز نفسه. */
  async attach(context) {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await context.route("https://0.peerjs.com/**", (route) =>
      route.fulfill({ body: `guest-${++this.#ids}`, headers: CORS }),
    );
    await context.route(`${SUPABASE}/**`, (route) => this.#answer(route));
    await context.routeWebSocket(/^wss:\/\/0\.peerjs\.com\//, (socket) => this.signalling.attach(socket));
    await context.routeWebSocket(/^wss:\/\/[\w-]+\.supabase\.co\//, (socket) => this.realtime.attach(socket));
  }

  async #answer(route) {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(request.url());
    const user = JSON.parse(
      Buffer.from((request.headers().authorization ?? "").split(".")[1] ?? "", "base64url").toString() ||
        "{}",
    ).sub;
    const reply = (json, status = 200) => route.fulfill({ status, json, headers: CORS });
    const [, api, , name, rpc] = url.pathname.split("/");
    try {
      if (api === "auth") return await this.#auth(reply, name, request);
      if (api === "storage") return await reply({ Key: "avatars", Id: "1" });
      if (name === "rpc")
        return await reply((await this.#rpc[rpc](user, request.postDataJSON() ?? {})) ?? null);
      return await reply(this.#table(user, name, request, url.searchParams));
    } catch (error) {
      if (!(error instanceof RpcError)) throw error;
      return reply({ code: "P0001", message: error.message, details: null, hint: null }, 400);
    }
  }

  /* العودة من Google: رمز الدخول هو معرّف المستخدم نفسه */
  #auth(reply, name, request) {
    if (name === "token") return reply(sessionOf(request.postDataJSON().auth_code));
    return reply({}, name === "logout" ? 204 : 200);
  }

  #friendsOf(user) {
    return this.tables.friendships.filter(({ a, b }) => a === user || b === user);
  }

  #clansOf(user) {
    const mine = this.tables.members
      .filter((member) => member.user_id === user)
      .map((member) => member.clan_id);
    return this.tables.clans.filter((clan) => mine.includes(clan.id));
  }

  /* من يراه المستخدم: نفسه وأصدقاؤه وأعضاء كلاناته، كسياسات RLS الحقيقية */
  #visible(user) {
    const clans = this.#clansOf(user).map((clan) => clan.id);
    const people = [
      user,
      ...this.#friendsOf(user).flatMap(({ a, b }) => [a, b]),
      ...this.tables.members
        .filter((member) => clans.includes(member.clan_id))
        .map((member) => member.user_id),
    ];
    return new Set(people);
  }

  #table(user, name, request, query) {
    const { tables } = this;
    if (request.method() === "PATCH") {
      Object.assign(
        tables[name].find((row) => row.id === user),
        request.postDataJSON(),
      );
      return [];
    }
    if (request.method() === "POST") return this.#insert(user, name, request.postDataJSON());
    if (name === "profiles") return tables.profiles.filter((row) => this.#visible(user).has(row.id));
    if (name === "friendships") return this.#friendsOf(user);
    if (name === "clans") {
      return this.#clansOf(user).map((clan) => ({
        ...clan,
        clan_members: tables.members.filter((member) => member.clan_id === clan.id),
      }));
    }
    if (name === "progress")
      return tables.progress.filter((row) => `eq.${row.user_id}` === query.get("user_id"));
    if (name === "invites")
      return tables.invites.filter((row) => row.from_user !== user && this.#canSeeInvite(row, user));
    throw new Error(`Unexpected table ${name}`);
  }

  #canSeeInvite({ to_user: to, clan_id: clan }, user) {
    return to === user || this.#clansOf(user).some(({ id }) => id === clan);
  }

  #insert(user, name, body) {
    if (name === "progress") {
      this.tables.progress = [...this.tables.progress.filter((row) => row.user_id !== user), body];
      return [];
    }
    for (const row of [body].flat()) {
      const invite = {
        id: `invite-${++this.#ids}`,
        from_user: user,
        to_user: null,
        clan_id: null,
        created_at: new Date().toISOString(),
        ...row,
      };
      this.tables.invites.push(invite);
      this.realtime.change("invites", "INSERT", invite, (id) => this.#canSeeInvite(invite, id));
    }
    return [];
  }

  #changed(table, ...users) {
    this.realtime.change(table, "UPDATE", { id: "x" }, (id) => users.includes(id));
  }

  #rpc = {
    touch: (user) => {
      this.tables.profiles.find((row) => row.id === user).last_seen = new Date().toISOString();
    },
    friend_request: (user, { p }) => {
      const other = this.tables.profiles.find((row) => row.pid === p)?.id;
      if (!other) return "notfound";
      if (other === user) return "self";
      const known = this.#friendsOf(user).find(({ a, b }) => a === other || b === other);
      if (known) return "already";
      this.tables.friendships.push({ a: user, b: other, status: "pending" });
      this.#changed("friendships", user, other);
      return "sent";
    },
    friend_accept: (user, { u }) => {
      this.tables.friendships.find(({ a, b }) => a === u && b === user).status = "accepted";
      this.#changed("friendships", user, u);
    },
    friend_remove: (user, { u }) => {
      this.tables.friendships = this.tables.friendships.filter(
        ({ a, b }) => !([a, b].includes(u) && [a, b].includes(user)),
      );
      this.#changed("friendships", user, u);
    },
    clan_create: (user, { n }) => {
      if (this.#clansOf(user).length >= 3) throw new RpcError("limit");
      const clan = {
        id: `clan-${++this.#ids}`,
        name: n,
        code: `CLAN${10 + this.#ids}`.slice(0, 6),
        owner: user,
      };
      this.tables.clans.push(clan);
      this.tables.members.push({ clan_id: clan.id, user_id: user });
      return clan.id;
    },
    clan_join: (user, { cd }) => {
      const clan = this.tables.clans.find((row) => row.code === cd);
      if (!clan) return null;
      this.tables.members.push({ clan_id: clan.id, user_id: user });
      this.#changed("clan_members", user, clan.owner);
      return clan.id;
    },
    clan_leave: (user, { c }) => {
      this.tables.members = this.tables.members.filter((row) => row.clan_id !== c || row.user_id !== user);
    },
    clan_kick: (user, { c, u }) => {
      this.tables.members = this.tables.members.filter((row) => row.clan_id !== c || row.user_id !== u);
      this.#changed("clan_members", user, u);
    },
    add_result: (user, { g, win, solo }) => {
      this.tables.results.push({ user, game: g, win, solo, at: Date.now() });
    },
    board: (user) => {
      const people = this.#visible(user);
      const recent = this.tables.results.filter(
        (row) => people.has(row.user) && Date.now() - row.at < 7 * DAY_MS,
      );
      return [...new Set(recent.map((row) => row.user))].map((id) => {
        const rows = recent.filter((row) => row.user === id);
        const wins = rows.filter((row) => row.win).length;
        return { user_id: id, cur: true, plays: rows.length, wins, xp: rows.length * 10 + wins * 20 };
      });
    },
    delete_account: (user) => {
      this.tables.profiles = this.tables.profiles.filter((row) => row.id !== user);
    },
  };
}
