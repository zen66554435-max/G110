# ZERO DAY — Developer Community v2.0

منصة مجتمع تقني ثنائية اللغة (عربي/إنجليزي) مبنية على React 19 وTypeScript وVite وSupabase.

## البنية
- `zero_day/`: تطبيق الويب وإعدادات البناء.
- `supabase/migrations/`: مخطط PostgreSQL وسياسات RLS.
- `public/` وملفات الصور والفيديو في جذر المستودع: أصول المشروع الأصلية، لا تحذفها.

## التشغيل المحلي
1. استخدم Node.js LTS.
2. انتقل إلى `zero_day`.
3. انسخ `.env.example` إلى `.env` وأدخل عنوان Supabase ومفتاح Publishable فقط.
4. نفّذ `npm install` ثم `npm run dev`.
5. البناء: `npm run build`، وفحص الأنواع: `npm run typecheck`.

## الأمان
- لا تضع مفاتيح service_role أو مفاتيح Cloudflare في المتصفح أو Git.
- الأدوار محفوظة في المخطط الخاص `private.user_roles` ولا يمكن للعضو تعديلها.
- الرسائل مخزنة كحاويات مشفرة فقط؛ لا تعتبر E2EE مفعلاً حتى دمج بروتوكول Signal موثوق واختباره ومراجعته.
- ترحيل قاعدة البيانات الأولي موجود في `supabase/migrations`.

## النشر
إعداد Pages المستهدف: Root directory `zero_day`، Build command `npm run build`، Build output directory `dist`. أضف متغيري البيئة من إعدادات Pages السرية.

## الحالة
هذا العمل تأسيس مرحلي. لا يعني وجود المخطط والواجهة أن جميع الوظائف أو التشفير أو النشر قد اكتملت. راجع `docs/STATUS.md` لتفاصيل التحقق والقيود.