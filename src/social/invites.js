/* دعوات اللعب: استقبالها بشريط أعلى الشاشة، وإرسالها من غرفة مفتوحة أو ببدء لعبة مع صديق أو كلان.
   هدف الدعوة نص واحد: "u:معرّف" لصديق أو "c:معرّف" لكلان. */
import { emit, on } from "../core/bus.js";
import { $, $$, art, esc, icon, onAction } from "../core/dom.js";
import { vibrate } from "../core/platform.js";
import { currentScreen, go, HOME } from "../core/router.js";
import { ROOM_GAMES } from "../games/registry.js";
import { t } from "../i18n/index.js";
import { avatar } from "../ui/avatar.js";
import { chip, note } from "../ui/controls.js";
import { toast } from "../ui/feedback.js";
import { closeSheet, openSheet } from "../ui/sheet.js";
import { account, isOnline, refresh } from "./account.js";
import { getClient } from "./client.js";

const VALID_MS = 5 * 60_000; // أقدم من هذا: الغرفة غالبًا انتهت
const RECENT_MS = 3 * 60_000;
const BAR_MS = 30_000; // مدته فوق لعبة مفتوحة
const START_MS = 60_000;
const KEPT = 5;
const CODE = /^[A-Z0-9]{4,8}$/;

/* ===== الاستقبال ===== */

const inviteText = ({ from, clan, game }) =>
  t(clan ? "acc.invClan" : "acc.inv", { n: from?.name ?? "?", g: t(`tab.${game}`), c: clan?.name ?? "" });

const bar = document.createElement("div");
bar.className = "invite-bar hide";
bar.setAttribute("role", "alert");
let hideTimer = 0;

function drawBar() {
  const [invite] = account.invites;
  const screen = currentScreen();
  const duration = { [HOME]: VALID_MS, acct: 0 }[screen] ?? BAR_MS; // شاشة الحساب فيها قائمة الدعوات
  const left = invite ? invite.at + duration - Date.now() : 0;
  clearTimeout(hideTimer);
  bar.classList.toggle("hide", left <= 0);
  if (left <= 0) return;
  bar.innerHTML = `${avatar({ name: invite.from?.name, url: invite.from?.avatar })}<span>${esc(inviteText(invite))}</span>
    <button class="btn btn--primary btn--sm" data-do="accept:${invite.id}">${esc(t("acc.joinNow"))}</button>
    <button class="icon-btn icon-btn--sm" data-do="dismiss:${invite.id}" aria-label="${esc(t("ui.close"))}">${icon("close")}</button>`;
  hideTimer = setTimeout(drawBar, left);
}

function dropInvite(id) {
  const invite = account.invites.find((item) => item.id === id);
  account.invites = account.invites.filter((item) => item !== invite);
  drawBar();
  emit("account", account);
  return invite;
}

export function acceptInvite(id) {
  const invite = dropInvite(id);
  if (invite) closeSheet(() => go(invite.game, { join: invite.code }));
}

onAction(bar, { accept: acceptInvite, dismiss: dropInvite });
$("main").before(bar);
on("lang", drawBar);
on("screen", drawBar);

/** صف جديد في جدول الدعوات. */
export async function receiveInvite({
  id,
  from_user: sender,
  clan_id: clanId,
  game,
  code,
  created_at: sentAt,
}) {
  const isKnown = account.invites.some((invite) => invite.id === id);
  if (isKnown || !account.user || sender === account.user.id) return;
  if (!ROOM_GAMES.includes(game) || !CODE.test(code) || Date.now() - Date.parse(sentAt) > VALID_MS) return;
  if (!account.people[sender]) await refresh();
  const invite = {
    id,
    game,
    code,
    from: account.people[sender],
    clan: clanId && account.clans.find((clan) => clan.id === clanId),
    at: Date.now(),
  };
  account.invites = [invite, ...account.invites].slice(0, KEPT);
  drawBar();
  vibrate([60, 40, 60]);
  emit("account", account);
}

/** دعوات وصلت والتطبيق مغلق. */
export async function showRecentInvites() {
  const client = await getClient();
  const { data } = await client
    .from("invites")
    .select("id,from_user,clan_id,game,code,created_at")
    .gt("created_at", new Date(Date.now() - RECENT_MS).toISOString())
    .neq("from_user", account.user.id)
    .order("created_at", { ascending: true })
    .limit(KEPT);
  for (const invite of data ?? []) await receiveInvite(invite);
}

/* ===== الإرسال ===== */

async function send(game, code, targets) {
  const client = await getClient();
  const rows = targets.map((target) => {
    const [kind, id] = target.split(":");
    return { [kind === "c" ? "clan_id" : "to_user"]: id, game, code };
  });
  const { error } = await client.from("invites").insert(rows);
  if (error) return toast(t(error.message.includes("limit") ? "acc.errLimit" : "acc.errNet"));
  toast(t("acc.sent"), { icon: "check" });
}

/** اختيار من يُدعى إلى غرفة مفتوحة. */
export function openInvite(game, code) {
  const people = [
    ...account.clans.map(({ id, name }) => ({ target: `c:${id}`, label: name, icon: "users" })),
    ...account.friends.map((friend) => ({
      target: `u:${friend.id}`,
      label: friend.name,
      online: isOnline(friend),
    })),
  ];
  const el = openSheet(
    t("acc.inviteTo", { g: t(`tab.${game}`) }),
    people.length
      ? `<div class="chips">${people
          .map(
            ({ target, label, icon: name, online }) =>
              `<button class="chip" data-do="pick" data-target="${target}" aria-pressed="false">${name ? icon(name) : ""}${online ? '<i class="online"></i>' : ""}${esc(label)}</button>`,
          )
          .join("")}</div>
         <button class="btn btn--primary btn--block" data-do="send" disabled>${esc(t("acc.send"))}</button>`
      : note(t("acc.noOne")),
  );
  onAction(el, {
    pick(_, button) {
      button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") !== "true");
      $("[data-do=send]", el).disabled = !$("[aria-pressed=true]", el);
    },
    send(_, button) {
      button.disabled = true;
      const targets = $$("[aria-pressed=true]", el).map((picked) => picked.dataset.target);
      closeSheet(() => send(game, code, targets));
    },
  });
}

let starting = null; // {game, target, at}: لعبة تُفتح غرفتها الآن، والدعوة تُرسل عند جاهزيتها

on("room:open", ({ game, code }) => {
  if (starting?.game === game && Date.now() - starting.at < START_MS) send(game, code, [starting.target]);
  starting = null;
});

/** «العب معه»: نختار اللعبة، فتُفتح غرفتها وتُرسل الدعوة. actions: أزرار إضافية أسفل النافذة. */
export function playWith(target, name, actions = []) {
  const el = openSheet(
    t("acc.playWith", { n: name }),
    `<div class="game-picker">${ROOM_GAMES.map(
      (game) => `<button data-do="game:${game}">${art(game)}<span>${esc(t(`tab.${game}`))}</span></button>`,
    ).join("")}</div>
     ${actions.length ? `<div class="chips chips--center">${actions.map(({ id, label }) => chip(id, label)).join("")}</div>` : ""}`,
  );
  onAction(el, {
    game(game) {
      starting = { game, target, at: Date.now() };
      closeSheet(() => go(game, { host: true }));
    },
    ...Object.fromEntries(actions.map(({ id, run }) => [id, () => closeSheet(run)])),
  });
}
