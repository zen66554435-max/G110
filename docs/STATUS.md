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
- اكتملت في التحديثات اللاحقة واجهة الإدارة الأساسية، وتعديل الملف الشخصي، وإدارة الرتب والخلفيات، والتفاعلات والتعليقات، والبحث في المنشورات، ومركز الإشعارات. توجد إدارة بلاغات للمشرفين، مع إرسال بلاغات المنشورات من الواجهة.
- أضيفت تصنيفات المنشورات من جدول forum_categories مع اختيار التصنيف عند النشر والتصفية حسبه.
- الأخبار مرتبطة بمصادر RSS/Atom وبمزامنة يدوية آمنة من لوحة الإدارة؛ لا توجد جدولة تلقائية بعد، ولم يتم تنفيذ مزامنة بحساب ADMIN فعلي بعد.
- الدردشة UI والبروتوكول Signal لم يكتمل دمجهما. جداول الرسائل مصممة لحفظ ciphertext فقط؛ **لا تدّعِ أن E2EE مفعّل**.
- لم يُنشأ حساب ADMIN. يجب التحقق من الحساب المقصود أولاً ثم تعيين الدور من إجراء آمن server-side.
- لم يتم اختبار RLS بحسابات متعددة أو تدقيق أمني مستقل بعد.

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


## تحديث إضافي — لوحة الإدارة والإشعارات
- أُضيفت صفحة `/admin` وتظهر وصلة إليها في الواجهة بعد التحقق من دور ADMIN.
- إدارة الأعضاء عبر RPCs محمية: عرض دليل الأعضاء، تعيين MEMBER/MODERATOR، تعليق/حظر/إعادة تفعيل الحساب، وتعيين الرتبة. تمنع الإجراءات تعديل حساب المدير نفسه أو منح ADMIN من هذه الواجهة.
- أُضيفت RPCs إدارية في private schema، مع أغلفة عامة SECURITY INVOKER، وتسجيل لكل تغيير في `admin_audit_logs`. لا يوجد تنفيذ للـ anon.
- لوحة الإدارة تشمل إنشاء الشارات وإيقافها/تفعيلها، إضافة الخلفيات والتحكم في تفعيلها، وعرض سجل التدقيق.
- تم التحقق من امتيازات الدوال: لا توجد صلاحية EXECUTE لـ anon، وتتوفر لـ authenticated مع فحوص ADMIN داخل الدوال المميزة.
- أُضيفت محفزات قاعدة بيانات لإشعارات المتابعة والتعليقات والردود والتفاعلات، دون تضمين محتوى الرسائل الخاصة.
- أُضيف جدول notifications إلى Supabase Realtime، وأضيفت واجهة صندوق إشعارات مع تحديد الكل كمقروء وحذف إشعار.
- أُضيف رفع صورة الملف الشخصي إلى Storage bucket avatars مع قبول JPEG/PNG/WebP وحجم أقصى 5MB.
- تم التحقق من وجود 3 محفزات إشعارات وتفعيل Realtime لها، وفحص Security Advisor بلا findings.
- اختبار GitHub Actions لآخر تعديل على واجهة الإشعارات كان جارياً وقت كتابة هذا السجل.

## تحديث إضافي — اتساق التفاعلات وفحص أمني
- أُصلح تبديل تفاعل العضو على المنشور: إذا كان لديه تفاعل سابق يتم تحديثه بدلاً من تنفيذ حذف ثم إدراج منفصل، ويظل الضغط على الرمز نفسه يلغي التفاعل.
- أُضيفت فهارس فريدة جزئية على (user_id, post_id) و(user_id, comment_id) لمنع تكرار تفاعل العضو على الهدف نفسه حتى عند الطلبات المتزامنة.
- طُبقت migration باسم `reaction_uniqueness` على Supabase، وتم التحقق من وجود الفهرسين في قاعدة البيانات. كان جدول reactions خالياً عند الفحص.
- أظهر Security Advisor تنبيهاً من المستوى WARN: حماية كلمات المرور المسرّبة معطلة. لا تتوفر أداة إعداد Auth ضمن الاتصال الحالي، لذلك لم أغيّر الإعداد ولم أعتبر التنبيه محلولاً. يلزم تفعيله من إعدادات Authentication في لوحة Supabase إذا كانت الخطة تدعمه.
- فحص CI للالتزام الحالي بدأ، ولم تكن نتيجته النهائية متاحة وقت كتابة هذا التحديث.


