/* من الصورة: صور شخصيات عالمية محفوظة محليًا + صور المستخدم */
import { A } from "../core/app.js";

const { $, esc } = A;
const F = A.figures;
let up = A.store.get("picsV1", []),
  mode = "world",
  cat = "*",
  fq = null,
  uq = null,
  cur = null;
const newSeq = () => {
  const idx = F.map((f, i) => i).filter((i) => cat === "*" || F[i].c === cat);
  const s = A.Seq(null, idx.length);
  return { next: () => (idx.length ? idx[s.next()] : -1) };
};
const mkU = () => (uq = A.Seq(null, up.length));
const saveU = () => A.store.set("picsV1", up);
const listUp = () => {
  A.paged(
    $("plst"),
    up.map((p, i) => ({ p, i })),
    ({ p, i }) =>
      `<li><img alt="" loading="lazy" decoding="async" width="44" height="44" src="${p.d}"><span>${esc(p.n)}</span><button data-r="${i}" aria-label="${esc(A.t("pic.del"))}">×</button></li>`,
    20,
  );
  if (!up.length) $("plst").innerHTML = `<li class="empty">${esc(A.t("pic.none"))}</li>`;
};
function reset(msg) {
  A.Score.off();
  A.show("pa", false);
  A.show("pshow", false);
  cur = null;
  $("pimg").textContent = msg || A.t("pic.press");
}
/* تحميل مسبق للصورة التالية كي تظهر فورًا */
function preload() {
  const peek = fq.peek && fq.peek();
  if (peek == null || peek < 0) return;
  const im = new Image();
  im.decoding = "async";
  im.src = A.figSrc(F[peek]);
}
function cats() {
  $("pcats").innerHTML = ["*", ...A.FIG_CATS]
    .map(
      (k) =>
        `<button class="chip" data-c="${k}" aria-pressed="${k === cat}">${esc(A.t("pic.cat." + k))}</button>`,
    )
    .join("");
}
function compress(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const k = Math.min(1, 400 / Math.max(im.width, im.height)),
          c = document.createElement("canvas");
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        const w = c.toDataURL("image/webp", 0.72);
        res(w.startsWith("data:image/webp") ? w : c.toDataURL("image/jpeg", 0.7));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function build() {
  cats();
  A.paged(
    $("psug"),
    F.map(A.figName),
    (x) => `<button class="chip" data-n="${esc(x)}">${esc(x)}</button>`,
    20,
  );
  listUp();
  if (cur && mode === "world") $("pa").textContent = A.figName(cur);
  else if (!cur) $("pimg").textContent = A.t("pic.press");
}
A.initPic = function () {
  fq = newSeq();
  mkU();
  build();
  $("pcats").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    cat = b.dataset.c;
    A.pressOnly($("pcats"), b);
    fq = newSeq();
    reset();
  };
  $("psug").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (b) $("pname").value = b.dataset.n;
  };
  $("pmodes").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    mode = b.dataset.m;
    A.pressOnly($("pmodes"), b);
    A.show("pmine", mode === "mine");
    A.show("pcats", mode === "world");
    reset();
  };
  $("pnext").onclick = () => {
    reset();
    if (mode === "world") {
      const i = fq.next();
      if (i < 0) {
        reset(A.t("pic.empty"));
        return;
      }
      cur = F[i];
      $("pimg").innerHTML = A.img(A.figSrc(cur), "");
      $("pimg").querySelector("img").onerror = function () {
        this.replaceWith(document.createTextNode(A.t("pic.fail")));
      };
      preload();
      $("pa").textContent = A.figName(cur);
      A.show("pshow", true);
      return;
    }
    if (!up.length) {
      $("pimg").textContent = A.t("pic.addfirst");
      return;
    }
    const k = uq.next();
    $("pimg").innerHTML = `<img alt="" src="${up[k].d}">`;
    $("pa").textContent = up[k].n;
    A.show("pshow", true);
  };
  $("pshow").onclick = () => {
    A.show("pa", true);
    A.show("pshow", false);
    A.Score.on("pic.award", 1);
  };
  $("pfile").onchange = async function () {
    const fs = [...(this.files || [])];
    if (!fs.length) return;
    const nm = $("pname").value.trim();
    let ok = 0,
      bad = 0;
    $("pwarn").textContent = A.t("pic.proc");
    for (const f of fs) {
      try {
        const d = await compress(f);
        const n =
          fs.length === 1 && nm
            ? nm
            : f.name
                .replace(/\.[^.]+$/, "")
                .replace(/[_\-]+/g, " ")
                .trim() || "?";
        up.push({ n, d });
        if (saveU()) ok++;
        else {
          up.pop();
          bad++;
        }
      } catch (e) {
        bad++;
      }
    }
    this.value = "";
    $("pname").value = "";
    mkU();
    listUp();
    $("pwarn").textContent = A.t("pic.added", { n: ok }) + (bad ? A.t("pic.addedBad", { b: bad }) : "");
  };
  $("plst").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    up.splice(+b.dataset.r, 1);
    saveU();
    mkU();
    listUp();
  };
  document.addEventListener("langchange", build);
};
