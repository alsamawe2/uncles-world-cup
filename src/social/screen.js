/* شاشة الحساب: الملف الشخصي، ثم الأصدقاء والكلانات وترتيب الأسبوع في تبويبات */
import { on } from "../core/bus.js";
import { $, art, delegate, esc, icon, onAction, rerender } from "../core/dom.js";
import { siteUrl } from "../core/platform.js";
import { setParams } from "../core/router.js";
import { t } from "../i18n/index.js";
import { avatar } from "../ui/avatar.js";
import { chip, note, segmented } from "../ui/controls.js";
import { toast } from "../ui/feedback.js";
import { canShare, copyText, share } from "../ui/share.js";
import { confirmSheet } from "../ui/sheet.js";
import {
  acceptFriend,
  account,
  createClan,
  deleteAccount,
  isOnline,
  joinClan,
  joinClanWhenReady,
  kickMember,
  leaveClan,
  loadBoard,
  refresh,
  removeFriend,
  rename,
  requestFriend,
  setPhoto,
  signOut,
  startAccount,
} from "./account.js";
import { AccountError } from "./client.js";
import { acceptInvite, playWith } from "./invites.js";
import { signIn, signInProblem } from "./session.js";

const GOOGLE_LOGO = `<svg class="i google" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#ea4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z"/></svg>`;

let root = null;
let tab = "friends";
let boardGroup = ""; // "" = الأصدقاء، أو معرّف كلان
let problem = ""; // سبب فشل الدخول

/* ===== الرسم ===== */

const signedOutMarkup = () => `<section class="lobby">
    <header class="lobby__hero">${art("cup", "art--xl")}<p>${esc(t("acc.why"))}</p></header>
    <div class="panel">${note(problem && t(problem), { error: true })}
      <button class="btn btn--block btn--lg" data-do="sign-in">${GOOGLE_LOGO}${esc(t("acc.google"))}</button>
      ${note(t("acc.offline"))}</div></section>`;

const offlineMarkup = () => `<section class="panel panel--center"><p>${esc(t("acc.errNet"))}</p>
    <button class="btn" data-do="retry">${esc(t("ui.retry"))}</button></section>`;

const profileMarkup = ({ name, pid, avatar: url }) => `<section class="panel profile">
    <label class="profile__photo">${avatar({ name, url }, "avatar--lg")}<span>${icon("image")}</span>
      <input class="sr-only" type="file" name="photo" accept="image/*" aria-label="${esc(t("acc.photo"))}"></label>
    <div class="profile__fields">
      <form class="inline-form" data-form="rename"><input class="input" name="name" maxlength="24" autocomplete="nickname" aria-label="${esc(t("net.name"))}" value="${esc(name)}">
        <button class="btn">${esc(t("acc.save"))}</button></form>
      <button class="profile__id" data-copy="${esc(pid)}"><span>${esc(t("acc.myId"))}</span><b dir="ltr">${esc(pid)}</b>${icon("copy")}</button>
    </div></section>`;

const invitesMarkup = () =>
  account.invites.length
    ? `<section class="panel"><h2 class="panel__title">${esc(t("acc.invites"))}</h2><ul class="roster">${account.invites
        .map(
          ({
            id,
            from,
            clan,
            game,
          }) => `<li>${avatar({ name: from?.name, url: from?.avatar })}<b dir="auto">${esc(from?.name ?? "?")}</b>
          <small>${esc([t(`tab.${game}`), clan?.name].filter(Boolean).join(" · "))}</small><button class="btn btn--primary btn--sm" data-do="accept:${id}">${esc(t("acc.joinNow"))}</button></li>`,
        )
        .join("")}</ul></section>`
    : "";

const person = (who, buttons = "", tag = "") => `<li>${avatar({ name: who.name, url: who.avatar })}
    <b dir="auto">${esc(who.name)}</b>${isOnline(who) ? `<i class="online" role="img" aria-label="${esc(t("acc.online"))}"></i>` : ""}${tag ? `<small>${esc(tag)}</small>` : ""}${buttons}</li>`;

const button = (action, label, className = "") =>
  `<button class="btn btn--sm ${className}" data-do="${esc(action)}">${esc(t(label))}</button>`;

const people = (title, list, row) =>
  list.length
    ? `<h3 class="panel__subtitle">${esc(t(title))}</h3><ul class="roster">${list.map(row).join("")}</ul>`
    : "";

const codeForm = (form, placeholder, label) => `<form class="inline-form" data-form="${form}">
    <input class="input input--code" name="code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" dir="ltr" placeholder="${esc(t(placeholder))}" aria-label="${esc(t(placeholder))}">
    <button class="btn">${esc(t(label))}</button></form>`;

