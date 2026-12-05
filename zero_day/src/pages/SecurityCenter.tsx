import { useState } from "react";
import { Link } from "react-router-dom";

const topics=[
 {title:"التحقق من المدخلات",body:"تحقق من النوع والطول والصيغة على الخادم والعميل. لا تعتبر التحقق في المتصفح بديلاً عن قيود قاعدة البيانات.",items:["قواعد تحقق واضحة لكل حقل","قيود طول وقيم في قاعدة البيانات","ترميز المخرجات قبل عرضها"]},
 {title:"المصادقة والصلاحيات",body:"استخدم أقل صلاحية لازمة، وافصل أدوار الإدارة عن بيانات الملف الشخصي القابلة للتعديل.",items:["RLS مفعّل على الجداول المكشوفة","فحص الدور من قاعدة البيانات","عدم استخدام user_metadata لتحديد الصلاحيات"]},
 {title:"الملفات والتخزين",body:"افحص MIME والحجم، وقيّد مسارات الرفع حسب هوية المستخدم. لا تثق بامتداد الملف وحده.",items:["قائمة أنواع ملفات مسموحة","حدود حجم للرفع","سياسات Storage منفصلة للقراءة والكتابة"]},
 {title:"حماية الويب",body:"قلل مخاطر XSS وCSRF وتسريب الأسرار، وراجع الاعتمادات بصورة دورية.",items:["تجنب إدراج HTML غير موثوق","عدم تضمين مفاتيح الخادم في الواجهة","تحديث التبعيات ومراجعة الثغرات"]},
 {title:"الاستجابة للحوادث",body:"احتفظ بسجل تدقيق للعمليات الحساسة، وحدد طريقة الإبلاغ والاحتواء والاستعادة.",items:["سجل إداري قابل للمراجعة","قناة واضحة للإبلاغ","خطة نسخ احتياطي واستعادة"]}
];
export default function SecurityCenter(){
 const [done,setDone]=useState<string[]>([]);
 const toggle=(key:string)=>setDone(items=>items.includes(key)?items.filter(x=>x!==key):[...items,key]);
 const total=topics.reduce((n,t)=>n+t.items.length,0);
 return <main className="security-shell"><header className="directory-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">DEFENSIVE SECURITY</span><h1>مركز الأمن السيبراني</h1><p className="muted">ممارسات دفاعية لمراجعة الأنظمة التي تملكها أو لديك تصريح لاختبارها.</p></div><Link className="ghost-btn small" to="/lab">مختبر المطورين</Link></header>
 <section className="panel security-intro"><h2>قائمة مراجعة أمنية</h2><p className="muted">علّم العناصر التي تحققت منها أثناء مراجعة مشروعك. هذه القائمة إرشادية وليست فحصاً آلياً.</p><div className="security-progress"><span style={{width:`${total?done.length/total*100:0}%`}}/></div><strong>{done.length} / {total} عناصر تمت مراجعتها</strong></section>
 <div className="security-grid">{topics.map((topic,i)=><section className="panel security-topic" key={topic.title}><span className="eyebrow">SECURITY {String(i+1).padStart(2,"0")}</span><h2>{topic.title}</h2><p>{topic.body}</p><div className="security-checks">{topic.items.map(item=><label key={item}><input type="checkbox" checked={done.includes(item)} onChange={()=>toggle(item)}/><span>{item}</span></label>)}</div></section>)}</div>
 <p className="muted tiny">لا تستخدم أدوات الاختبار إلا على أنظمة تملكها أو لديك تفويض صريح لاختبارها. لا يجرى هنا أي مسح خارجي أو تنفيذ كود على الخادم.</p></main>;
}
