# ZERO DAY — سجل الحالة (2026-12-05)

## موارد تم إعدادها والتحقق منها
- GitHub repository: `zen66554435-max/G110`، فرع العمل `zero-day/platform-foundation`.
- Supabase project: `vkuminotiezhvwomcjiv`، الحالة `ACTIVE_HEALTHY`.
- تم التحقق باستعلام SQL من 22 جدولاً عاماً، وجميعها مفعّل فيها RLS، مع 53 سياسة RLS.
- تم التحقق من وجود trigger إنشاء الحساب، وثلاثة Storage buckets، وRealtime publication لجدول posts.
- Cloudflare Pages project: `zero-day-community` مرتبط بالمستودع. الجذر `zero_day`، أمر البناء `npm run build`، مخرجات `dist`.
- تم نشر إصدار Pages بنجاح: [فتح الموقع](https://b6f3a1be.zero-day-community.pages.dev). حالة جميع المراحل queued/initialize/clone/build/deploy: success.
- متغيرات Supabase العامة موجودة في بيئتي Preview وProduction؛ لا توجد مفاتيح service_role أو أسرار خاصة في المتصفح.
- GitHub Actions run رقم 47495756348 نجح: npm install، typecheck، Vitest، build.
- Supabase security issues: لا توجد findings عند مستوى warning أو critical بعد تحويل role predicate إلى SECURITY INVOKER.

## ملفات التطبيق
- React 19 + TypeScript + Vite.
- نقطة دخول وتطبيق ومصادقة وصفحة موجز متصلة بقاعدة البيانات وRealtime.
- اختبارات وحدات للتحقق من المدخلات وGitHub Actions CI.
- رؤوس أمان وSPA fallback.

## ما لم يكتمل
- لا توجد بعد لوحة إدارة كاملة، ملفات شخصية قابلة للتعديل، إدارة الشارات والخلفيات، التفاعلات والتعليقات في الواجهة، بحث شامل أو مركز إشعارات مكتمل.
- الأخبار لم تُربط بمهمة RSS مجدولة بعد.
- الدردشة UI والبروتوكول Signal لم يكتمل دمجهما. جداول الرسائل مصممة لحفظ ciphertext فقط؛ **لا تدّعِ أن E2EE مفعّل**.
- لم يُنشأ حساب ADMIN. يجب التحقق من الحساب المقصود أولاً ثم تعيين الدور من إجراء آمن server-side.
- تم فحص linter الأمني، لكن لم يتم اختبار RLS بحسابات متعددة أو تدقيق أمني مستقل بعد.

## تعليمات التشغيل
- مجلد التطبيق: `zero_day`.
- انسخ `.env.example` إلى `.env` محلياً وأضف عنوان Supabase ومفتاح Publishable فقط.
- `npm install`, `npm run dev`, `npm run typecheck`, `npm run test`, `npm run build`.
- لا تضع مفاتيح service_role أو Cloudflare API في ملفات المتصفح أو Git.