const friendsTab = () => `<section class="panel">
    ${people("acc.reqIn", account.incoming, (who) => person(who, button(`accept-friend:${who.id}`, "acc.accept", "btn--primary") + button(`remove-friend:${who.id}`, "acc.reject", "btn--quiet")))}
    ${
      account.friends.length
        ? `<ul class="roster">${account.friends.map((who) => person(who, button(`play:u:${who.id}`, "acc.play"))).join("")}</ul>`
        : note(t("acc.noFriends"))
    }
    ${codeForm("friend", "acc.idph", "acc.add")}
    ${people("acc.reqOut", account.outgoing, (who) => person(who, button(`remove-friend:${who.id}`, "common.cancel", "btn--quiet")))}</section>`;

function clanMarkup({ id, name, code, owner, members }) {
  const isOwner = owner === account.user.id;
  const member = (who) =>
    person(
      who,
      isOwner && who.id !== owner ? button(`kick:${id}:${who.id}`, "room.kick", "btn--quiet") : "",
      who.id === owner ? t("acc.owner") : "",
    );
  return `<details class="panel more-options" data-keep="${id}"><summary><b dir="auto">${esc(name)}</b>
      <small>${esc(t("acc.members", { n: members.length, o: members.filter(isOnline).length }))}</small></summary>
      <button class="btn btn--primary btn--block" data-do="play:c:${id}">${esc(t("acc.startClan"))}</button>
      <button class="profile__id" data-do="share-clan:${id}"><span>${esc(t("acc.clanCode"))}</span><b dir="ltr">${esc(code)}</b>${icon(canShare() ? "share" : "copy")}</button>
      <ul class="roster">${members.map(member).join("")}</ul>
      <button class="link-btn link-btn--center" data-do="leave-clan:${id}">${esc(t("acc.leave"))}</button></details>`;
}

const clansTab = () => `${account.clans.map(clanMarkup).join("")}
  <section class="panel">${account.clans.length ? "" : note(t("acc.noClans"))}
    <form class="inline-form" data-form="clan"><input class="input" name="name" maxlength="30" autocomplete="off" placeholder="${esc(t("acc.clanName"))}" aria-label="${esc(t("acc.clanName"))}">
      <button class="btn">${esc(t("acc.create"))}</button></form>
    ${codeForm("join-clan", "acc.clanCode", "net.join")}</section>`;

function weekTab() {
  const clan = account.clans.find(({ id }) => id === boardGroup);
  const group = clan ? clan.members : [account.me, ...account.friends];
  const ranked = (isCurrent) =>
    group
      .flatMap((who) => {
        const result = account.board?.find((row) => row.user_id === who.id && row.cur === isCurrent);
        return result ? [{ who, ...result }] : [];
      })
      .sort((a, b) => b.xp - a.xp || b.wins - a.wins);
  const rows = ranked(true);
  const [champion] = ranked(false);
  return `<section class="panel">
      ${
        account.clans.length
          ? `<div class="chips chips--scroll">${chip("board:", t("acc.friends"), !clan)}${account.clans.map(({ id, name }) => chip(`board:${id}`, name, id === clan?.id)).join("")}</div>`
          : ""
      }
      ${champion ? `<p class="note">${icon("crown")}${esc(t("acc.lastWeek", { n: champion.who.name, x: champion.xp }))}</p>` : ""}
      ${
        rows.length
          ? `<ol class="players__list ranking">${rows
              .map(
                (
                  { who, xp, wins, plays },
                  rank,
                ) => `<li${who.id === account.user.id ? ' class="is-me"' : ""}><span class="players__rank">${rank + 1}</span>
              ${avatar({ name: who.name, url: who.avatar })}<span class="players__name"><bdi>${esc(who.name)}</bdi><small>${esc(t("acc.wl", { w: wins, p: plays }))}</small></span><b dir="ltr">${xp} XP</b></li>`,
              )
              .join("")}</ol>`
          : note(t(account.board ? "acc.weekNone" : "ui.loading"))
      }
      ${note(t("acc.weekHint"))}</section>`;
}

const TABS = { friends: friendsTab, clans: clansTab, week: weekTab };

const signedInMarkup = () => `${profileMarkup(account.me)}${invitesMarkup()}
    ${segmented(
      "tab",
      Object.keys(TABS).map((id) => ({ id, label: t(`acc.${id}`) })),
      tab,
    )}
    ${TABS[tab]()}
    <div class="btn-row"><button class="link-btn" data-do="sign-out">${esc(t("acc.out"))}</button>
      <button class="link-btn link-btn--danger" data-do="delete">${esc(t("acc.del"))}</button></div>`;

