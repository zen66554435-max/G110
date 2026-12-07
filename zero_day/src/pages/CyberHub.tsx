import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bot, Globe, Maximize2, Minimize2, Wifi, WifiOff, LoaderCircle, Map, Info, RefreshCw, Send, ExternalLink } from "lucide-react";

const API = "https://zero-day-cyber-hub.zen66554435.workers.dev";
type ChatMessage = { role: "user" | "assistant"; content: string };
type Cve = { id: string; description: string; published: string; modified: string; severity: string; score: number | null; vector: string; references: string[] };
type CveResponse = { source: string; count: number; items: Cve[]; error?: string };
type MapView = "globe" | "flat";

const starter: ChatMessage[] = [{ role: "assistant", content: "مرحباً! أنا Zero Day Mentor. اسألني عن الشبكات أو Linux أو أمن الويب أو التحليل الدفاعي. أساعدك بالتعلّم والاختبار المصرّح به فقط." }];

function WorldMapArt({ globe = false }: { globe?: boolean }) {
  return <svg className={globe ? "threat-world-svg threat-world-svg-globe" : "threat-world-svg"} viewBox="0 0 1000 500" role="img" aria-label="رسم توضيحي لخريطة العالم">
    <defs><pattern id="threat-grid" width="42" height="42" patternUnits="userSpaceOnUse"><path d="M 42 0 L 0 0 0 42" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="1"/></pattern></defs>
    <rect width="1000" height="500" fill="url(#threat-grid)"/>
    <g fill="currentColor" fillOpacity=".28" stroke="#51caff" strokeOpacity=".55" strokeWidth="2" strokeLinejoin="round">
      <path d="M72 105 112 70 166 54 205 70 237 95 228 122 199 137 188 165 162 181 153 218 126 241 108 219 111 186 89 164 69 133Z"/>
      <path d="M207 244 239 257 258 292 251 333 230 374 216 420 196 397 188 358 172 324 178 286Z"/>
      <path d="M355 102 392 78 433 83 457 103 482 105 499 130 477 149 447 147 432 170 404 162 388 141 361 137Z"/>
      <path d="M420 174 462 164 502 183 522 224 510 269 485 317 460 343 438 311 426 271 405 232Z"/>
      <path d="M480 94 525 66 589 57 650 69 704 58 767 80 816 106 858 139 836 164 797 159 770 181 733 171 708 197 672 188 650 164 614 171 589 148 552 158 527 133 493 132Z"/>
      <path d="M722 224 755 210 796 223 829 250 815 281 783 290 751 272 730 251Z"/>
      <path d="M861 343 891 332 916 348 905 371 876 376 858 361Z"/>
      <path d="M300 60 319 48 337 58 330 78 309 82Z"/>
    </g>
    <g fill="none" stroke="#43bfff" strokeOpacity=".18" strokeWidth="1.5"><path d="M0 250H1000M0 125H1000M0 375H1000M250 0V500M500 0V500M750 0V500"/></g>
  </svg>;
}