## حالة التحقق الحالية — 2026-12-05 09:36 UTC
- أصلحت قاعدة Cloudflare Pages الشاملة التي كانت تُرفض بسبب حلقة إعادة توجيه، بحذف `zero_day/public/_redirects`. التطبيق يستخدم `BrowserRouter`، وPages يعالج تطبيقات SPA تلقائياً عند عدم وجود ملف 404 مخصص.
- تم نشر commit `06e0ce1287448dcb6c141ac8210dbcb4985f5ed5` على Cloudflare Pages Production بنجاح؛ مراحل build وdeploy كلها success، وأصبح deployment هو canonical production.
- GitHub Actions run `47504972865` نجح بالكامل: install وtypecheck وVitest وbuild.
- فحص قاعدة البيانات أظهر أن جدول `reports` يحتوي بالفعل `reviewed_by` و`reviewed_at` وأن سياسات الإدارة موجودة، لذلك واجهة مراجعة البلاغات تطابق الأعمدة الحالية من ناحية المخطط.
- فحص Supabase وجد فهارس تفاعل جزئية مكررة؛ أزيلت الفهارس الزائدة مع الإبقاء على قيد فريد واحد لكل منشور/تعليق لكل مستخدم، وتم التحقق من النتيجة باستعلام pg_indexes.
- عُدّلت سياسات الإدارة على `forum_categories` و`news` إلى سياسات منفصلة INSERT/UPDATE/DELETE لتجنب تداخل SELECT؛ تم التحقق من وجود السياسات الجديدة.
- بعد التنظيف، لم يعد Supabase يعرض تحذيرات الفهارس المكررة أو تعدد السياسات؛ بقي تحذير واحد فقط: Leaked Password Protection معطلة في إعدادات Auth، ولم أغيّر هذا الإعداد من دون الوصول إلى إعداد Auth المناسب.
- لا تزال هناك فجوات منتجية حقيقية: أقسام مختبر المطورين والأمن الدفاعي في الواجهة الحالية معلومات تعريفية وليست أدوات تشغيلية؛ الأخبار تعتمد على وجود عناصر منشورة ولم يتم التحقق من وجود مهمة RSS مجدولة؛ ولا يوجد تكامل Signal/E2EE مُراجع. كما لم تُختبر إجراءات المستخدم عبر جلسات متعددة حقيقية أو تدفقات متصفح آلية.


## تحديث إضافي — إدارة مصادر الأخبار ومزامنة RSS
- نُشرت Supabase Edge Function باسم `sync-news` وحالتها ACTIVE، مع `verify_jwt=true`.
- تتحقق الوظيفة من جلسة المستخدم ومن دور ADMIN قبل استخدام صلاحيات الخدمة، ثم تجلب مصادر RSS/Atom المفعلة فقط وتحدّث `news` عبر المفتاح الفريد `(source_id, external_id)`.
- أضيفت في لوحة الإدارة واجهة لإضافة مصدر HTTPS وتفعيله/إيقافه، وزر تشغيل مزامنة الأخبار يدوياً. لا توجد مصادر RSS مضافة بعد في قاعدة البيانات، لذلك لا تتوفر أخبار تلقائية حتى يضيف المدير مصادر موثوقة.
- المزامنة حالياً يدوية من لوحة الإدارة؛ لم أضف جدولة تلقائية بعد. لم أختبر طلب المزامنة بحساب ADMIN فعلي لعدم توفر جلسة المدير، لذلك لا أدّعي أن تدفق التشغيل النهائي تم اختباره.


## تحديث إضافي — مرفقات المنشورات ومصادر الأخبار الافتراضية
- أُضيف إرفاق حتى 4 ملفات لكل منشور: JPG/PNG/WebP/MP4/PDF، بحد أقصى 15MB للملف، مع فحص النوع والحجم قبل إنشاء المنشور.
- تُرفع الملفات إلى bucket `post-media` ضمن مجلد خاص بمعرّف العضو، وتُسجل بياناتها في `post_media`. في حال فشل رفع/تسجيل مرفق تتم محاولة تنظيف الملفات والمنشور الذي أُنشئ للتو.
- تعرض الواجهة الصور والفيديو وروابط PDF داخل المنشور. لم يُختبر الرفع الفعلي بحساب عضو في المتصفح حتى الآن.
- أُضيفت ستة مصادر RSS/Atom افتراضية: GitHub Blog، Cloudflare Blog، GitHub Security Blog، Microsoft Security Blog، AWS Security Blog، وCISA Cybersecurity Advisories. جميعها مفعلة في `news_sources`.
- وظيفة `sync-news` أصبحت النسخة 3 ACTIVE؛ تستخدم XMLParser، وتتحقق من JWT ودور ADMIN، وتدعم تحويلات HTTPS المحدودة مع إعادة التحقق من عنوان الوجهة. لم تُشغّل بعد من جلسة ADMIN فعلية، لذلك لم يتم إثبات نجاح جلب العناصر من المصادر.
- GitHub Actions run `47505485843` نجح: install، typecheck، Vitest، وbuild لنسخة المرفقات وتصنيفات المنتدى والبلاغات.
- آخر deployment من Cloudflare الذي تم التحقق من نجاحه كان commit `8e231b3bcc2ab5eb716c4541847493a21c7817d0`. تغييرات المرفقات الأحدث في commit `c4e22a412c39a5a7d157de7a0796e2454a4cbbab` اجتازت CI، وكان نشرها لا يزال في قائمة Cloudflare وقت كتابة هذا التحديث.


