# تطبيق أندرويد

مشروع Capacitor في `android/`، يعرض الموقع نفسه (`www`) من داخل الجهاز. يعمل على أندرويد 8 وما بعده.

كل دمج في `main` يبني نسخة جديدة وينشرها في إصدار
[android-latest](https://github.com/alsamawe2/uncles-world-cup/releases/tag/android-latest):

- `uncles-world-cup.apk` للتثبيت المباشر.
- `uncles-world-cup.aab` لمتجر Google Play، ويظهر بعد ضبط أسرار التوقيع.

اسم النسخة من `package.json`، ورقمها يزيد وحده مع كل بناء. ولا تُنشر نسخة إلا بعد أن تُثبَّت وتُلعب على محاكي أندرويد
(`tests/android/launch.mjs`، ويعمل أيضًا على هاتف موصول).

## التوقيع

أندرويد لا يقبل التحديث إلا بالمفتاح نفسه الذي وُقّعت به النسخة المثبّتة. بلا الأسرار التالية يوقّع البناء بمفتاح مؤقت،
فيلزم حذف النسخة السابقة قبل التثبيت.

في GitHub: Settings ← Secrets and variables ← Actions، أضف:

| السر                        | القيمة                              |
| --------------------------- | ----------------------------------- |
| `ANDROID_KEYSTORE_B64`      | ناتج `base64 -w0 uncles-upload.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | كلمة سر الملف                       |
| `ANDROID_KEY_ALIAS`         | اسم المفتاح داخله                   |
| `ANDROID_KEY_PASSWORD`      | كلمة سر المفتاح                     |

احتفظ بنسختين من ملف المفتاح وكلمة سره خارج المستودع. ضياعهما يعني تطبيقًا جديدًا على كل الأجهزة.

## البناء على جهازك

يلزم Node.js 24 وJava 21 وAndroid Studio.

```bash
npm ci && npm run build
npx cap sync android     # ينسخ www والإضافات إلى المشروع
npx cap open android     # أو: cd android && ./gradlew assembleRelease
```

الأيقونة تُولَّد من `src/art/home/cup.svg` بالأمر `npm run icons`.

## النشر في Google Play

1. حساب مطوّر في Google Play Console (رسم لمرة واحدة).
2. اضبط أسرار التوقيع، ثم نزّل ملف AAB من الإصدار وارفعه مع تفعيل Play App Signing.
3. صفحة المتجر: الأيقونة `public/icon-512.png`، وصورة العرض `public/og.png` بعد ضبط مقاسها، ولقطات من التطبيق.
4. سياسة الخصوصية: https://alsamawe2.github.io/uncles-world-cup/privacy.html
5. نموذج Data safety: الحساب اختياري، ويجمع البريد والاسم والصورة من Google، ويُحذف من داخل التطبيق.

اسم الحزمة `com.unclesworldcup.app` لا يتغير بعد أول نشر.
