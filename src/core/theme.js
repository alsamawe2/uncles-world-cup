/* المظهر المحفوظ: تلقائي أو فاتح أو غامق. يستعمله سكربت الإقلاع قبل رسم الصفحة، ثم الإعدادات */
import { store } from "./storage.js";

export const THEMES = ["auto", "light", "dark"];
export const darkQuery = matchMedia("(prefers-color-scheme: dark)");

export function savedTheme() {
  const saved = store.get("theme", "auto");
  return THEMES.includes(saved) ? saved : "auto";
}

export const isDark = () => savedTheme() === "dark" || (savedTheme() === "auto" && darkQuery.matches);
