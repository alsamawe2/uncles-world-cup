/* قاعدة البيانات: ملفات supabase/migrations تُطبَّق على Postgres حقيقي داخل الاختبار (PGlite)،
   ثم نتأكد أن كل لاعب لا يرى ولا يغيّر إلا ما يخصّه. هذا هو خط الحماية الفعلي، لا كود الصفحة. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { ROOM_GAMES } from "../../src/games/registry.js";
import { boardGame, RANKED_GAMES } from "../../src/ui/progress-rules.js";

const FOLDER = "supabase/migrations";

/* ما توفّره Supabase قبل أول تعديل: الأدوار وصلاحياتها الواسعة، المستخدمون، التخزين، والبث المباشر */
const PLATFORM = `
  create role anon; create role authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage; grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create publication supabase_realtime;`;

const ALI = "00000000-0000-4000-8000-000000000001";
const MHD = "00000000-0000-4000-8000-000000000002";
const HSN = "00000000-0000-4000-8000-000000000003";
const DENIED = /permission denied/;
const BLOCKED = /row-level security/;

let db;

/** ينفّذ استعلامًا كما يصل من هاتف هذا اللاعب، ويعيد الصفوف. بلا لاعب: زائر لم يسجّل دخوله. */
const as = (user, sql, params = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query(sql, params)).rows;
  });
const call = async (user, name, ...args) => {
  const [row] = await as(user, `select public.${name}(${args.map((_, i) => `$${i + 1}`)}) as value`, args);
  return row.value;
};
const signUp = (id, meta) =>
  db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
    id,
    `${id}@example.com`,
    meta,
  ]);
const playerId = async (id) =>
  (await db.query("select pid from public.profiles where id = $1", [id])).rows[0].pid;
const invite = (from, target, game = "dom") =>
  as(from, "insert into public.invites (to_user, clan_id, game, code) values ($1, $2, $3, 'ABC234')", [
    target.user ?? null,
    target.clan ?? null,
    game,
  ]);
const clearInvites = () => db.query("truncate public.invites");

before(async () => {
  db = await PGlite.create();
  await db.exec(PLATFORM);
  for (const file of readdirSync(FOLDER).sort()) await db.exec(readFileSync(`${FOLDER}/${file}`, "utf8"));
  await signUp(ALI, { full_name: "علي", avatar_url: "https://lh3.googleusercontent.com/a/ali" });
  await signUp(MHD, { full_name: "<b>محمد</b>", avatar_url: "https://evil.example/pixel.png" });
  await signUp(HSN, {});
});
after(() => db.close());

test("الحساب الجديد: اسم نظيف، ومعرّف، ولا صورة إلا من Google", async () => {
  const { rows } = await db.query("select id, pid, name, avatar from public.profiles order by id");
  assert.deepEqual(
    rows.map(({ name, avatar }) => [name, avatar]),
    [
      ["علي", "https://lh3.googleusercontent.com/a/ali"],
      ["bمحمد/b", null],
      [HSN.slice(0, 24), null],
    ],
  );
  for (const { pid } of rows) assert.match(pid, /^[A-Z2-9]{6}$/);
  const foreign = "update public.profiles set avatar = 'https://evil.example/x' where id = $1";
  await assert.rejects(as(ALI, foreign, [ALI]), /profiles_avatar_check/);
});

test("الزائر لا يقرأ جدولًا ولا يستدعي دالة", async () => {
  const { rows: tables } = await db.query("select tablename from pg_tables where schemaname = 'public'");
  assert.equal(tables.length, 7);
  for (const { tablename } of tables) {
    await assert.rejects(as(null, `select * from public.${tablename}`), DENIED);
  }
  const { rows: functions } = await db.query(
    "select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')",
  );
  assert.deepEqual(functions, []);
});

test("الغريب لا يُرى، ويُرى بعد طلب الصداقة، ولا يُدعى إلا بعد القبول", async () => {
  assert.equal((await as(ALI, "select name from public.profiles")).length, 1);
  assert.equal(await call(ALI, "friend_request", "ZZZZZZ"), "notfound");
  assert.equal(await call(ALI, "friend_request", await playerId(ALI)), "self");
  assert.equal(await call(ALI, "friend_request", (await playerId(MHD)).toLowerCase()), "sent");
  assert.equal((await as(ALI, "select name from public.profiles")).length, 2);
  await assert.rejects(invite(ALI, { user: MHD }), BLOCKED);

  await call(ALI, "friend_accept", MHD); // لا يقبل المرء طلبه بنفسه
  await assert.rejects(invite(ALI, { user: MHD }), BLOCKED);
  await call(MHD, "friend_accept", ALI);
  await invite(ALI, { user: MHD });
  assert.equal((await as(MHD, "select id from public.invites")).length, 1);
  assert.equal((await as(HSN, "select id from public.invites")).length, 0);
  assert.equal((await as(HSN, "select * from public.friendships")).length, 0);
});