export default function CyberHub() {
  const [tab, setTab] = useState<"assistant" | "intel">("assistant");
  const [messages, setMessages] = useState<ChatMessage[]>(starter);
  const [prompt, setPrompt] = useState("");
  const [asking, setAsking] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [expandedPanel, setExpandedPanel] = useState<"assistant" | null>(null);
  const [assistantStatus, setAssistantStatus] = useState<"checking" | "online" | "offline">("checking");
  const [cves, setCves] = useState<Cve[]>([]);
  const [intelLoading, setIntelLoading] = useState(false);
  const [intelError, setIntelError] = useState("");
  const [intelUpdated, setIntelUpdated] = useState("");
  const [mapView, setMapView] = useState<MapView>("globe");
  const [cveSearch, setCveSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, asking]);

  useEffect(() => {
    let active = true;
    fetch(API + "/api/assistant/health")
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "AI health check failed");
        if (active) setAssistantStatus("online");
      })
      .catch(() => { if (active) setAssistantStatus("offline"); });
    return () => { active = false; };
  }, []);

  async function askAssistant(event: FormEvent) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || asking) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setPrompt("");
    setAsking(true);
    setAssistantError("");
    try {
      const response = await fetch(API + "/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-10) })
      });
      const data = await response.json();
      if (!response.ok || !data.answer) throw new Error(data.error || "تعذر الحصول على إجابة.");
      setMessages(old => [...old, { role: "assistant", content: String(data.answer) }]);
    } catch (error) {
      setAssistantError(error instanceof Error ? error.message : "تعذر الاتصال بالمساعد.");
    } finally {
      setAsking(false);
    }
  }

  async function loadIntel() {
    setIntelLoading(true);
    setIntelError("");
    try {
      const response = await fetch(API + "/api/cves?limit=15");
      const data = await response.json() as CveResponse;
      if (!response.ok) throw new Error(data.error || "تعذر جلب الثغرات.");
      setCves(data.items || []);
      setIntelUpdated(new Date().toLocaleString("ar"));
    } catch (error) {
      setIntelError(error instanceof Error ? error.message : "تعذر الاتصال بمصدر NVD.");
    } finally {
      setIntelLoading(false);
    }
  }

  useEffect(() => { void loadIntel(); }, []);

  const severityClass = (severity: string) => {
    const value = severity.toUpperCase();
    return value === "CRITICAL" ? "critical" : value === "HIGH" ? "high" : value === "MEDIUM" ? "medium" : "low";
  };
  const filteredCves = cves.filter(cve => {
    const matchesSearch = !cveSearch || (cve.id + " " + cve.description).toLowerCase().includes(cveSearch.toLowerCase());
    return matchesSearch && (severityFilter === "ALL" || cve.severity.toUpperCase() === severityFilter);
  });

  return <main className="cyberhub-shell" dir="rtl">
    <header className="cyberhub-top">
      <Link className="brand" to="/home">ZERO DAY</Link>
      <nav><Link to="/home">المنتدى</Link><Link to="/academy">الأكاديمية</Link><Link to="/store">المتجر</Link></nav>
    </header>
    <section className="cyberhub-hero panel">
      <div><span className="eyebrow">ZERO DAY · ADVANCED SECURITY CENTER</span><h1>مركز <span>Cyber Hub</span></h1><p>مساعد تعليمي ذكي ومتابعة للثغرات الأمنية المنشورة من المصدر الرسمي NVD.</p></div>
      <div className="cyberhub-orb" aria-hidden="true">ZD<span>SECURITY</span></div>
    </section>
    <div className="cyberhub-tabs" role="tablist" aria-label="أقسام مركز الأمن السيبراني">
      <button className={tab === "assistant" ? "active" : ""} onClick={() => setTab("assistant")}><Bot size={18}/> المساعد الذكي</button>
      <button className={tab === "intel" ? "active" : ""} onClick={() => setTab("intel")}><Globe size={18}/> خريطة التهديدات العالمية</button>
    </div>

    {tab === "assistant" && <section className={`cyberhub-panel panel ${expandedPanel === "assistant" ? "cyberhub-expanded" : ""}`}>
      <div className="cyberhub-section-heading"><div><span className="eyebrow">AI CYBER MENTOR</span><h2>اسأل Zero Day Mentor</h2><p>شرح عربي للمفاهيم والأكواد والتعلم الدفاعي.</p></div><div className="cyberhub-heading-actions"><span className={`cyberhub-status ${assistantStatus}`}>{assistantStatus === "online" ? <Wifi size={15}/> : assistantStatus === "checking" ? <LoaderCircle size={15}/> : <WifiOff size={15}/>} {assistantStatus === "online" ? "المساعد متصل" : assistantStatus === "checking" ? "يفحص الاتصال..." : "المساعد غير متصل"}</span><button className="cyberhub-expand-btn" type="button" onClick={() => setExpandedPanel(expandedPanel === "assistant" ? null : "assistant")}>{expandedPanel === "assistant" ? <><Minimize2 size={16}/> تصغير</> : <><Maximize2 size={16}/> تكبير</>}</button></div></div>
      <div className="cyberhub-chat">
        {messages.map((message, index) => <div key={index} className={"cyberhub-message " + message.role}><b>{message.role === "assistant" ? "ZERO DAY MENTOR" : "أنت"}</b><p>{message.content}</p></div>)}
        {asking && <div className="cyberhub-message assistant"><b>ZERO DAY MENTOR</b><p>يفكر الآن...</p></div>}
        <div ref={chatEnd}/>
      </div>
      {assistantError && <p className="cyberhub-error" role="alert">{assistantError}</p>}
      <form className="cyberhub-chat-form" onSubmit={askAssistant}>
        <textarea value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="مثلاً: اشرح لي الفرق بين XSS وCSRF..." rows={2} maxLength={3000}/>
        <button className="primary-btn" type="submit" disabled={asking || !prompt.trim()}>{asking ? "جارٍ الإرسال..." : <><Send size={16}/> إرسال السؤال</>}</button>
      </form>
      <small className="muted">لا ترسل كلمات مرور أو مفاتيح API أو بيانات شخصية. المساعد مخصص للتعلم والاختبار المصرّح به.</small>
    </section>}

    {tab === "intel" && <section className="cyberhub-panel panel">
      <div className="cyberhub-section-heading"><div><span className="eyebrow">GLOBAL THREAT INTELLIGENCE</span><h2>خريطة التهديدات العالمية</h2><p>استكشف المشهد العالمي، وانتقل بين الكرة الأرضية والخريطة المسطحة، وتابع أحدث الثغرات المنشورة.</p></div><button className="ghost-btn" type="button" onClick={() => void loadIntel()} disabled={intelLoading}>{intelLoading ? "جارٍ التحديث..." : <><RefreshCw size={16}/> تحديث البيانات</>}</button></div>
      <div className="threat-map-toolbar">
        <div className="threat-map-switch" role="group" aria-label="طريقة عرض الخريطة">
          <button type="button" className={mapView === "globe" ? "active" : ""} onClick={() => setMapView("globe")}><Globe size={16}/> الكرة الأرضية 3D</button>
          <button type="button" className={mapView === "flat" ? "active" : ""} onClick={() => setMapView("flat")}><Map size={16}/> الخريطة المسطحة</button>
        </div>
        <span className="threat-map-live"><i/> مصدر البيانات: NVD / NIST</span>
      </div>
      <div className={`threat-map-stage ${mapView === "globe" ? "is-globe" : "is-flat"}`}>
        {mapView === "globe" ? <div className="threat-globe"><div className="threat-globe-inner"><WorldMapArt globe/><span className="threat-globe-scan"/></div><div className="threat-globe-orbit orbit-one"/><div className="threat-globe-orbit orbit-two"/></div> : <div className="threat-flat-map"><WorldMapArt/><div className="threat-map-corner">WORLD VIEW · ZERO DAY</div></div>}
        <div className="threat-map-caption"><strong>{mapView === "globe" ? "GLOBAL SPHERE" : "GLOBAL MAP"}</strong><span>عرض جغرافي توضيحي · لا تُعرض مواقع هجمات غير مؤكدة</span></div>
      </div>
      <div className="threat-map-integrity"><span><Info size={16}/></span><p><strong>شفافية تحديد المواقع:</strong> مصدر NVD ينشر بيانات الثغرات ودرجات الخطورة، لكنه لا يحدد دولة وقوع الهجوم. لذلك لا نضع نقاطاً جغرافية مضللة. ستظهر المواقع فقط عند ربط مصدر موثوق يقدم بيانات جغرافية صريحة.</p></div>
      <div className="threat-data-heading"><div><span className="eyebrow">LIVE VULNERABILITY FEED</span><h3>أحدث الثغرات الأمنية</h3><p>بيانات منشورة خلال آخر 7 أيام من قاعدة NVD.</p></div><span className="threat-feed-count">{cves.length} سجل</span></div>
      <div className="cyberintel-meta"><span>المصدر: <a href="https://nvd.nist.gov/" target="_blank" rel="noreferrer">NVD / NIST</a></span>{intelUpdated && <span>آخر تحديث: {intelUpdated}</span>}</div>
      <div className="threat-feed-filters"><input value={cveSearch} onChange={event => setCveSearch(event.target.value)} placeholder="ابحث عن CVE أو كلمة..." aria-label="البحث في الثغرات"/><select value={severityFilter} onChange={event => setSeverityFilter(event.target.value)} aria-label="تصفية حسب الخطورة"><option value="ALL">كل مستويات الخطورة</option><option value="CRITICAL">حرجة</option><option value="HIGH">عالية</option><option value="MEDIUM">متوسطة</option><option value="LOW">منخفضة</option></select></div>
      {intelError && <p className="cyberhub-error" role="alert">{intelError}</p>}
      {intelLoading && cves.length === 0 && <div className="cyberhub-empty">جارٍ تحميل أحدث الثغرات...</div>}
      {!intelLoading && !intelError && filteredCves.length === 0 && <div className="cyberhub-empty">{cves.length ? "لا توجد ثغرات تطابق عوامل التصفية." : "لا توجد نتائج ضمن الفترة الحالية، أو أن مصدر NVD لم يُرجع بيانات بعد."}</div>}
      <div className="cyberintel-list">{filteredCves.map(cve => <article className="cyberintel-card" key={cve.id}>
        <div className="cyberintel-card-head"><a href={"https://nvd.nist.gov/vuln/detail/" + encodeURIComponent(cve.id)} target="_blank" rel="noreferrer">{cve.id}</a><span className={"cyberintel-severity " + severityClass(cve.severity)}>{cve.severity}{cve.score !== null ? " · " + cve.score : ""}</span></div>
        <p>{cve.description || "لا يوجد وصف متاح."}</p>
        <div className="cyberintel-card-foot"><span>النشر: {cve.published ? new Date(cve.published).toLocaleDateString("ar") : "غير متاح"}</span>{cve.references?.[0] && <a href={cve.references[0]} target="_blank" rel="noreferrer"><ExternalLink size={14}/> مرجع إضافي</a>}</div>
      </article>)}</div>
      <small className="muted">المعلومات للتوعية والفرز الأولي وليست توصية بتطبيق استغلال. تحقق من تفاصيل الثغرة وتأثيرها على إصداراتك من المصدر الرسمي.</small>
    </section>}
    <footer className="cyberhub-footer">ZERO DAY CYBER HUB <span>تعلم · اختبر بأمان · احمِ</span></footer>
  </main>;
}
