import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Clock3, Compass, FileSearch, Globe2, GraduationCap, Layers3, Search, ShieldCheck, Target } from "lucide-react";

const lessons=[
 {title:"مدخل إلى OSINT والمنهج الاستخباراتي",time:"25 دقيقة",goal:"فهم دورة جمع المعلومات وتحويل السؤال إلى فرضيات قابلة للاختبار",sections:[
  ["ما هو OSINT؟","هو جمع وتحليل معلومات متاحة علنًا من مصادر مفتوحة، ثم ربطها وتقييمها لإنتاج استنتاج قابل للتفسير. قيمة العمل ليست في كثرة الروابط، بل في جودة السؤال، موثوقية المصدر، وسلامة الاستنتاج."],
  ["دورة العمل","ابدأ بتحديد متطلبات المعلومات (PIR)، ثم التخطيط، الجمع، التحقق، التحليل، وأخيرًا كتابة المنتج الاستخباراتي. سجّل في كل مرحلة ما تعرفه وما لا تعرفه وما يحتاج إلى تحقق."],
  ["صياغة السؤال","حوّل السؤال العام إلى أسئلة فرعية: ما الكيان؟ ما النطاق الزمني؟ ما نوع المعلومة المطلوبة؟ ما المصادر المتاحة؟ وما معيار اعتبار المعلومة مؤكدة؟"],
  ["فرضيات ومؤشرات","اكتب فرضيتين أو أكثر، وحدد المؤشرات التي تدعم أو تضعف كل فرضية. لا تبدأ بالنتيجة ثم تبحث عما يؤيدها."]
 ],exercise:"اكتب متطلبات معلومات من خمسة أسئلة لدراسة شركة تقنية عامة: نشاطها، منتجاتها، حضورها الرقمي، إعلاناتها، وتغيراتها المنشورة خلال آخر سنة."},
 {title:"التخطيط وبناء خريطة المصادر",time:"30 دقيقة",goal:"إنشاء خطة جمع منظمة تمنع تكرار البحث وفقدان المصدر",sections:[
  ["سجل الكيانات","أنشئ سجلًا للكيانات العامة ذات الصلة: اسم الشركة، أسماء المنتجات، النطاقات الرسمية، الحسابات الرسمية المعلنة، المعرّفات العامة، والمصادر المرجعية."],
  ["مصفوفة المصادر","قسّم المصادر إلى أولية (موقع الشركة، وثائقها، سجلات رسمية)، ثانوية (تقارير صحفية موثوقة)، وتقنية عامة (DNS وبيانات الشهادات وسجلات النطاقات العامة)."],
  ["خطة البحث","لكل سؤال حدد مصدرين مستقلين على الأقل، وكلمات بحث أساسية ومرادفاتها، والفترة الزمنية، وطريقة حفظ الرابط وتاريخ الاطلاع."],
  ["إدارة الفجوات","ضع علامة: مؤكد، مرجح، غير محسوم، أو متعارض. إذا لم تجد معلومة، سجّل فجوة بحث بدل ملئها بالتخمين."]
 ],exercise:"أنشئ جدولًا من 8 أسطر يربط سؤالًا استخباراتيًا بمصدر أولي ومصدر مستقل ودرجة ثقة."},
 {title:"البحث المتقدم ومحركات البحث",time:"35 دقيقة",goal:"استخدام البحث المنظم لاكتشاف وثائق ومراجع عامة ذات صلة",sections:[
  ["تقنيات الاستعلام","استخدم علامات الاقتباس للعبارات الدقيقة، وعمليات AND/OR والاستبعاد، وتقييد النتائج بموقع أو نوع ملف أو فترة زمنية. مثال: site:example.com filetype:pdf security policy."],
  ["بناء الاستعلام","ابدأ بمصطلح واسع، ثم أضف اسم المنتج أو المجال أو نوع الوثيقة. جرّب المرادفات بالعربية والإنجليزية، وسجّل الاستعلام الذي أنتج النتيجة."],
  ["البحث في الوثائق","ابحث عن التقارير السنوية، صفحات الدعم، بيانات الخصوصية، إعلانات التوظيف، وثائق المطورين، وصفحات الحالة العامة. افحص تاريخ النشر وإصدار الوثيقة."],
  ["تقييم النتائج","ترتيب محرك البحث ليس مقياسًا للمصداقية. افتح المصدر الأصلي، اقرأ السياق، وتحقق من أن المقتطف لا يقتطع العبارة من معنى مختلف."]
 ],exercise:"ابنِ 6 استعلامات للعثور على وثائق عامة لشركة افتراضية: تقرير سنوي، سياسة خصوصية، وثائق API، صفحة حالة، إعلان توظيف، وخبر رسمي."},
 {title:"النطاقات وDNS والبنية الرقمية العامة",time:"40 دقيقة",goal:"فهم سجلات النطاقات والبنية المنشورة للعامة دون إجراء فحوص نشطة",sections:[
  ["مفاهيم DNS","تعرف على A وAAAA وCNAME وMX وNS وTXT وSOA، وما الذي يمكن استنتاجه من كل سجل وما الذي لا يمكن استنتاجه."],
  ["WHOIS وRDAP","اقرأ بيانات التسجيل العامة مثل المسجل وتواريخ الإنشاء والتحديث وخوادم الأسماء، مع الانتباه إلى خدمات الخصوصية والبيانات المحجوبة."],
  ["الشهادات العامة","تساعد سجلات Certificate Transparency على معرفة أسماء النطاقات التي ظهرت في شهادات TLS العامة. ظهور اسم في سجل لا يعني أن الخدمة متاحة أو أن هناك ثغرة."],
  ["الاستضافة وCDN","قد تشير سجلات DNS إلى مزود CDN أو خدمة بريد أو منصة استضافة. اعتبرها قرائن أولية لا إثباتًا لموقع الخادم الفعلي."]
 ],exercise:"حلل نطاقًا تدريبيًا مملوكًا للمقرر، واستخرج سجلات DNS العامة، ثم اكتب ثلاثة استنتاجات واثنين من القيود."},
 {title:"تحليل المواقع والمنتجات والوثائق",time:"35 دقيقة",goal:"بناء صورة عن النشاط الرقمي من محتوى منشور رسميًا",sections:[
  ["بنية الموقع","راجع صفحات المنتجات، مركز المساعدة، صفحات المطورين، شروط الاستخدام، وسياسة الخصوصية. دوّن أسماء الخدمات والتكاملات التي تعلنها الجهة."],
  ["البيانات الوصفية","افحص خصائص الوثائق المنشورة مثل العنوان والمؤلف وتاريخ الإنشاء وإصدار الملف. قارن البيانات الوصفية مع النص الظاهر ولا تعتمد على حقل منفرد."],
  ["التغير عبر الزمن","استخدم أرشيفات الويب العامة لمقارنة نسخ الصفحات وتحديد التغيرات في أسماء المنتجات أو السياسات أو الإعلانات."],
  ["الصور والملفات","استخدم بيانات EXIF أو خصائص PDF فقط لفهم أصل الملف المنشور وسياقه. افصل بين ما يظهر في الملف وما تستنتجه منه."]
 ],exercise:"قارن نسختين مؤرختين من صفحة منتج عامة، واستخرج التغييرات مع روابط النسختين وتاريخ كل نسخة."},
 {title:"المصادر الاجتماعية والإعلامية المفتوحة",time:"35 دقيقة",goal:"تحليل الإعلانات العامة والتصريحات المنشورة وربطها بالسياق",sections:[
  ["الحسابات الرسمية","اعتمد الحسابات التي تربطها الجهة بنفسها من موقعها الرسمي أو بياناتها المنشورة. سجل تاريخ المنشور والرابط والنص الأصلي."],
  ["التحقق من الصور والفيديو","استخدم البحث العكسي عن الصور، وفحص الإطارات الرئيسية، ومقارنة الطقس واللافتات والتواريخ الظاهرة عندما تكون ذات صلة بالحدث المنشور."],
  ["الخط الزمني الإعلامي","رتب البيانات الصحفية والمنشورات والإعلانات حسب الوقت. ميّز بين تاريخ الحدث وتاريخ نشر الخبر وتاريخ إعادة نشره."],
  ["تحليل الخطاب","افصل بين التصريح المباشر والتفسير. استشهد بجملة قصيرة وسياقها، ولا تنسب نية أو موقفًا لم يصرح به المصدر."]
 ],exercise:"أنشئ خطًا زمنيًا من 6 منشورات رسمية لشركة افتراضية، ثم لخّص التحول في رسائلها خلال شهر."},
 {title:"التحقق والربط والتحليل",time:"40 دقيقة",goal:"اختبار موثوقية المعلومة وتجنب الاستنتاجات المتسرعة",sections:[
  ["تقييم المصدر","قيّم أصالة المصدر، قربه من الحدث، سجل دقته، وتوفر أدلة مستقلة. المصدر الأولي مهم لكنه قد يكون ناقصًا أو منحازًا."],
  ["التثليث","ابحث عن تأكيد مستقل من مصدر مختلف. نسخ الخبر نفسه في عشر مواقع لا يعد عشرة مصادر مستقلة إذا كانت كلها تنقل عن بيان واحد."],
  ["تحليل الروابط","اربط الكيانات عبر أدلة قابلة للتوثيق: نطاق رسمي مرتبط بموقع رسمي، منتج مذكور في وثائق، أو إعلان صادر عن حساب موثق ذاتيًا."],
  ["الثقة والبدائل","اكتب مستوى الثقة مع السبب، واذكر التفسير البديل الأقوى. لا تحول الارتباط الزمني أو التشابه إلى علاقة سببية."]
 ],exercise:"قدّم استنتاجين عن حالة تدريبية، ولكل استنتاج دليلين مستقلين، ومعلومة معاكسة، ومستوى ثقة مبرر."},
 {title:"كتابة التقرير الاستخباراتي والمشروع النهائي",time:"45 دقيقة",goal:"إنتاج تقرير مختصر قابل للمراجعة وإعادة التنفيذ",sections:[
  ["ملخص تنفيذي","ابدأ بأهم ثلاث نتائج، وما تعنيه لصاحب السؤال، وما الذي لا يزال غير محسوم."],
  ["منهجية ومصادر","اشرح نطاق البحث والفترة الزمنية والمصادر والاستعلامات العامة وتاريخ الاطلاع. أرفق روابط أصلية بدل الاكتفاء بأسماء المواقع."],
  ["النتائج والأدلة","اعرض كل نتيجة مع الدليل، المصدر، التاريخ، درجة الثقة، والقيود. افصل الملاحظة عن التحليل."],
  ["الملاحق","أضف سجل المصادر، خطًا زمنيًا، قاموس مصطلحات، وجدول الفجوات. اجعل التقرير قابلًا لأن يعيد محلل آخر خطواته."]
 ],exercise:"أنجز تقريرًا من صفحتين عن شركة افتراضية باستخدام معلومات عامة منشورة: نطاق العمل، خريطة مصادر، 5 نتائج موثقة، خط زمني، تقييم ثقة، وفجوات بحث."]
];

