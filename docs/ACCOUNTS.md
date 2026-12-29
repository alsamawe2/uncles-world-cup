# الحسابات

الحساب اختياري، وكل الألعاب تعمل بدونه. يقوم على مشروع Supabase واحد، وعنوانه ومفتاحه العام في
`src/core/config.js`. المفتاح العام مخصص للمتصفح، والحماية في قاعدة البيانات نفسها ([الأمان](../SECURITY.md)).

## قاعدة البيانات

الملفات في `supabase/migrations` بترتيبها تبني القاعدة من الصفر:

```bash
npx supabase link --project-ref <معرّف المشروع>
npx supabase db push
```

كل تعديل جديد ملف جديد في المجلد نفسه، ولا يُعدَّل ملف سبق تطبيقه. `npm test` يطبّقها كلها ويفحص الصلاحيات قبل أن تصل
إلى المشروع الحقيقي.

## الدخول بحساب Google

1. **Google Cloud ← APIs & Services ← Credentials:** أنشئ OAuth client ID من نوع Web application، وأضف إلى
   Authorized redirect URIs:
   `https://elhychzjuquxlcuboxzp.supabase.co/auth/v1/callback`
2. **Google Cloud ← Branding:** اسم التطبيق والبريد، وأضف النطاق `alsamawe2.github.io` إلى Authorized domains.
3. **Google Cloud ← Audience:** اضغط Publish app. قبلها لا يدخل إلا من أُضيف يدويًا إلى قائمة المختبرين.
4. **Supabase ← Authentication ← Sign In / Providers ← Google:** فعّله، والصق Client ID وClient Secret.
5. **Supabase ← Authentication ← URL Configuration:**
   - Site URL: `https://alsamawe2.github.io/uncles-world-cup/`
   - Redirect URLs: `https://alsamawe2.github.io/uncles-world-cup/**` و`com.unclesworldcup.app://auth`

الـ Client Secret مكانه Supabase فقط، ولا يدخل المستودع أبدًا.
