import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

type CaseItem = {
  slug:string; title:string; category:string; level:string; price:number; summary:string;
  story:string; objective:string; evidence:{label:string;value:string;explain:string}[];
  question:string; choices:string[]; answer:number; explanation:string; lesson:string;
};

const CASES:CaseItem[] = [
  {slug:"phishing-mail",title:"الرسالة التي سرقت الحساب",category:"تصيّد احتيالي",level:"مبتدئ",price:0,summary:"موظف استلم رسالة عاجلة تطلب تحديث كلمة المرور.",story:"وصلت إلى موظف في شركة تقنية رسالة تبدو كأنها من فريق الدعم. بعد فتح الرابط ظهرت صفحة تسجيل دخول مشابهة للبوابة الرسمية. بعد دقائق ظهرت محاولة دخول غير مألوفة.",objective:"حدد علامة التصيّد الأولى، ثم اختر الإجراء الصحيح لحماية الحساب.",evidence:[{label:"عنوان المرسل",value:"support@zero-day-secure.example",explain:"النطاق لا يطابق النطاق الرسمي للشركة."},{label:"الرابط",value:"https://zero-day-login.example/verify",explain:"اسم النطاق مختلف عن البوابة الأصلية."},{label:"نص الرسالة",value:"سيتم إيقاف حسابك خلال 15 دقيقة، حدّث كلمة المرور فوراً.",explain:"الاستعجال والتهديد بإيقاف الحساب أسلوب ضغط شائع."}],question:"ما أقوى مؤشر على أن الرسالة تصيّد؟",choices:["وجود شعار الشركة","اختلاف نطاق المرسل والرابط مع الضغط الزمني","وصول الرسالة في الصباح"],answer:1,explanation:"النطاق غير المطابق مع التهديد والاستعجال مؤشرات قوية. الشعار وحده يمكن نسخه بسهولة.",lesson:"تحقق من النطاق الكامل للمرسل والرابط، ولا تدخل بياناتك عبر رابط وصل برسالة. افتح الموقع الرسمي يدوياً وبلّغ فريق الأمن."},
  {slug:"account-takeover",title:"دخول من جهاز مجهول",category:"تحليل سجلات",level:"مبتدئ",price:0,summary:"سجل الدخول يعرض جلسة من جهاز لم يتعرف عليه صاحب الحساب.",story:"أبلغ مستخدم أن حسابه أرسل رسائل لم يكتبها. سجل التدقيق يعرض دخولاً ناجحاً من متصفح جديد، ثم تغيّر البريد الاحتياطي.",objective:"رتّب الاستجابة الأولية وحدد الإجراء الذي يوقف استمرار الوصول.",evidence:[{label:"سجل الدخول",value:"02:14 — نجاح من جهاز جديد",explain:"الدخول غير المعتاد يحتاج تحققاً مع المستخدم."},{label:"تغيير الإعدادات",value:"02:17 — تعديل البريد الاحتياطي",explain:"تغيير وسيلة الاسترداد قد يثبت سيطرة المهاجم."},{label:"نشاط الحساب",value:"02:19 — إرسال رسائل جماعية",explain:"نشاط لم ينفذه صاحب الحساب بحسب البلاغ."}],question:"ما أول إجراء احتواء مناسب؟",choices:["حذف كل السجلات","إنهاء الجلسات النشطة وإعادة ضبط بيانات الدخول عبر قناة موثوقة","تجاهل التنبيه"],answer:1,explanation:"إنهاء الجلسات وإعادة تأمين الحساب يحدّ من استمرار الوصول، مع حفظ السجلات للتحقيق.",lesson:"احفظ سجلات الدخول، ألغِ الجلسات والرموز النشطة، أعد ضبط كلمة المرور وفعّل MFA، ثم راجع قواعد التحويل والتطبيقات المتصلة."},
  {slug:"suspicious-link",title:"الرابط المختصر الغامض",category:"تحليل روابط",level:"مبتدئ",price:0,summary:"رابط مختصر في رسالة دعم فني يقود إلى وجهة غير متوقعة.",story:"أرسل أحد الموظفين رابطاً مختصراً مدعياً أنه صفحة توثيق. قبل فتحه، طلب منك فريق الدعم فحصه وتحديد المخاطر دون زيارة الوجهة مباشرة.",objective:"استنتج لماذا يجب فحص سلسلة التحويلات ومعلومات النطاق قبل فتح الرابط.",evidence:[{label:"الرابط الظاهر",value:"https://short.example/a8K2",explain:"الرابط المختصر يخفي الوجهة النهائية."},{label:"نتيجة فحص آمن",value:"تحويل إلى auth-check.example",explain:"النطاق النهائي لا يتبع مزود الخدمة المعروف."},{label:"سياق الرسالة",value:"أدخل كلمة المرور لتأكيد التذكرة",explain:"طلب كلمة مرور خارج بوابة الخدمة علامة خطر."}],question:"ما التصرف الأكثر أماناً؟",choices:["فتح الرابط على جهاز العمل","فحص الوجهة عبر خدمة تحليل آمنة وعدم إدخال بيانات","إرسال الرابط لجميع الزملاء"],answer:1,explanation:"لا تفتح الرابط المشبوه على جهاز العمل. افحصه في أدوات آمنة مع تجنب إرسال روابط تحتوي رموزاً أو بيانات خاصة.",lesson:"الرابط المختصر ليس دليلاً على الضرر، لكنه يخفي الوجهة. افحص النطاق النهائي والسياق وسمعة الرابط دون كشف بيانات حساسة."},
  {slug:"weak-password",title:"كلمة المرور المعاد استخدامها",category:"أمن الحسابات",level:"مبتدئ",price:0,summary:"تنبيه عن بيانات اعتماد ظهرت ضمن تسريب خارجي.",story:"وصل تنبيه إلى مسؤول الحسابات بأن عنوان بريد العمل ظهر في مجموعة بيانات مسرّبة من خدمة أخرى. لا يوجد دليل حتى الآن على اختراق نظام الشركة.",objective:"فرّق بين ظهور بيانات الاعتماد في تسريب وبين إثبات اختراق الشبكة.",evidence:[{label:"مصدر التنبيه",value:"تسريب لخدمة خارجية",explain:"المصدر لا يثبت وحده حدوث اختراق داخل الشركة."},{label:"حالة المصادقة",value:"لا توجد جلسات مشبوهة مؤكدة",explain:"يجب مواصلة التحقق ومراجعة السجلات."},{label:"سياسة كلمات المرور",value:"السماح بإعادة الاستخدام سابقاً",explain:"إعادة الاستخدام تزيد أثر التسريبات."}],question:"ما الإجراء الأفضل؟",choices:["اعتبار كل خوادم الشركة مخترقة فوراً","تغيير كلمة المرور المتأثرة، تفعيل MFA، ومراجعة سجلات الدخول","نشر كلمة المرور للتأكد منها"],answer:1,explanation:"استجب للتعرض دون تضخيم الاستنتاج: غيّر كلمة المرور الفريدة، فعّل MFA، وراقب محاولات الدخول.",lesson:"استخدم كلمات مرور فريدة ومدير كلمات مرور، وفعّل MFA. لا تخلط بين مؤشر خطر وبين دليل مؤكد على اختراق داخلي."},
  {slug:"data-leak",title:"تسريب ملف العملاء",category:"تسريب بيانات",level:"متوسط",price:1200,summary:"ملف عملاء ظهر في مساحة مشاركة عامة بالخطأ.",story:"لاحظ فريق الخصوصية ملف CSV يحوي أسماء وبريد عملاء داخل رابط مشاركة عام. لا يُعرف بعد من حمّل الملف أو مدة بقائه متاحاً.",objective:"حدد خطوات الاستجابة التي تحفظ الدليل وتقلل التعرض وتساعد في تقدير النطاق.",evidence:[{label:"إعداد المشاركة",value:"Anyone with the link can view",explain:"الرابط يسمح لأي شخص يملكه بالاطلاع."},{label:"محتوى الملف",value:"أسماء + بريد إلكتروني + رقم طلب",explain:"بيانات شخصية تستلزم التعامل وفق سياسة الخصوصية."},{label:"سجل الوصول",value:"17 مشاهدة غير معروفة",explain:"المشاهدات مؤشر يحتاج ربطاً بسجلات موثوقة."}],question:"ما التسلسل الأنسب للاستجابة؟",choices:["حذف الملف فوراً دون حفظ أي معلومات","تقييد المشاركة، حفظ سجلات الوصول والنسخة الجنائية المصرح بها، ثم تحديد النطاق والإخطار حسب السياسة","اتهام أول مستخدم فتح الملف"],answer:1,explanation:"ابدأ بالاحتواء مع الحفاظ على الأدلة، ثم قيّم أنواع البيانات والمتأثرين والتزامات الإبلاغ.",lesson:"وثّق وقت الاكتشاف، مصدر الملف، إعدادات المشاركة وسجلات الوصول. قلّص الصلاحيات فوراً، واتبع خطة الاستجابة والخصوصية المعتمدة."},
  {slug:"ransomware-incident",title:"حادثة تشفير الملفات",category:"استجابة للحوادث",level:"متقدم",price:1500,summary:"عدة أجهزة تعرضت لتعذر فتح الملفات وظهور امتداد جديد.",story:"أبلغ الموظفون أن الملفات المشتركة لم تعد تفتح. ظهرت ملاحظة فدية على جهازين. فريق المراقبة لاحظ نشاطاً غير معتاد على خادم الملفات.",objective:"اختر إجراءات الاحتواء والتحقيق دون إتلاف الأدلة أو نشر العدوى.",evidence:[{label:"أجهزة متأثرة",value:"محطتان وخادم ملفات",explain:"قد يكون النطاق أوسع من الأجهزة المبلّغ عنها."},{label:"ملاحظة النظام",value:"ملفات مشفرة وطلب دفع",explain:"علامة محتملة على برمجية فدية."},{label:"اتصال الشبكة",value:"اتصالات داخلية كثيفة قبل التوقف",explain:"تحتاج مراجعة زمنية وربطها بالحسابات والأجهزة."}],question:"ما القرار الأول الأكثر أماناً؟",choices:["دفع الفدية مباشرة","عزل الأنظمة المتأثرة وفق خطة الاستجابة، وحماية النسخ الاحتياطية وحفظ الأدلة","إعادة تشغيل كل الخوادم دون توثيق"],answer:1,explanation:"الاحتواء السريع يقلل الانتشار. حافظ على الأدلة والنسخ الاحتياطية، واستعن بفريق الاستجابة والجهات المختصة.",lesson:"لا توصل وسائط النسخ الاحتياطية بالأنظمة المصابة. وثّق المؤشرات والتوقيتات، وحدد نقطة الدخول قبل الاستعادة من نسخ نظيفة."},
  {slug:"session-hijack",title:"سرقة جلسة تسجيل الدخول",category:"أمن الويب",level:"متوسط",price:1000,summary:"جلسة مستخدم استُخدمت من موقع جغرافي وجهاز غير معتاد.",story:"كلمة المرور لم تتغير، لكن سجل التطبيق يظهر استخدام رمز جلسة صالح من جهاز آخر. المستخدم يؤكد أنه لم يشارك بياناته.",objective:"افهم لماذا لا تكفي كلمة المرور وحدها لحماية جلسة نشطة.",evidence:[{label:"رمز الجلسة",value:"جلسة صالحة أعيد استخدامها",explain:"قد يتمكن المهاجم من استخدام رمز مسروق دون معرفة كلمة المرور."},{label:"سجل المتصفح",value:"إضافة متصفح غير معتمدة",explain:"قد تكون الإضافة مصدراً محتملاً للتعرض وتحتاج فحصاً."},{label:"المصادقة",value:"MFA تم قبل إنشاء الجلسة",explain:"MFA لا يمنع دائماً إساءة استخدام جلسة مسروقة."}],question:"ما الإجراء الذي يبطل الجلسات المسروقة؟",choices:["تغيير صورة الحساب","إبطال رموز الجلسات وإعادة المصادقة مع فحص الجهاز ومصدر التسريب","إخفاء سجل الدخول"],answer:1,explanation:"إبطال الجلسات والرموز يوقف إعادة استخدامها. بعد ذلك افحص الجهاز والإضافات وسجلات الوصول.",lesson:"استخدم حماية الجلسات وخصائص Secure وHttpOnly وSameSite للكوكيز، وقلل عمر الجلسة، واطلب إعادة التحقق للعمليات الحساسة."},
  {slug:"server-intrusion",title:"أثر دخول إلى الخادم",category:"تحليل سجلات",level:"متقدم",price:1300,summary:"سجل SSH يحتوي محاولات فاشلة تلتها جلسة ناجحة لحساب إداري.",story:"في خادم اختبار مملوك للشركة، لاحظ المحلل محاولات دخول متكررة من عنوان غير معتاد، ثم نجاح دخول لحساب إداري. المطلوب تحليل السجلات وتقديم تقرير دفاعي.",objective:"استخرج التسلسل الزمني وحدد ما يجب مراجعته بعد الدخول الناجح.",evidence:[{label:"المحاولات",value:"عدد كبير من حالات Failed password",explain:"قد يشير إلى تخمين كلمات مرور أو إعداد خاطئ."},{label:"الدخول",value:"Accepted publickey for admin",explain:"نجاح الدخول لا يثبت وحده أن المفتاح مشروع."},{label:"ما بعد الدخول",value:"جلسة sudo بعد دقيقتين",explain:"يجب مراجعة أوامر الإدارة وتغييرات النظام."}],question:"ما الدليل الأهم لتحديد ما حدث بعد الدخول؟",choices:["لون واجهة الخادم","سجلات المصادقة وsudo وسجل الأوامر وتغييرات الملفات","اسم جهاز المحلل"],answer:1,explanation:"اربط سجلات المصادقة ورفع الصلاحيات والأوامر وتغييرات الملفات زمنياً لتكوين خط زمني موثوق.",lesson:"احفظ نسخة من السجلات مع وقت النظام ومصدرها، تحقق من سلامتها، وراجع المفاتيح والحسابات والصلاحيات ثم أصلح سبب الدخول."},
  {slug:"fake-store-fraud",title:"المتجر الإلكتروني الوهمي",category:"احتيال إلكتروني",level:"متوسط",price:900,summary:"عملاء دفعوا مقابل أجهزة لم تصلهم، والمتجر يختفي بعد الدفع.",story:"تلقى مركز الدعم بلاغات عن متجر يعرض أسعاراً منخفضة جداً ويطلب تحويلات مباشرة. صفحة المتجر تستخدم صوراً من مواقع أخرى ولا تعرض بيانات شركة واضحة.",objective:"اجمع المؤشرات التي تساعد في توثيق الاحتيال والإبلاغ عنه بأمان.",evidence:[{label:"وسيلة الدفع",value:"تحويل إلى حساب شخصي",explain:"وسيلة الدفع لا توفر حماية مشتري كافية."},{label:"بيانات المتجر",value:"لا يوجد عنوان أو سجل تجاري واضح",explain:"غياب معلومات التاجر مؤشر يستحق التحقق."},{label:"تاريخ النطاق",value:"تم إنشاؤه حديثاً",explain:"عامل سياقي، وليس دليلاً منفرداً على الاحتيال."}],question:"ما التصرف الأنسب للمتضرر؟",choices:["مواجهة صاحب المتجر وتهديده","حفظ الإيصالات والمراسلات وروابط الصفحات والتواصل مع البنك والجهة المختصة","إرسال بيانات البطاقة مرة أخرى"],answer:1,explanation:"احفظ الأدلة الأصلية، تواصل سريعاً مع البنك أو مزود الدفع، وأبلغ الجهة المختصة. لا تشارك بيانات البطاقة أو رموز التحقق.",lesson:"تحقق من هوية التاجر ووسائل الدفع وسياسة الاسترجاع. لا تعتمد على السعر وحده، ولا ترسل OTP أو بيانات البطاقة عبر المحادثات."},
  {slug:"malicious-file",title:"المرفق الذي لا يجب فتحه",category:"تحليل ملفات",level:"متوسط",price:1100,summary:"مرفق باسم فاتورة لكن نوعه الحقيقي غير متوقع.",story:"وصل ملف باسم invoice.pdf إلى صندوق الدعم، لكن بيانات الملف تشير إلى نوع تنفيذي. المطلوب اتخاذ قرار فرز آمن دون تشغيل الملف.",objective:"استخدم بيانات النوع والبصمة ومصدر الملف لتحديد خطوات التحليل الأولية.",evidence:[{label:"الاسم",value:"invoice.pdf",explain:"الاسم والامتداد الظاهر يمكن تغييره بسهولة."},{label:"نوع الملف",value:"امتداد تنفيذي غير متوافق مع PDF",explain:"عدم التطابق يستدعي العزل والفحص."},{label:"البصمة",value:"SHA-256 مسجل في تذكرة البلاغ",explain:"يمكن استخدام البصمة للمقارنة مع مصادر استخبارات موثوقة."}],question:"ما الخطوة الصحيحة قبل أي تحليل؟",choices:["تشغيل الملف لمعرفة ما يفعله","عزل الملف وحفظ نسخة وبصمة، ثم فحصه في بيئة تحليل معزولة ومصرح بها","إرساله إلى زميل لفتحه"],answer:1,explanation:"لا تشغل الملف على جهازك. احفظه وفق إجراءات الأدلة، احسب بصمته، وافحصه داخل Sandbox معزول.",lesson:"تحقق من File Signature لا الاسم فقط، واحسب SHA-256، ولا ترفع ملفات سرية إلى خدمات عامة. التحليل الديناميكي يكون في بيئة معزولة."}
];