## التحقق النهائي لهذه الدفعة — 2026-12-05 09:44 UTC
- أُضيفت قائمة المحفوظات: حفظ/إزالة المنشور، وعرض المنشورات المحفوظة فقط.
- أُضيفت إدارة تصنيفات المنتدى في لوحة ADMIN: إنشاء التصنيف، تحديد slug عربي/إنجليزي وأيقونة وترتيب، وتفعيل/إيقاف التصنيف.
- نجح GitHub Actions run `47505717442` للنسخة التي تضمنت إدارة التصنيفات؛ install وtypecheck وVitest وbuild جميعها success.
- نُشرت النسخة `a75069b4e28fcf8da04220a59fa7d3f2f238a6de` بنجاح على Cloudflare Pages، وأصبحت canonical/latest production deployment. رابط الإنتاج: `https://zero-day-community.pages.dev`.
- عدد حسابات ADMIN في قاعدة البيانات ما زال صفراً، وعدد حسابات MEMBER ثلاثة؛ لذلك لا يمكن اختبار صفحة الإدارة أو مزامنة RSS بحساب إداري فعلي حتى يُسجّل الحساب المقصود ويُتحقق بريده ثم يُمنح الدور بشكل آمن.
- التحذير الأمني الوحيد الذي يعرضه Supabase Advisor حالياً هو تعطيل Leaked Password Protection. لم يتم تغيير هذا الإعداد.
- ما زال بروتوكول الدردشة المشفر Signal/E2EE غير مطبق، ومزامنة RSS يدوية وليست مجدولة، كما لم تُختبر عمليات رفع الملفات ومزامنة الأخبار من جلسة مستخدم حقيقية. لا تعتبر هذه النسخة اكتمالاً نهائياً لكل وظائف المنصة.


## دفعة الحساب والدردشة والأخبار — 2026-12-05
- تأكيد حساب `zen66554435@gmail.com` في Supabase Auth، ثم منحه دور `admin` في `private.user_roles`. تم التحقق من البريد المؤكد والدور بعد التغيير.
- نقل واجهة الملف الشخصي من عمود المحتوى إلى قائمة الحساب المنسدلة المرتبطة بصورة العضو في زاوية الشريط العلوي. تتضمن القائمة تعديل الاسم والنبذة والصورة، اختيار الخلفية، والوصول إلى الدردشة ولوحة الإدارة.
- إضافة مسار `/chat` للدردشة المباشرة بين عضوين مع تحديثات Realtime، وتسجيل مفاتيح الأجهزة، وتشفير محتوى الرسالة على العميل باستخدام ECDH P-256 + HKDF-SHA256 + AES-256-GCM قبل حفظ ciphertext فقط في قاعدة البيانات.
- بروتوكول الدردشة الحالي إصدار ZERO DAY أولي وليس Signal Protocol، ولم يخضع لتدقيق تشفيري مستقل، ولا يوفر حالياً forward secrecy أو تعدد الأجهزة أو استعادة المفاتيح أو المحادثات الجماعية أو مرفقات/مكالمات. المفتاح الخاص محفوظ محلياً في المتصفح؛ فقدان بيانات المتصفح يعني عدم القدرة على فك الرسائل القديمة.
- إضافة اختبار تشفير يثبت نجاح التشفير وفك التشفير للطرفين ورفض مفتاح هوية غير مطابق.
- إضافة RPC آمن لإرجاع المفاتيح العامة النشطة فقط للمستخدمين المسجلين، مع منع anon، وإضافة جدول messages إلى Supabase Realtime.
- إضافة trigger لتحديث وقت المحادثة عند وصول رسالة جديدة.
- إضافة bucket `news-images` للصور العامة، مع سياسات رفع/تعديل/حذف مقيدة بدور ADMIN، وقراءة عامة للصور. دعم GIF ضمن bucket `profile-backgrounds` أيضاً.
- لوحة ADMIN تدعم نشر خبر يدوي وتغيير صورة غلاف أي خبر عبر رفع صورة فقط، كما تدعم رفع خلفيات الملف الشخصي JPG/PNG/WebP/GIF. حدود الرفع: 10MB لأغلفة الأخبار و12MB لخلفيات الملف.
- عند فتح الصفحة الرئيسية بحساب ADMIN، تُجرى محاولة مزامنة RSS تلقائية مرة واحدة إذا كانت الأخبار فارغة ولم تُحدّث المصادر سابقاً؛ كما يبقى زر التحديث اليدوي في لوحة الإدارة.
- عدد الأخبار كان صفراً عند التحقق، والمصادر الستة مفعّلة لكنها لم تُزامن بعد؛ لا نسجل أي أخبار مختلقة في القاعدة. لم يُختبر جلب RSS فعلياً من جلسة متصفح ADMIN حتى الآن.
- GitHub Actions run `47508009928`: typecheck وVitest وVite build جميعها نجحت لهذه الدفعة.


