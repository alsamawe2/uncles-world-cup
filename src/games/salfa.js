/* برّه السالفة */
import { A } from "../core/app.js";

const { $, esc, shuf } = A;
let T = [];
const st = { n: 8, o: 1, deck: [], i: 0, confirm: 0, topic: "", cat: "" };

function cfg() {
  $("fset").innerHTML = [
    ["n", "salfa.players", ""],
    ["o", "salfa.outs", "m"],
  ]
    .map(
      ([k, t, cls]) =>
        `<div class="mrow ${cls}"><span>${esc(A.t(t))}</span><span class="step"><button data-k="${k}" data-d="-1" aria-label="-">−</button><b>${st[k]}</b><button data-k="${k}" data-d="1" aria-label="+">+</button></span></div>`,
    )
    .join("");
}
function cats() {
  const cur = $("fcat").value;
  T = A.content().topics;
  $("fcat").innerHTML =
    `<option value="*">${esc(A.t("salfa.random"))}</option>` +
    T.map((x, i) => `<option value="${i}">${esc(x.n)}</option>`).join("");
  if (cur) $("fcat").value = cur;
}
const nextBtn = () => A.t(st.i + 1 < st.deck.length ? "pass.next" : "pass.finish");
function card(rev) {
  const box = $("fplay"),
    p = st.deck[st.i];
  if (st.i >= st.deck.length) {
    box.innerHTML = `<div class="pass"><div class="bigicon">${A.ico("check")}</div><h2>${esc(A.t("salfa.done"))}</h2><p>${esc(A.t("salfa.start"))}</p></div><div class="row"><button class="main alt" id="fall">${esc(A.t("salfa.revealAll"))}</button><button class="main" id="fagain">${esc(A.t("salfa.again"))}</button></div><div id="fallbox"></div>`;
    return;
  }
  if (!rev) {
    box.innerHTML = `<div class="pass"><p>${esc(A.t("pass.to"))}</p><h2>${esc(p.n)}</h2><p>${esc(A.t("pass.of", { i: st.i + 1, n: st.deck.length }))}</p></div><button class="main" id="fgo">${esc(A.t("pass.show"))}</button>`;
    return;
  }
  const body = p.o
    ? `<div class="role m flip"><div class="bigicon">${A.ico("salfa")}</div><h2>${esc(A.t("salfa.you"))}</h2><p>${$("fhint").checked ? esc(A.t("salfa.catIs", { c: st.cat })) : esc(A.t("salfa.guess"))}</p></div>`
    : `<div class="role c flip"><div class="bigicon">${A.ico("key")}</div><p>${esc(A.t("salfa.topic"))}</p><h2>${esc(st.topic)}</h2></div>`;
  box.innerHTML = body + `<button class="main" id="fhid">${esc(nextBtn())}</button>`;
}
A.initSalfa = function () {
  cats();
  cfg();
  $("fset").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = +b.dataset.d;
    if (b.dataset.k === "n") st.n = Math.max(3, Math.min(40, st.n + d));
    else st.o += d;
    st.o = Math.max(1, Math.min(st.n - 1, st.o));
    cfg();
  };
  $("fdeal").onclick = () => {
    const names = $("fnames")
      .value.split("\n")
      .map((t) => t.trim())
      .filter(Boolean);
    let c = $("fcat").value;
    c = c === "*" || !T[+c] ? A.rnd(T.length) : +c;
    const ii = A.rnd(T[c].items.length);
    st.ci = c;
    st.ii = ii;
    st.len = T[c].items.length;
    st.cat = T[c].n;
    st.topic = T[c].items[ii];
    const out = new Set(shuf([...Array(st.n).keys()]).slice(0, st.o));
    st.deck = [...Array(st.n).keys()].map((k) => ({
      n: names[k] || A.t("player", { n: k + 1 }),
      o: out.has(k),
    }));
    st.i = 0;
    st.confirm = 0;
    A.show("fcfg", false);
    A.show("fplay", true);
    card(false);
  };
  $("fplay").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "fgo") card(true);
    else if (b.id === "fhid") {
      st.i++;
      card(false);
      if (navigator.vibrate) navigator.vibrate(30);
    } else if (b.id === "fagain") {
      st.deck = [];
      st.i = 0;
      A.show("fplay", false);
      A.show("fcfg", true);
    } else if (b.id === "fall") {
      if (st.confirm === 0) {
        st.confirm = 1;
        b.textContent = A.t("common.confirm");
      } else if (st.confirm === 1) {
        st.confirm = 2;
        b.textContent = A.t("common.hide");
        $("fallbox").innerHTML =
          `<div class="pass"><p>${esc(A.t("salfa.topicC", { c: st.cat }))}</p><h2>${esc(st.topic)}</h2></div><ol class="mall">${st.deck
            .filter((p) => p.o)
            .map(
              (p) => `<li class="mrow m"><span>${esc(A.t("salfa.outLabel"))}</span><b>${esc(p.n)}</b></li>`,
            )
            .join("")}</ol>`;
      } else {
        st.confirm = 0;
        b.textContent = A.t("salfa.revealAll");
        $("fallbox").innerHTML = "";
      }
    }
  };
  A.backHooks.salfa = () => {
    if (!st.deck.length) return false;
    st.deck = [];
    st.i = 0;
    A.show("fplay", false);
    A.show("fcfg", true);
    return true;
  };
  document.addEventListener("langchange", () => {
    cats();
    cfg();
    if (st.deck.length) {
      /* إعادة ترجمة الموضوع عند تغيير اللغة إن كانت القائمتان متطابقتين (نفس الترتيب والعدد) */
      const L = T[st.ci];
      if (L) {
        st.cat = L.n;
        if (L.items.length === st.len) st.topic = L.items[st.ii];
      }
      card(false);
    }
  });
};
