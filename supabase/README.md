# Supabase migrations

المخطط الأساسي تم تطبيقه مباشرة عبر واجهة Supabase Migration API. سجل الإصدارات المعتمد هو Migration History داخل مشروع `vkuminotiezhvwomcjiv`:

- `zero_day_core_schema`
- `zero_day_rls_hardening`
- `zero_day_conversation_membership_hardening`
- `zero_day_privilege_hardening`
- `zero_day_security_and_realtime_hardening`
- `zero_day_role_predicate_invoker`

ملف `202612050002_security_realtime_hardening.sql` و`202612050003_role_predicate_invoker.sql` يوثّقان تغييرات التقوية اللاحقة. ملف المخطط الأولي التفصيلي يجب تصديره من Migration History قبل اعتماد Supabase CLI كمصدر ترحيل وحيد. لا تعِد تشغيل تقريب يدوي للمخطط الأساسي على الإنتاج.
