# ZERO DAY — سجل الحالة (2026-12-05)

## موارد تم إعدادها
- GitHub repository: `zen66554435-max/G110`.
- فرع العمل: `zero-day/platform-foundation`.
- Supabase project: `vkuminotiezhvwomcjiv`، الحالة `ACTIVE_HEALTHY`.
- تم تطبيق migrations عن بُعد: `zero_day_core_schema`, `zero_day_rls_hardening`, `zero_day_conversation_membership_hardening`, `zero_day_privilege_hardening`, `zero_day_security_and_realtime_hardening`.
- تحقق فعلي من وجود جداول المنتدى مع RLS: profiles, ranks, backgrounds, posts, comments, follows, news, conversations, messages, encrypted_key_backups, notifications, reports وغيرها.
- تم إعداد bucket policies للصور والوسائط.
- Cloudflare Pages project: `zero-day-community`، مرتبط بالمستودع والفرع أعلاه، والجذر `zero_day` وأمر البناء `npm run build` ومخرجات `dist`.
- أُضيفت متغيرات Supabase العامة اللازمة للبناء إلى بيئتي Preview وProduction. لا توجد مفاتيح service_role أو أسرار خاصة في الواجهة.

## ملفات التطبيق
- React 19 + TypeScript + Vite.
- نقطة دخول وتطبيق ومصادقة وصفحة موجز متصلة بـ Supabase.
- اختبارات وحدات للتحقق من المدخلات وGitHub Actions CI.
- رؤوس أمان وSPA fallback.

## ما لم يكتمل أو لم يُختبر
- آخر نشر Pages كان `skipped: path_config` قبل إزالة مرشحات المسارات؛ يلزم التحقق من النشر التالي.
- لم يتم تشغيل build أو Vitest من بيئة محلية هنا. GitHub Actions سيقدم نتيجة التنفيذ عند اكتماله.
- لا توجد بعد لوحة إدارة كاملة، ملفات شخصية قابلة للتعديل، إدارة الشارات والخلفيات، التفاعلات والتعليقات في الواجهة، بحث شامل أو مركز إشعارات مكتمل.
- الأخبار لم تُربط بمهمة RSS مجدولة بعد.
- الدردشة UI والبروتوكول Signal لم يكتمل دمجهما. جداول الرسائل مصممة لحفظ ciphertext فقط؛ **لا تدّعِ أن E2EE مفعّل**.
- لم يُنشأ حساب ADMIN. يجب التحقق من الحساب المقصود أولاً ثم تعيين الدور من إجراء آمن server-side.
- لم يتم اختبار RLS بحسابات متعددة أو تدقيق أمني مستقل بعد.

## تعليمات التشغيل
- مجلد التطبيق: `zero_day`.
- انسخ `.env.example` إلى `.env` محلياً وأضف عنوان Supabase ومفتاح Publishable فقط.
- `npm install`, `npm run dev`, `npm run typecheck`, `npm run test`, `npm run build`.
- لا تضع مفاتيح service_role أو Cloudflare API في ملفات المتصفح أو Git.