export default function ZeroDayCourses(){
 const [active,setActive]=useState(0);
 const [completed,setCompleted]=useState<number[]>([]);
 const [userId,setUserId]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const [progressMessage,setProgressMessage]=useState("");
 useEffect(()=>{let alive=true;(async()=>{const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!alive||!user)return;setUserId(user.id);const {data}=await db.from("zero_day_course_progress").select("completed_lessons").eq("user_id",user.id).eq("course_slug","osint-intelligence").maybeSingle();if(alive&&data?.completed_lessons)setCompleted(data.completed_lessons as number[]);})();return()=>{alive=false;};},[]);
 const lesson=lessons[active];
 const toggleComplete=async()=>{if(!userId){setProgressMessage("سجّل الدخول لحفظ تقدمك.");return;}const next=completed.includes(active)?completed.filter(x=>x!==active):[...completed,active];setSaving(true);setProgressMessage("");const {error}=await getSupabase().from("zero_day_course_progress").upsert({user_id:userId,course_slug:"osint-intelligence",completed_lessons:next,updated_at:new Date().toISOString()},{onConflict:"user_id,course_slug"});if(error)setProgressMessage("تعذر حفظ التقدم: "+error.message);else{setCompleted(next);setProgressMessage("تم حفظ تقدمك.");}setSaving(false);};
 return <main className="zd-courses" dir="rtl">
  <header className="zd-courses-top"><Link className="brand" to="/home">ZERO DAY</Link><nav><Link to="/academy">الأكاديمية</Link><Link to="/challenges">التحديات</Link></nav><Link className="ghost-btn small" to="/home"><ArrowRight size={15}/> العودة</Link></header>
  <section className="zd-course-hero panel"><div><span className="eyebrow">ZERO DAY · INTELLIGENCE TRAINING</span><h1>دورات <span>ZERO DAY</span></h1><p>مسارات تدريبية متدرجة تجمع بين المعرفة النظرية، منهجية البحث، التحليل، والتطبيق العملي.</p><div className="zd-course-tags"><span><GraduationCap size={15}/> دورة احترافية</span><span><Layers3 size={15}/> 8 وحدات تعليمية</span><span><Clock3 size={15}/> 5 ساعات تقريبًا</span></div></div><div className="zd-course-mark"><Compass size={52}/><b>OSINT</b><small>INTELLIGENCE CYCLE</small></div></section>
  <section className="zd-course-overview panel"><div><span className="eyebrow">FEATURED COURSE</span><h2>جمع المعلومات بالطريقة الاستخباراتية (OSINT)</h2><p>من تحديد متطلبات المعلومات وبناء خطة جمع، إلى البحث المتقدم وتحليل النطاقات والمصادر المفتوحة والتحقق من النتائج وكتابة التقرير.</p></div><div className="zd-course-progress"><strong>{completed.length} / {lessons.length}</strong><span>دروس مكتملة</span><div><i style={{width:(completed.length/lessons.length*100)+"%"}}/></div></div></section>
  <div className="zd-course-layout"><aside className="panel zd-course-sidebar"><div className="zd-course-sidebar-title"><BookOpen size={18}/> محتويات الدورة</div>{lessons.map((item,index)=><button key={item.title} className={active===index?"active":""} onClick={()=>setActive(index)}><span className="zd-lesson-index">{completed.includes(index)?<CheckCircle2 size={16}/>:String(index+1).padStart(2,"0")}</span><span>{item.title}<small>{item.time}</small></span><ChevronDown size={15}/></button>)}</aside>
   <article className="panel zd-course-lesson"><div className="zd-lesson-kicker"><span>الوحدة {active+1} من {lessons.length}</span><span><Clock3 size={14}/>{lesson.time}</span></div><h2>{lesson.title}</h2><div className="zd-lesson-goal"><Target size={18}/><span><b>هدف الوحدة:</b> {lesson.goal}</span></div>{lesson.sections.map(([heading,body])=><section className="zd-lesson-section" key={heading}><h3>{heading}</h3><p>{body}</p></section>)}<div className="zd-lesson-exercise"><div><FileSearch size={20}/><b>تطبيق عملي</b></div><p>{lesson.exercise}</p></div><div className="zd-lesson-actions"><button className="ghost-btn" onClick={()=>setActive(v=>Math.max(0,v-1))} disabled={active===0}>الدرس السابق</button><button className="primary-btn" onClick={toggleComplete}>{saving?"جارٍ الحفظ...":completed.includes(active)?"إلغاء إكمال الدرس":"تحديد الدرس كمكتمل"}</button><button className="ghost-btn" onClick={()=>setActive(v=>Math.min(lessons.length-1,v+1))} disabled={active===lessons.length-1}>الدرس التالي</button></div>{progressMessage&&<p className="muted tiny">{progressMessage}</p>}</article>
  </div>
  <footer className="zd-courses-footer"><ShieldCheck size={16}/> مشروع التخرج: تقرير استخباراتي مفتوح المصادر موثق بالمراجع، يتضمن أسئلة البحث والمنهجية والأدلة والتحليل ومستوى الثقة.</footer>
 </main>;
}