## Community v2 implementation update — 2026-12-05

Working branch: `zero-day/community-v2`. These changes are intentionally isolated from the current production branch until the complete verification pass is finished.

### Implemented in this branch

- Added `/members` directory and public member pages at `/u/:username`.
- Public profiles show public posts, follow/unfollow actions, follower/following counts and lists, profile background, rank badge, and a direct-message entry point.
- Added a followed-members feed filter and profile links from post/comment authors.
- Moved post creation behind a top-bar action and modal; category selection and existing media controls remain in the composer.
- Removed account email from the account popover and added a link to the current user's public profile.
- Added the public `Zero Day Chat` room at `/chat/public`. It has its own dark neon-grid background, Realtime updates, a 2,000-character message limit, a database rate limit, and admin/moderator deletion policies. **This room is public to authenticated members and is not E2EE.**
- The direct-chat member list is shown without requiring a search term; profile links can open a direct conversation.
- Added a shared animated rank badge component and admin controls to edit rank metadata and enable/disable its shine/emblem motion.
- Added `/lab` with local starter templates and limited static pattern checks. It does not execute submitted code.
- Added `/security` with a defensive security review checklist. It is guidance, not an automated scanner.
- Added database triggers that store only SHA-256 fingerprints of admin account emails in the private schema and reject matching email addresses from public profiles, posts, comments, news, notifications, and public-room messages. The test confirmed a public-room insert containing the admin email was blocked; the test transaction was rolled back.
- Added the public-room RLS policies and Realtime publication. An authenticated-role SQL smoke test successfully inserted and read a test message, then rolled back the transaction.

### News automation

- Enabled `pg_cron` and `pg_net`.
- Stored the project URL, publishable key, and a generated 256-bit cron token in Supabase Vault; no cron secret is committed to Git.
- Scheduled `zero-day-news-sync` every four hours.
- Deployed `sync-news` version 4 with JWT gateway verification disabled but explicit handler-side authorization: either a valid admin user session or the Vault-backed cron token.
- A manual request through the same Vault-backed path returned HTTP 200. The latest verified sync processed 125 items from 8 enabled sources (6 English, 2 Arabic) with 0 failures. The two Arabic sources that returned HTTP 403/410 were disabled after testing and replaced with working feeds. RSS redirects are restricted to an explicit HTTPS host allowlist, including the approved GitHub redirect host.
- Sources: the official Al-Ikhbariya technology feed and Tech-WD's Arabic feed, in addition to the six existing English feeds.

### Verification and remaining limitations

- GitHub CI: TypeScript, Vitest, and Vite build have passed on earlier community-v2 commits; the latest commit's run is tracked separately and must pass before merge.
- Supabase schema/RLS changes are applied and migration versions are recorded.
- Cloudflare preview deployments are being built from this feature branch. Production has not been replaced by this branch.
- The public group room is plaintext by design; private direct-chat crypto remains a custom experimental ECDH/HKDF/AES-GCM scheme, not Signal Protocol. Signal-grade E2EE, recovery, multi-device, attachments, and audio/video are not complete.
- The Code Lab is a local editor/static checker, not a sandboxed compiler or remote execution service.
- Full English localization, complete legal pages, Playwright end-to-end coverage, and a full security audit remain outstanding.
- Supabase's leaked-password protection warning remains unresolved.

- Current Supabase Security Advisor still reports two warnings: leaked-password protection is disabled, and `pg_net` is registered in the public extension namespace. The scheduled job is working; the extension warning was not changed because relocating a non-relocatable extension could break the live scheduler.
