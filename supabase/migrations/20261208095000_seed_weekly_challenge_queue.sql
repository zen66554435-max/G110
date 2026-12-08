with seed(sequence_no,title,category,difficulty,points,duration_minutes,description,instructions,hints,answer) as (
 values
 (7,'حلّل سجل DNS','defense','intermediate',80,25,'استخرج نوع السجل الذي يربط اسماً مستعاراً باسم نطاق آخر.','في سجل DNS التدريبي:\nportal.example.test CNAME app.example.test\napp.example.test A 192.0.2.44\nما نوع السجل الموجود في السطر الأول؟ أرسل نوع السجل فقط.',array['هو سجل Alias يشير إلى اسم نطاق آخر.'],'CNAME'),
 (8,'رتّب خطاً زمنياً للأحداث','forensics','intermediate',90,30,'رتّب أحداثاً رقمية حسب وقت حدوثها لتحديد أول حدث.','الأحداث التدريبية:\n10:14 ملف report.txt تم إنشاؤه\n10:03 تسجيل دخول ناجح\n10:21 تم تعديل report.txt\n10:08 بدء جلسة مستخدم\nما الوقت الذي وقع فيه أول حدث؟ أرسل الوقت بصيغة HH:MM.',array['قارن أوقات الأحداث الأربعة.'],'10:03'),
 (9,'استخرج النطاق من شهادة','forensics','advanced',120,35,'اقرأ بيانات شهادة تدريبية واستخرج قيمة Common Name.','بيانات شهادة افتراضية:\nSubject: CN=docs.example.test, O=Example Lab\nIssuer: CN=Training CA\nSAN: DNS:docs.example.test, DNS:help.example.test\nما قيمة CN؟ أرسل اسم النطاق فقط.',array['CN اختصار Common Name.'],'docs.example.test'),
 (10,'تحقق من بصمة ملف','programming','intermediate',100,25,'تعرف على وظيفة بصمة SHA-256 في التحقق من سلامة الملفات.','لديك ملف تدريبي وبصمة SHA-256 موثقة قبل النقل. بعد النقل حسبت البصمة ووجدت أنها مطابقة تماماً. ما الاستنتاج المباشر؟ أجب بعبارة: مطابق أو غير مطابق.',array['قارن القيمتين المحسوبتين.'],'مطابق'),
 (11,'اكتب استعلام بحث دقيق','programming','advanced',130,30,'استخدم معاملات البحث للعثور على ملفات PDF في نطاق محدد.','المطلوب: صياغة استعلام يعرض ملفات PDF المنشورة على example.test وتحتوي عبارتها على security policy. أرسل استعلام البحث كاملاً.',array['استخدم site: و filetype: وعلامات الاقتباس.'],'site:example.test filetype:pdf "security policy"')
)
insert into public.challenges(title,category,difficulty,points,duration_minutes,description,instructions,hints,status,sequence_no,weekly_release,published_at)
select title,category,difficulty,points,duration_minutes,description,instructions,hints,'draft',sequence_no,true,null
from seed s where not exists(select 1 from public.challenges c where c.sequence_no=s.sequence_no);
insert into private.challenge_answer_keys(challenge_id,answer_hash)
select c.id,encode(extensions.digest(lower(trim(v.answer)),'sha256'),'hex')
from public.challenges c join (values (7,'CNAME'),(8,'10:03'),(9,'docs.example.test'),(10,'مطابق'),(11,'site:example.test filetype:pdf "security policy"')) as v(sequence_no,answer) on v.sequence_no=c.sequence_no
on conflict(challenge_id) do nothing;
