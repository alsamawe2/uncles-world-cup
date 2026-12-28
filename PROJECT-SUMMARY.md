# كأس العالم للعمام (Uncle's World Cup): ملخص للمشروع

ملف يبدأ منه أي Claude جديد بدون سجل سابق. ما فيه مفاتيح ولا كلمات سر ولا توكنات.

## 1. وش هو المشروع
لعبة حفلات عربية/إنجليزية/إسبانية، تطبيق ويب تقدمي (PWA) يشتغل بالمتصفح وكتطبيق أندرويد (APK).
تحتوي على: أسئلة مسابقات، Mafia، Domino، Konkan، Tarneeb، Trix، ومنظومة حسابات (Google)، أصدقاء، عشائر، لوحة أسبوعية.

## 2. الروابط والأماكن
- الريبو: https://github.com/alsamawe2/uncles-world-cup (عام)
- الموقع الحي: https://alsamawe2.github.io/uncles-world-cup/ (GitHub Pages)
- APK: يُبنى عبر GitHub Actions ويُنشر في الإصدار `android-latest`
- Package id: `com.unclesworldcup.app`
- الفرع الاحتياطي: `backup/session-2026-12-28`
- المجلد المحلي في الحاوية (ينحذف مع الجلسة): `/home/user/uncles-world-cup`
- Supabase project: `elhychzjuquxlcuboxzp` (URL عام، الـ publishable key موجود بـ `js/social.js`)

## 3. التقنيات
- Vanilla JS، بدون bundler. ملفات IIFE، `window.App` (alias `A`).
- i18n: `A.addT({key:[ar,en,es]})`. المفاتيح المكررة تفشل `npm test`.
- Multiplayer: PeerJS، الـ host هو المرجع (host-authoritative). `js/room.js`، `js/net.js`.
- الحسابات والاجتماعيات: Supabase (Auth بـ Google عبر PKCE، Postgres مع RLS، Realtime).
- Android: Capacitor. التوقيع بمفتاح دائم (انظر القسم 7).
- CSP صارم: السكربتات من `'self'` فقط.
- اختبارات: `npm run -s www` ثم `node tests/e2e.cjs <ui|rooms|table|pwa|social|all> www`. ومحاكاة `node tests/tarneeb.cjs` و`node tests/trix.cjs`.
- CI: `.github/workflows/ci.yml` (Tests)، `static.yml` (Pages)، `android.yml` (APK).

## 4. ما هو منجز
- الطاولة المشتركة للورق والدومينو (`js/table.js`)، تفاعلات، ساعة الدور.
- Tarneeb كاملة (مزايدة 7–13، trump، بوتات).
- Trix كاملة (5 ألعاب، ممالك، عدد أدوار 4/8/12/20).
- مستويات البوت (سهل/وسط/صعب) لكل اللعب.
- نظام مستويات وإنجازات (9 إنجازات) مع XP، `js/stats.js`.
- بنك الأسئلة: 1000 سؤال (ar/en/es). المولّد في `tools/backup-src/question-bank/gen.py`.
- حسابات Google عبر Supabase: تسجيل دخول مختبر ومؤكد (auth logs في 2026-12-23).
- الأصدقاء والعشائر والدعوات.
- لوحة أسبوعية (الأسبوع يبدأ السبت، توقيت بغداد) وتزامن التقدم عند تسجيل الدخول.
- النسخة الأخيرة: 1.4.23 (PR #37 مدموج في main، commit `e23b2e8`).
- تحقق قاعدة البيانات: `add_result` يمنع أكثر من نتيجة كل 20 ثانية، وRLS يمنع الكتابة المباشرة على `weekly` و`progress`.

## 5. ما هو ناقص أو معطّل
- **Google Sign-in للعامة (غير المختبرين):** التطبيق على وضع "Testing" في Google Cloud.
  - يلزم إضافة الدومين `alsamawe2.github.io` في Authorized domains (Branding) ثم Publish app (Audience).
  - قد تطلب Google مراجعة (verification) بسبب صلاحيات email/profile.
- **حذف المفتاح القديم:** Client secret القديم (المنتهي بـ `tPyp`) لازم يتعطّل ثم يُحذف في Google Cloud بعد التأكد من عمل الدخول بالجديد.
- **Google Play:** غير منشور. يحتاج حساب مطور، صفحة المتجر، نموذج الخصوصية.
- **TURN server:** غير موجود. الاتصال بين الأجهزة خلف NAT صارم قد يفشل.
- **Anti-cheat:** Trix وTarneeb وDomino تُحسب على جهاز الـ host، مو على السيرفر. إذا خرج الـ host تتأثر الجولة.
- **إشعارات (push):** غير مفعّلة.
- **ملاحظات UI:** تحسينات Mafia وGuess غير مكتملة.

## 6. قرارات مهمة اتخذت
- العمل على فرع، ثم PR، ثم squash merge إلى main. كل إصدار يُبنى عبر Actions.
- الاختبارات لازم تمر قبل الدمج (`Tests` في CI).
- الـ bot يخطئ عمداً حسب المستوى (`A.botSlip`: 0.55 / 0.18 / 0).
- الـ XP يحسبه السيرفر (`add_result`)، مو العميل.
- لا تُنشر أسرار في الريبو. Client secret فقط في Supabase.
- التقدم المحلي يُرفع للحساب عند تسجيل الدخول (`syncStats`).

## 7. خطوات لازم تسويها أنت (ما تنعمل من الكود)
1. Google Cloud > Branding: أضف `alsamawe2.github.io` بـ Authorized domains واضغط Save.
2. Google Cloud > Audience: اضغط Publish app. وإذا طلب Verification، جهّز المستندات أو أرسل صورة الرسالة.
3. Google Cloud > Clients: عطّل ثم احذف الـ secret القديم `tPyp` بعد التأكد من الجديد.
4. احتفظ بملفات التوقيع خارج الريبو:
   - `uncles-upload.jks`
   - `signing-secrets.txt` (فيه كلمة السر)
   - Cert SHA-256: `e38c2ca2c7eb76b9586294076b6b31e30b2de76acfc325d59a955e84e4b24933`
   - بدون هذا المفتاح ما تقدر تحدّث التطبيق على Google Play.
5. Supabase: صدّر SQL الـ migrations من لوحة التحكم إذا تبي نسخة كاملة. القائمة موجودة في `tools/backup-src/supabase-migrations.txt`.
6. أي خدمات مدفوعة أو اشتراكات (Supabase، GitHub) راح تحتاج تتأكد إنها تبقى فعّالة بعد انتهاء اشتراك Claude.

## 8. كيف تكمل في Claude جديد (بدون سجل)
1. انسخ هذا الملف والصقه في أول رسالة.
2. اطلب: "اعمل على المشروع، الريبو: alsamawe2/uncles-world-cup، ابدأ من فرع `backup/session-2026-12-28`".
3. الـ Claude الجديد ما يقدر يوصل الريبو أو Supabase إلا إذا عندك حساب مربوط. إذا ما يقدر، استخدم `git clone` محلياً أو على جهازك.
4. ابدأ بتشغيل: `npm install` ثم `npm run -s www` ثم الاختبارات.
5. لا تعطي الـ Claude الجديد مفاتيح أو كلمات سر. إذا احتاجها، أدخلها أنت بنفسك في مكان آمن.
