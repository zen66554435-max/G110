import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Wrench, ArrowRight, ArrowLeft, ShieldAlert, Copy, Check } from "lucide-react";
type Tool={name:string;category:string;purpose:string;install:string;run:string;note?:string};
const catalog:Tool[]=[
{name:"Nmap",category:"فحص الشبكات",purpose:"اكتشاف الخدمات المفتوحة على جهازك أو مختبرك المحلي.",install:"sudo apt install nmap",run:"nmap -sV 127.0.0.1",note:"افحص فقط الأجهزة والشبكات التي تملكها أو لديك تصريح واضح لفحصها."},
{name:"Wireshark",category:"تحليل الشبكات",purpose:"التقاط وتحليل حركة الشبكة لتشخيص الاتصالات.",install:"sudo apt install wireshark",run:"wireshark",note:"حلّل حركة شبكتك أو مختبرك فقط."},
{name:"tcpdump",category:"تحليل الشبكات",purpose:"عرض حزم الشبكة من الطرفية وحفظها للتحليل.",install:"sudo apt install tcpdump",run:"sudo tcpdump -i lo -nn",note:"الأمر مضبوط على loopback المحلي."},
{name:"Burp Suite Community",category:"أمن تطبيقات الويب",purpose:"اعتراض طلبات HTTP وتحليلها يدوياً في تطبيق تملكه.",install:"نزّل Community Edition من portswigger.net/burp/communitydownload",run:"شغّل Burp Suite ثم افتح Proxy → Open browser"},
{name:"OWASP ZAP",category:"أمن تطبيقات الويب",purpose:"فحص مبدئي لتطبيق ويب محلي بحثاً عن إعدادات غير آمنة.",install:"نزّل ZAP من zaproxy.org/download/",run:"zaproxy",note:"ابدأ بتطبيق تدريبي محلي؛ لا تفحص مواقع الآخرين."},
{name:"curl",category:"أدوات الويب",purpose:"إرسال طلبات HTTP وفحص استجابة خادمك.",install:"sudo apt install curl",run:"curl -I http://127.0.0.1:3000"},
{name:"HTTPie",category:"أدوات الويب",purpose:"عميل HTTP واضح لتجربة واجهات API.",install:"sudo apt install httpie",run:"http GET http://127.0.0.1:3000"},
{name:"dig",category:"DNS والشبكات",purpose:"الاستعلام عن سجلات DNS.",install:"sudo apt install dnsutils",run:"dig example.com A"},
{name:"WHOIS",category:"DNS والشبكات",purpose:"عرض بيانات تسجيل النطاقات العامة.",install:"sudo apt install whois",run:"whois example.com"},
{name:"Traceroute",category:"DNS والشبكات",purpose:"معرفة مسار الاتصال وتشخيص التأخير.",install:"sudo apt install traceroute",run:"traceroute 1.1.1.1"},
{name:"OpenSSL",category:"التشفير والشهادات",purpose:"فحص شهادة TLS لخادمك.",install:"sudo apt install openssl",run:"openssl s_client -connect example.com:443 -servername example.com"},
{name:"testssl.sh",category:"التشفير والشهادات",purpose:"مراجعة إعدادات TLS لخادم تملكه.",install:"git clone https://github.com/testssl/testssl.sh.git",run:"./testssl.sh/testssl.sh https://your-domain.example",note:"استبدل النطاق بنطاقك أو مختبرك المصرّح به."},
{name:"Lynis",category:"تقوية Linux",purpose:"تدقيق إعدادات أمان نظام Linux واقتراح تحسينات.",install:"sudo apt install lynis",run:"sudo lynis audit system"},
{name:"UFW",category:"تقوية Linux",purpose:"عرض حالة جدار الحماية وإدارته.",install:"sudo apt install ufw",run:"sudo ufw status verbose"},
{name:"Fail2ban",category:"تقوية Linux",purpose:"تقليل محاولات الدخول المتكررة عبر الحظر وفق سجلات النظام.",install:"sudo apt install fail2ban",run:"sudo fail2ban-client status"},
{name:"ClamAV",category:"فحص الملفات",purpose:"فحص ملفاتك محلياً بحثاً عن برمجيات خبيثة معروفة.",install:"sudo apt install clamav",run:"sudo freshclam && clamscan -r --infected ~/Downloads"},
{name:"ExifTool",category:"التحليل الجنائي الرقمي",purpose:"استخراج البيانات الوصفية من ملف تملكه.",install:"sudo apt install libimage-exiftool-perl",run:"exiftool sample.jpg"},
{name:"sha256sum",category:"التحليل الجنائي الرقمي",purpose:"حساب بصمة SHA-256 للتحقق من سلامة ملف.",install:"يأتي غالباً مع coreutils",run:"sha256sum ./sample-file"},
{name:"strings",category:"التحليل الجنائي الرقمي",purpose:"استخراج السلاسل النصية المقروءة من ملف.",install:"sudo apt install binutils",run:"strings -n 8 ./sample-file | head -n 40"},
{name:"YARA",category:"التحليل الجنائي الرقمي",purpose:"مطابقة ملف عينة مع قواعد كشف محلية.",install:"sudo apt install yara",run:"yara ./rules.yar ./sample-file"},
{name:"Git",category:"تطوير وأتمتة",purpose:"إدارة إصدارات الأكواد ومراجعة التغييرات.",install:"sudo apt install git",run:"git status"},
{name:"Docker",category:"تطوير وأتمتة",purpose:"تشغيل خدمات ومختبرات معزولة داخل حاويات.",install:"ثبّت Docker Engine من docs.docker.com/engine/install/",run:"docker ps"},
{name:"jq",category:"تطوير وأتمتة",purpose:"قراءة وتصفية JSON من الطرفية.",install:"sudo apt install jq",run:"curl -s https://api.github.com/repos/OWASP/Top10 | jq '.name, .html_url'"}
];
const categories=["الكل",...Array.from(new Set(catalog.map(t=>t.category)))];
export default function Tools(){
 const [query,setQuery]=useState("");const [category,setCategory]=useState("الكل");const [copied,setCopied]=useState("");
 const filtered=useMemo(()=>catalog.filter(t=>(category==="الكل"||category===t.category)&&[t.name,t.category,t.purpose].join(" ").toLowerCase().includes(query.toLowerCase())),[query,category]);
 async function copy(value:string,key:string){try{await navigator.clipboard.writeText(value);setCopied(key);window.setTimeout(()=>setCopied(""),1600);}catch{setCopied("تعذر النسخ؛ انسخ الأمر يدوياً.");}}
 return <main className="tools-page" dir="rtl">
 <header className="tools-header"><div><Link to="/home" className="tools-back"><ArrowRight size={16}/> العودة للمنتدى</Link><p className="eyebrow">ZERO DAY · TOOLBOX</p><h1><Wrench size={24}/> قسم الأدوات</h1><p>دليل أدوات الأمن السيبراني والشبكات والتطوير، مع أوامر التثبيت والتشغيل.</p></div><div className="tools-count">{filtered.length} أداة</div></header>
 <section className="tools-notice panel"><strong><ShieldAlert size={17}/> الاستخدام المسؤول</strong><p>الأوامر للتعلّم والإدارة الدفاعية واختبار أجهزتك ومختبراتك فقط. لا تفحص أو تعترض أو تحلل أنظمة لا تملكها أو ليس لديك تصريح واضح لاختبارها.</p></section>
 <section className="tools-controls panel"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن أداة أو وظيفة..." aria-label="البحث عن أداة"/><div className="tools-categories">{categories.map(item=><button key={item} className={category===item?"active":""} onClick={()=>setCategory(item)}>{item}</button>)}</div></section>
 <section className="tools-grid">{filtered.map((tool,index)=><article className="tool-card panel" key={tool.name}><div className="tool-card-head"><span className="tool-index">{String(index+1).padStart(2,"0")}</span><span className="tool-category">{tool.category}</span></div><h2>{tool.name}</h2><p>{tool.purpose}</p><label>التثبيت</label><div className="tool-command"><code>{tool.install}</code><button onClick={()=>void copy(tool.install,"i"+index)} aria-label="نسخ أمر التثبيت"><Copy size={15}/></button></div><label>التشغيل</label><div className="tool-command"><code>{tool.run}</code><button onClick={()=>void copy(tool.run,"r"+index)} aria-label="نسخ أمر التشغيل"><Copy size={15}/></button></div>{(copied==="i"+index||copied==="r"+index)&&<small className="tool-copied"><Check size={14}/> تم نسخ الأمر</small>}{tool.note&&<small className="tool-note">{tool.note}</small>}</article>)}</section>
 {filtered.length===0&&<div className="panel tools-empty">ما لقينا أداة تطابق بحثك.</div>}<footer className="tools-footer">قائمة إرشادية — تختلف أوامر التثبيت حسب نظام التشغيل والتوزيعة وإصدار الأداة.</footer></main>;
}