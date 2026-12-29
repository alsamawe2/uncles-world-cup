# تطبيق أندرويد (APK / AAB)

يُبنى تلقائيًا عبر GitHub Actions (`.github/workflows/android.yml`) عند كل دمج في `main` باستخدام Capacitor.

## التحميل

صفحة **Releases ← android-latest**:

- `uncles-world-cup.apk` للتثبيت المباشر على الهاتف (نسخة release). مع أسرار التوقيع أدناه يتحدّث فوق النسخة السابقة؛ وبدونها يوقَّع بمفتاح مؤقت ويجب حذف القديم أولًا.
- `uncles-world-cup.aab` للنشر في Google Play (يلزم توقيعه بمفتاحك، انظر أدناه).

## مفتاح التوقيع والنشر في Google Play

1. أنشئ حساب مطوّر في Google Play Console (رسم تسجيل لمرة واحدة 25$).
2. أنشئ مفتاح الرفع **مرة واحدة** واحتفظ به نسخة احتياطية (إن ضاع تتعقّد الأمور):
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
3. في GitHub: Settings ← Secrets and variables ← Actions، أضف:
   `ANDROID_KEYSTORE_B64` (`base64 -w0 upload.jks`)، `ANDROID_KEYSTORE_PASSWORD`، `ANDROID_KEY_ALIAS`، `ANDROID_KEY_PASSWORD`.
4. شغّل الـ workflow؛ سيخرج `.aab` موقّعًا. ارفعه في Play Console (فعّل Play App Signing).
5. المطلوب للصفحة: أيقونة 512 (`icon-512.png`)، لقطات شاشة، وصف، سياسة الخصوصية: `privacy.html` على رابط GitHub Pages، وتعبئة نموذج Data safety (الحساب الاختياري: البريد والاسم والصورة عبر Google).

اسم الحزمة `com.unclesworldcup.app` (في `capacitor.config.json`) — غيّره قبل أول نشر إن أردت، فلا يمكن تغييره بعده.