export default function CasesRoom(){
  const [selected,setSelected]=useState<string|null>(null);
  const [unlocked,setUnlocked]=useState<string[]>([]);
  const [wallet,setWallet]=useState<number|null>(null);
  const [choice,setChoice]=useState<number|null>(null);
  const [showAnswer,setShowAnswer]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [filter,setFilter]=useState("الكل");
  const active=CASES.find(item=>item.slug===selected)??null;
  const categories=useMemo(()=>["الكل",...Array.from(new Set(CASES.map(item=>item.category)))],[ ]);
  useEffect(()=>{void refresh();},[]);
  async function refresh(){
    const db=getSupabase();
    const [u,w]=await Promise.all([db.from("case_unlocks").select("case_slug"),db.rpc("get_store_wallet")]);
    if(!u.error)setUnlocked((u.data??[]).map((x:{case_slug:string})=>x.case_slug));
    if(!w.error)setWallet(Number(w.data??0));
  }
  async function unlock(item:CaseItem){
    setBusy(true);setMessage("");
    const {error}=await getSupabase().rpc("unlock_investigation_case",{_case_slug:item.slug});
    if(error)setMessage(error.message.includes("رصيدك غير كافٍ")?error.message:"تعذر فتح القضية: "+error.message);
    else{setMessage("تم فتح القضية بنجاح.");await refresh();}
    setBusy(false);
  }
  function openCase(item:CaseItem){
    if(item.price>0&&!unlocked.includes(item.slug))return;
    setSelected(item.slug);setChoice(null);setShowAnswer(false);setMessage("");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function submitAnswer(){
    if(!active||choice===null)return;
    setShowAnswer(true);
  }
  return <main className="cases-page" dir="rtl">
    <header className="cases-top"><Link to="/home">← العودة للمنتدى</Link><Link to="/store">متجر النقاط</Link></header>
    <section className="cases-hero panel">
      <div><span className="eyebrow">ZERO DAY • DIGITAL FORENSICS</span><h1>غرفة <b>حلّ القضايا</b></h1><p>ادخل دور المحقق الرقمي، افحص الأدلة، حلّل المؤشرات، واتخذ قرارات دفاعية في سيناريوهات إلكترونية تدريبية.</p></div>
      <div className="cases-emblem">CASE<br/><strong>ROOM</strong><small>TRAINING</small></div>
    </section>
    <div className="cases-stats">
      <div className="panel"><strong>{CASES.length}</strong><span>قضية تدريبية</span></div>
      <div className="panel"><strong>{CASES.filter(x=>x.price===0).length}</strong><span>قضايا مجانية</span></div>
      <div className="panel"><strong>{wallet===null?"—":wallet.toLocaleString("ar")}</strong><span>رصيد النقاط</span></div>
    </div>
    {message&&<div className="cases-message" role="status">{message}</div>}
    {active? <section className="cases-workspace panel">
      <div className="cases-workspace-head"><button className="case-back" onClick={()=>{setSelected(null);setShowAnswer(false);}}>← كل القضايا</button><span>{active.level} · {active.category}</span></div>
      <h2>{active.title}</h2><p className="case-story">{active.story}</p>
      <div className="case-objective"><strong>مهمتك</strong><p>{active.objective}</p></div>
      <h3>ملف الأدلة</h3><div className="case-evidence">{active.evidence.map((e,i)=><article key={i}><b>{e.label}</b><code>{e.value}</code><p>{e.explain}</p></article>)}</div>
      <div className="case-question"><h3>سؤال التحقيق</h3><p>{active.question}</p>{active.choices.map((c,i)=><label key={i} className={choice===i?"selected":""}><input type="radio" name="case-answer" checked={choice===i} onChange={()=>{setChoice(i);setShowAnswer(false);}}/>{c}</label>)}<button className="primary-btn" disabled={choice===null} onClick={submitAnswer}>اعتماد الإجابة</button></div>
      {showAnswer&&<div className={choice===active.answer?"case-result correct":"case-result incorrect"}><strong>{choice===active.answer?"إجابة صحيحة — أحسنت!":"ليست الإجابة الصحيحة"}</strong><p>{active.explanation}</p><h4>ماذا تعلمت؟</h4><p>{active.lesson}</p></div>}
    </section>:<>
      <div className="cases-controls panel"><div><h2>اختر ملف القضية</h2><p>القضايا المجانية متاحة مباشرة، والمدفوعة تُفتح مرة واحدة باستخدام نقاط المنتدى.</p></div><select value={filter} onChange={e=>setFilter(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></div>
      <section className="cases-grid">{CASES.filter(item=>filter==="الكل"||item.category===filter).map((item,index)=>{
        const isUnlocked=item.price===0||unlocked.includes(item.slug);
        return <article className="case-card panel" key={item.slug}><div className="case-card-top"><span>CASE {String(index+1).padStart(2,"0")}</span><b className={item.price===0?"free":"paid"}>{item.price===0?"مجانية":isUnlocked?"مفتوحة":item.price.toLocaleString("ar")+" نقطة"}</b></div><div className="case-icon">{["✉","◉","↗","🔐","▤","⌁","◈","⌘","▣","⌑"][CASES.indexOf(item)]}</div><h3>{item.title}</h3><p>{item.summary}</p><div className="case-meta"><span>{item.category}</span><span>{item.level}</span></div>{isUnlocked?<button className="primary-btn" onClick={()=>openCase(item)}>ابدأ التحقيق</button>:<button className="case-buy" disabled={busy} onClick={()=>void unlock(item)}>{busy?"جارٍ الفتح...":"فتح القضية بالنقاط"}</button>}</article>;
      })}</section>
    </>}
    <footer className="cases-footer">ZERO DAY • تعلّم التحقيق الرقمي بمسؤولية</footer>
  </main>;
}
