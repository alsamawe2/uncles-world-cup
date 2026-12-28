/* عميل Supabase: يُحمَّل عند الحاجة فقط، فاللعب بلا حساب أو بلا إنترنت لا يتأثر به */
import { SUPABASE_KEY, SUPABASE_URL } from "../core/config.js";
import { isNative } from "../core/platform.js";

/** خطأ له رسالة مفهومة للمستخدم: message هو مفتاح الترجمة. */
export class AccountError extends Error {}

let client = null;

async function create() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: !isNative, // التطبيق يعود برابطه الخاص، انظر session.js
      storageKey: "uwc-auth",
    },
  });
}

export function getClient() {
  client ??= create().catch(() => {
    client = null; // تعذّر التحميل (بلا إنترنت): نحاول من جديد في المرة القادمة
    throw new AccountError("acc.errNet");
  });
  return client;
}

const RPC_ERRORS = { limit: "acc.errLimit", full: "acc.errFull" };

/** يستدعي دالة في قاعدة البيانات ويعيد نتيجتها. */
export async function callRpc(name, args) {
  const { data, error } = await (await getClient()).rpc(name, args);
  if (error) throw new AccountError(RPC_ERRORS[error.message] ?? "acc.errNet");
  return data;
}