function draw() {
  if (!root) return;
  if (account.user && !account.me)
    root.innerHTML = account.isOffline ? offlineMarkup() : '<i class="spinner"></i>';
  else rerender(root, account.me ? signedInMarkup() : signedOutMarkup());
}

/* ===== الأفعال ===== */

/** ينفّذ طلبًا للخادم ويعرض نتيجته أو سبب فشله. يعيد true إن نجح. */
async function attempt(task, done) {
  try {
    const result = await task;
    const text = typeof done === "function" ? done(result) : done;
    if (text) toast(text, { icon: "check" });
    return true;
  } catch (error) {
    if (!(error instanceof AccountError)) throw error;
    toast(t(error.message));
    return false;
  }
}

const confirmThen = async (title, text, run) => {
  if (await confirmSheet({ title: t(title), text: t(text), ok: t(title), danger: true }))
    await attempt(run());
};

function openTab(id) {
  tab = id;
  draw();
  if (id === "week") attempt(loadBoard());
}

const actions = {
  tab: openTab,
  async "sign-in"(_, el) {
    el.disabled = true;
    problem = "";
    await signIn().catch(({ message }) => showProblem(message));
    el.disabled = false;
  },
  retry: refresh,
  "sign-out": () => signOut(),
  delete: () => confirmThen("acc.del", "acc.delQ", deleteAccount),
  accept: acceptInvite,
  "accept-friend": (id) => attempt(acceptFriend(id), t("acc.fr.accepted")),
  "remove-friend": (id) => attempt(removeFriend(id)),
  play(target) {
    const [kind, id] = target.split(":");
    if (kind === "c") return playWith(target, account.clans.find((clan) => clan.id === id).name);
    const remove = { id: "unfriend", label: t("acc.unfriend"), run: () => attempt(removeFriend(id)) };
    playWith(target, account.people[id].name, [remove]);
  },
  board(id) {
    boardGroup = id;
    draw();
  },
  "share-clan"(id) {
    const { code } = account.clans.find((clan) => clan.id === id);
    const url = `${siteUrl()}?clan=${code}#acct`;
    if (canShare()) share({ title: t("acc.clanShare"), url });
    else copyText(url);
  },
  "leave-clan": (id) => confirmThen("acc.leave", "acc.leaveQ", () => leaveClan(id)),
  kick(target) {
    const [clan, member] = target.split(":");
    attempt(kickMember(clan, member));
  },
};

const forms = {
  rename: ({ name }) => attempt(rename(name.value), t("acc.saved")),
  friend: ({ code }) => attempt(requestFriend(code.value), (result) => t(`acc.fr.${result}`)),
  clan: ({ name }) => name.value.trim() && attempt(createClan(name.value)),
  "join-clan": ({ code }) => attempt(joinClan(code.value)),
};

/** فشل الدخول: يُعرض في الشاشة لأن المستخدم عائد من صفحة Google. */
function showProblem(key) {
  problem = key;
  draw();
}

function mount(element) {
  root = element;
  onAction(root, actions);
  delegate(root, "submit", "[data-form]", async (form, event) => {
    event.preventDefault();
    const { form: name } = form.dataset;
    const submit = $("button", form);
    submit.disabled = true;
    const succeeded = await forms[name](form.elements);
    submit.disabled = false;
    const field = $(`[data-form="${name}"] input`, root); // النموذج قد يكون أُعيد رسمه
    if (succeeded && field && name !== "rename") field.value = "";
  });
  delegate(root, "change", "[name=photo]", (input) => {
    if (!input.files.length) return;
    toast(t("acc.uploading"));
    attempt(setPhoto(input.files[0]));
  });
  on("account", draw);
}

export default {
  async render(element) {
    if (!root) mount(element);
    draw();
    await startAccount().catch(() => {}); // بلا إنترنت: تبقى شاشة الدخول
  },
  /** clan: رمز من رابط دعوة. signInError: ما أعادته صفحة Google. problem: مفتاح رسالة جاهز. */
  enter({ clan, signInError, problem: key }) {
    if (signInError || key) showProblem(key ?? signInProblem(signInError));
    setParams({ clan: "", code: "", error: "", error_code: "", error_description: "" });
    if (clan) {
      tab = "clans";
      attempt(joinClanWhenReady(clan));
    } else if (account.user) refresh();
  },
};
