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

## تحديث تنفيذ إضافي — حماية الملفات الشخصية والشارات والخلفيات
- أُضيفت migration رقم `202612050008_secure_profiles_seed_profile_backgrounds.sql` إلى المستودع وطُبقت بنجاح على Supabase.
- قُيّدت صلاحيات تحديث `profiles` على حقول العرض والملف الشخصي فقط؛ لا يستطيع العضو تعديل `rank_id` أو `status` عبر Data API.
- أُضيف Trigger على قاعدة البيانات يمنع تغيير الرتبة أو حالة الحساب دون دور ADMIN موثق.
- تم إدخال 4 خلفيات ملف شخصي من أصول المستودع التي زود بها مالك المشروع.
- واجهة الموجز تعرض شارات الرتب الفعلية المرتبطة بجدول `ranks` وتسمح للعضو باختيار خلفية ملفه أو إعادتها للوضع الافتراضي.
- عُدّلت سياسات الإدارة لجدولي `ranks` و`backgrounds` لتجنب تداخل سياسة SELECT العامة مع سياسة ALL الإدارية.
- تحقق SQL بعد التطبيق: 4 خلفيات فعالة، 6 رتب فعالة، صلاحية UPDATE للعضو على display_name موجودة، وعلى rank_id/status غير موجودة، وTrigger الحماية موجود.
- فحص Supabase Security Advisor بعد التعديل: لا توجد findings.
- GitHub Actions للتحقق من آخر تغييرات الواجهة كان قيد التشغيل وقت تحديث هذا السجل؛ لا يُعلن نجاحه حتى يكتمل.


## تحديث إضافي — الإدارة والحسابات
- أُضيفت صفحة `/admin` محمية بفحص دور ADMIN من قاعدة البيانات، ولا تعتمد على أي بيانات صلاحيات من المتصفح.
- أُضيفت واجهة إدارة الأعضاء لتغيير حالة الحساب وتعيين MEMBER/MODERATOR وإسناد شارة المنتدى.
- أُضيفت واجهة إنشاء الشارات وإيقافها/تفعيلها، وإضافة خلفيات profile وإيقافها/تفعيلها.
- أُضيف سجل عرض لآخر العمليات الإدارية.
- أُضيفت RPCs إدارية محمية في المخطط `private` مع أغلفة `SECURITY INVOKER` عامة، وفحص الدور داخل كل عملية، وتسجيل Audit Logs. لا تُتاح للـ anon.
- أُضيف فحص حالة الحساب في `ProtectedRoute`؛ الحسابات المعلقة أو المحظورة لا تدخل المسارات المحمية.
- أُضيف رفع صورة الملف الشخصي إلى bucket `avatars` مع تحقق MIME والحجم (5MB) واستخدام مسار خاص بالمستخدم.
- لم يُنشأ حساب ADMIN ولم يُمنح أي مستخدم صلاحية إدارية تلقائياً؛ إنشاء/اعتماد المدير ما زال يتطلب التحقق من الحساب المملوك لصاحب المشروع.
- فحص Supabase Security Advisor بعد إنشاء RPCs: لا توجد findings.
- اختبار GitHub Actions الأحدث لتغييرات رفع الصورة كان قيد التشغيل وقت هذا التحديث.
