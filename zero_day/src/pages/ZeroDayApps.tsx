import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpLeft, Bot, BookOpen, Braces, Code2, Compass, Download, ExternalLink, Gamepad2, GraduationCap, MessageCircle, Newspaper, ShieldCheck, ShoppingBag, Sparkles, Trophy, Wrench } from "lucide-react";
import "./zero-day-apps.css";

const apps = [
  { title:"Zero App", category:"التواصل", description:"مساحة مراسلة مستقلة للتواصل الفردي والمجموعات وإدارة أرقام ZERO DAY.", icon:MessageCircle, href:"/zero-app", status:"متاح" },
  { title:"Cyber Hub", category:"الأمن السيبراني", description:"مركز المحتوى والأدوات المعرفية للأمن السيبراني الدفاعي.", icon:ShieldCheck, href:"/cyber-hub", status:"متاح" },
  { title:"أكاديمية ZERO DAY", category:"التعلّم", description:"دروس ومسارات تعليمية تقنية بخطوات واضحة وتقدّم قابل للمتابعة.", icon:GraduationCap, href:"/academy", status:"متاح" },
  { title:"دورات ZERO DAY", category:"التعلّم", description:"مسارات ودورات منظمة مع وحدات واختبارات وتتبّع الإنجاز.", icon:BookOpen, href:"/zero-day-courses", status:"متاح" },
  { title:"مكتبة الأدوات", category:"الإنتاجية", description:"استكشف الأدوات التقنية مع شرح الاستخدام وأوامر التشغيل.", icon:Wrench, href:"/tools", status:"متاح" },
  { title:"ساحة التحديات", category:"التحديات", description:"تحديات أسبوعية ومهام تقنية مع متابعة التقدم والإنجازات.", icon:Trophy, href:"/challenges", status:"متاح" },
  { title:"ZERO DAY REELS", category:"المجتمع", description:"اكتشف المقاطع والمشاركات المرئية من أعضاء المجتمع.", icon:Gamepad2, href:"/reels", status:"متاح" },
  { title:"الأخبار التقنية", category:"المعرفة", description:"تابع آخر أخبار التقنية والأمن من مصادر موثوقة.", icon:Newspaper, href:"/news", status:"متاح" },
  { title:"متجر ZERO DAY", category:"التخصيص", description:"خصص مظهر حسابك ومنشوراتك واستعرض مقتنياتك.", icon:ShoppingBag, href:"/store", status:"متاح" },
  { title:"غرفة حل القضايا", category:"المجتمع", description:"شارك في تحليل القضايا التقنية وتبادل الحلول مع الأعضاء.", icon:Compass, href:"/cases", status:"متاح" }
];
const categories=["الكل",...Array.from(new Set(apps.map(app=>app.category)))];

export default function ZeroDayApps(){
 const [active,setActive]=useState("الكل");
 const filtered=active==="الكل"?apps:apps.filter(app=>app.category===active);
 return <main className="zd-apps-page" dir="rtl">
  <header className="zd-apps-header"><Link to="/home" className="zd-apps-brand">ZERO DAY</Link><Link to="/home" className="zd-apps-back"><ArrowUpLeft size={17}/> العودة للمنتدى</Link></header>
  <section className="zd-apps-hero">
   <div><span className="zd-apps-eyebrow"><Sparkles size={15}/> ZERO DAY ECOSYSTEM</span><h1>تطبيقات <b>ZERO DAY</b></h1><p>كل أدواتك وخدماتك التقنية في مكان واحد. اختر التطبيق الذي تحتاجه وانتقل إليه مباشرة.</p><div className="zd-apps-stats"><span><strong>{apps.length}</strong> تطبيق وخدمة</span><span><i/> متصل بالمنتدى</span></div></div>
   <div className="zd-apps-orbit"><div><Code2 size={37}/><strong>ZD</strong><small>APP HUB</small></div></div>
  </section>
  <section className="zd-apps-content">
   <div className="zd-apps-section-head"><div><span>DISCOVER</span><h2>استكشف التطبيقات</h2></div><p>اختر تصنيفاً لعرض التطبيقات المرتبطة به.</p></div>
   <nav className="zd-apps-filters" aria-label="تصنيفات التطبيقات">{categories.map(category=><button type="button" key={category} className={active===category?"active":""} onClick={()=>setActive(category)}>{category}</button>)}</nav>
   <div className="zd-apps-grid">{filtered.map(app=>{const Icon=app.icon;return <article className="zd-app-card" key={app.href}><div className="zd-app-card-top"><span className="zd-app-icon"><Icon size={23}/></span><span className="zd-app-status"><i/>{app.status}</span></div><span className="zd-app-category">{app.category}</span><h3>{app.title}</h3><p>{app.description}</p><Link to={app.href} className="zd-app-open">فتح التطبيق <ExternalLink size={15}/></Link></article>})}</div>
   <div className="zd-apps-footer"><Bot size={19}/><span>منظومة ZERO DAY — تطبيقات مترابطة وتجربة موحدة.</span></div>
  </section>
 </main>;
}
