/* تسجيل الدخول بحساب Google. على الويب تعود الصفحة برابط فيه ?code=، وفي تطبيق أندرويد يفتح المتصفح
   ويعود برابط التطبيق الخاص com.unclesworldcup.app://auth?code=… */
import { rememberSignIn } from "../core/identity.js";
import { isNative, plugin } from "../core/platform.js";
import { AccountError, getClient } from "./client.js";

const APP_CALLBACK = "com.unclesworldcup.app://auth";

export async function signIn() {
  const client = await getClient();
  rememberSignIn(true); // العودة من Google تحمّل الحساب مباشرة
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: isNative ? APP_CALLBACK : location.origin + location.pathname,
      skipBrowserRedirect: isNative,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw new AccountError("acc.errLogin");
  if (isNative) await plugin("Browser").open({ url: data.url });
}

/** سبب الفشل كما يصفه Google أو Supabase ← رسالة مفهومة. */
export function signInProblem(description = "") {
  if (/exchange external code|invalid_client|client secret/i.test(description)) return "acc.errSetup";
  return /denied/i.test(description) ? "acc.errCancel" : "acc.errLogin";
}

export const isAppCallback = (url) => Boolean(url?.startsWith(APP_CALLBACK));

/** عودة تطبيق أندرويد من المتصفح. */
export async function finishAppSignIn(url) {
  plugin("Browser")
    ?.close()
    .catch(() => {}); // أُغلق من قبل
  const params = new URL(url.replace(APP_CALLBACK, "https://app/auth")).searchParams;
  const code = params.get("code");
  if (!code)
    throw new AccountError(signInProblem(params.get("error_description") ?? params.get("error") ?? ""));
  const { error } = await (await getClient()).auth.exchangeCodeForSession(code);
  if (error) throw new AccountError("acc.errLogin");
}
