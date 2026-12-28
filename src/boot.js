/* يعمل قبل رسم الصفحة (مضمّن فيها): المظهر المحفوظ بلا وميض، وإخفاء الرئيسية المرسومة
   مسبقًا بالعربية إن كان المطلوب لغة أخرى أو شاشة بعينها، حتى يجهز التطبيق. */
import { store } from "./core/storage.js";
import { isDark } from "./core/theme.js";

const root = document.documentElement;
root.dataset.theme = isDark() ? "dark" : "light";

const opensScreen = location.hash.length > 1 || /[?&](room|clan|code|error)=/.test(location.search);
if (opensScreen || store.get("lang", "ar") !== "ar") root.classList.add("is-loading");