test("لا أحد يكتب في صفوف غيره", async () => {
  await as(ALI, "update public.profiles set name = 'أبو حسن' where id = $1", [HSN]);
  const { rows } = await db.query("select name from public.profiles where id = $1", [HSN]);
  assert.notEqual(rows[0].name, "أبو حسن");

  const attempts = [
    ["insert into public.friendships (a, b, status) values ($1, $2, 'accepted')", [ALI, HSN]],
    ["update public.profiles set last_seen = now() where id = $1", [ALI]],
    ["insert into public.weekly (user_id, week, xp) values ($1, now(), 9999)", [ALI]],
    ["update public.clans set owner = $1", [ALI]],
    ["update public.invites set from_user = $1", [HSN]],
  ];
  for (const [sql, params] of attempts) await assert.rejects(as(ALI, sql, params), DENIED);

  const progress = "insert into public.progress (user_id, stats) values ($1, '{}')";
  await assert.rejects(as(ALI, progress, [HSN]), BLOCKED);
  const upload = "insert into storage.objects (bucket_id, name) values ('avatars', $1)";
  await assert.rejects(as(ALI, upload, [`${HSN}/me.webp`]), BLOCKED);
  await as(ALI, upload, [`${ALI}/me.webp`]);
});

test("الكلان: الدخول بالرمز، والمالك وحده يُخرج الأعضاء", async () => {
  const clan = await call(ALI, "clan_create", "  عمام الحي ");
  const [{ code, name }] = await as(ALI, "select code, name from public.clans");
  assert.equal(name, "عمام الحي");
  assert.equal((await as(HSN, "select * from public.clans")).length, 0);
  assert.equal(await call(HSN, "clan_join", "ZZZZZZ"), null);
  assert.equal(await call(HSN, "clan_join", code.toLowerCase()), clan);
  assert.equal((await as(HSN, "select * from public.clan_members")).length, 2);
  await invite(HSN, { clan });
  await assert.rejects(call(HSN, "clan_kick", clan, ALI), /perm/);
  await call(ALI, "clan_kick", clan, HSN);
  assert.equal((await as(HSN, "select * from public.clans")).length, 0);
  await assert.rejects(invite(HSN, { clan }), BLOCKED);
});

test("عشرون دعوة بالدقيقة لا أكثر", async () => {
  await clearInvites();
  for (let sent = 0; sent < 20; sent++) await invite(ALI, { user: MHD });
  await assert.rejects(invite(ALI, { user: MHD }), /limit/);
});

test("النقاط يحسبها الخادم، ونتيجة واحدة كل 20 ثانية", async () => {
  assert.equal(await call(ALI, "add_result", "dom", true, false), true);
  assert.equal(await call(ALI, "add_result", "dom", true, false), false);
  await assert.rejects(call(ALI, "add_result", "chess", true, false), /args/);
  const board = "select user_id, cur, xp, plays, wins from public.board()";
  const result = { user_id: ALI, cur: true, xp: 60, plays: 1, wins: 1 };
  assert.deepEqual(await as(MHD, board), [result], "الصديق يراها");
  assert.deepEqual(await as(HSN, board), [], "والغريب لا");
});

test("كل لعبة في التطبيق مسموحة في القاعدة", async () => {
  await clearInvites();
  for (const game of ROOM_GAMES) await invite(ALI, { user: MHD }, game);
  for (const game of RANKED_GAMES) {
    await db.query("update public.weekly set updated_at = now() - interval '1 minute'");
    assert.equal(await call(ALI, "add_result", boardGame(game), false, true), true, game);
  }
});

test("حذف الحساب يزيل كل ما له، والكلان ينتقل لأقدم عضو", async () => {
  const [{ code }] = await as(ALI, "select code from public.clans");
  await call(MHD, "clan_join", code);
  await call(ALI, "delete_account");
  const owned = {
    "auth.users": "id",
    "public.profiles": "id",
    "public.friendships": "a",
    "public.weekly": "user_id",
  };
  for (const [table, column] of Object.entries(owned)) {
    const { rows } = await db.query(`select 1 from ${table} where ${column} = $1`, [ALI]);
    assert.equal(rows.length, 0, table);
  }
  assert.deepEqual((await db.query("select owner from public.clans")).rows, [{ owner: MHD }]);
});
