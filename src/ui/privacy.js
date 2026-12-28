/* الخصوصية وحقوق المحتوى (تعمل بلا إنترنت) */
import { figureName, loadFigures } from "../content/index.js";
import { esc, pagedList } from "../core/dom.js";
import { t } from "../i18n/index.js";

const SECTIONS = ["data", "device", "rooms", "account", "media"];

export default {
  async render(root) {
    root.innerHTML = `<article class="panel prose">
      ${SECTIONS.map((id) => `<h2>${esc(t(`priv.${id}.h`))}</h2><p>${esc(t(`priv.${id}`))}</p>`).join("")}
      <ul class="credits"></ul>
      <p>${esc(t("priv.music"))}</p>
      <address dir="ltr">Yousef Mansour · <a href="mailto:kkbb.iraq@gmail.com">kkbb.iraq@gmail.com</a></address>
    </article>`;
    const figures = await loadFigures();
    pagedList(
      root.querySelector(".credits"),
      figures,
      (figure) => `<li>${esc(figureName(figure))}: ${esc(figure.author)} (${esc(figure.license)})</li>`,
      { more: t("ui.moreItems") },
    );
  },
};
