/* نص الخصوصية: تعرضه شاشة الخصوصية داخل التطبيق، ويبني منه سكربت البناء privacy.html للمتجر */
import { esc } from "../core/html.js";

const SECTIONS = ["data", "device", "rooms", "account", "media"];

export const privacyText = (t) =>
  SECTIONS.map((id) => `<h2>${esc(t(`priv.${id}.h`))}</h2><p>${esc(t(`priv.${id}`))}</p>`).join("");
