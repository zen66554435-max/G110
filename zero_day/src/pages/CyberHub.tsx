import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

const API = "https://zero-day-cyber-hub.zen66554435.workers.dev";
type ChatMessage = { role: "user" | "assistant"; content: string };
type Cve = { id: string; description: string; published: string; modified: string; severity: string; score: number | null; vector: string; references: string[] };
type CveResponse = { source: string; count: number; items: Cve[]; error?: string };

const starter: ChatMessage[] = [{ role: "assistant", content: "مرحباً! أنا Zero Day Mentor. اسألني عن الشبكات أو Linux أو أمن الويب أو التحليل الدفاعي. أساعدك بالتعلّم والاختبار المصرّح به فقط." }];

export default function CyberHub() {
  const [tab, setTab] = useState<"assistant" | "lab" | "intel">("assistant");
  const [messages, setMessages] = useState<ChatMessage[]>(starter);
  const [prompt, setPrompt] = useState("");
  const [asking, setAsking] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [expandedPanel, setExpandedPanel] = useState<"assistant" | "lab" | null>(null);
  const [assistantStatus, setAssistantStatus] = useState<"checking" | "online" | "offline">("checking");
  const [cves, setCves] = useState<Cve[]>([]);
  const [intelLoading, setIntelLoading] = useState(false);
  const [intelError, setIntelError] = useState("");
  const [intelUpdated, setIntelUpdated] = useState("");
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

  return <main className="cyberhub-shell" dir="rtl">
    <header className="cyberhub-top">
      <Link className="brand" to="/home">ZERO DAY</Link>
      <nav><Link to="/home">المنتدى</Link><Link to="/academy">الأكاديمية</Link><Link to="/store">المتجر</Link></nav>
    </header>
    <section className="cyberhub-hero panel">
      <div><span className="eyebrow">ZERO DAY · ADVANCED SECURITY CENTER</span><h1>مركز <span>Cyber Hub</span></h1><p>مساعد تعليمي ذكي، مختبر تفاعلي آمن، ومتابعة للثغرات المنشورة من المصدر الرسمي NVD.</p></div>
      <div className="cyberhub-orb" aria-hidden="true">ZD<span>SECURITY</span></div>
    </section>
    <div className="cyberhub-tabs" role="tablist" aria-label="أقسام مركز الأمن السيبراني">
      <button className={tab === "assistant" ? "active" : ""} onClick={() => setTab("assistant")}>🤖 المساعد الذكي</button>
      <button className={tab === "lab" ? "active" : ""} onClick={() => setTab("lab")}>⌘ المختبر العملي</button>
      <button className={tab === "intel" ? "active" : ""} onClick={() => setTab("intel")}>🛡️ استخبارات التهديدات</button>
    </div>

    {tab === "assistant" && <section className={`cyberhub-panel panel ${expandedPanel === "assistant" ? "cyberhub-expanded" : ""}`}>
      <div className="cyberhub-section-heading"><div><span className="eyebrow">AI CYBER MENTOR</span><h2>اسأل Zero Day Mentor</h2><p>شرح عربي للمفاهيم والأكواد والتعلم الدفاعي.</p></div><div className="cyberhub-heading-actions"><span className={`cyberhub-status ${assistantStatus}`}>● {assistantStatus === "online" ? "المساعد متصل" : assistantStatus === "checking" ? "يفحص الاتصال..." : "المساعد غير متصل"}</span><button className="cyberhub-expand-btn" type="button" onClick={() => setExpandedPanel(expandedPanel === "assistant" ? null : "assistant")}>{expandedPanel === "assistant" ? "↙ تصغير" : "⛶ تكبير"}</button></div></div>
      <div className="cyberhub-chat">
        {messages.map((message, index) => <div key={index} className={"cyberhub-message " + message.role}><b>{message.role === "assistant" ? "ZERO DAY MENTOR" : "أنت"}</b><p>{message.content}</p></div>)}
        {asking && <div className="cyberhub-message assistant"><b>ZERO DAY MENTOR</b><p>يفكر الآن...</p></div>}
        <div ref={chatEnd}/>
      </div>
      {assistantError && <p className="cyberhub-error" role="alert">{assistantError}</p>}
      <form className="cyberhub-chat-form" onSubmit={askAssistant}>
        <textarea value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="مثلاً: اشرح لي الفرق بين XSS وCSRF..." rows={2} maxLength={3000}/>
        <button className="primary-btn" type="submit" disabled={asking || !prompt.trim()}>{asking ? "جارٍ الإرسال..." : "إرسال السؤال ←"}</button>
      </form>
      <small className="muted">لا ترسل كلمات مرور أو مفاتيح API أو بيانات شخصية. المساعد مخصص للتعلم والاختبار المصرّح به.</small>
    </section>}

    {tab === "lab" && <section className={`cyberhub-panel panel ${expandedPanel === "lab" ? "cyberhub-expanded" : ""}`}>
      <div className="cyberhub-section-heading"><div><span className="eyebrow">ISOLATED LINUX ENVIRONMENT</span><h2>مختبر Cyber Lab</h2><p>طرفية Linux تفاعلية داخل حاوية معزولة — وليست محاكاة أوامر داخل المتصفح.</p></div><div className="cyberhub-heading-actions"><span className="cyberhub-status offline">● الطرفية الحقيقية غير مفعّلة</span><button className="cyberhub-expand-btn" type="button" onClick={() => setExpandedPanel(expandedPanel === "lab" ? null : "lab")}>{expandedPanel === "lab" ? "↙ تصغير" : "⛶ تكبير"}</button></div></div>
      <div className="cyberlab-unavailable" role="status">
        <strong>لم يتم تشغيل الطرفية الحقيقية بعد</strong>
        <p>لن أضع لك محاكاة مكانها. تشغيل طرفية Linux حقيقية يتطلب Cloudflare Containers مع Cloudflare Sandbox وWebSocket PTY. فحص الحساب الحالي أعاد أن ميزة Containers تتطلب ترقية Workers إلى الخطة المدفوعة؛ لذلك لم أفعّل طرفية وهمية أو أدّعِ أنها تعمل.</p>
        <p className="muted">بعد تفعيل Workers Paid يمكنني ربط جلسة Linux مستقلة لكل مستخدم، مع حدود موارد وعزل للشبكة.</p>
      </div>
    </section>}
    {tab === "intel" && <section className="cyberhub-panel panel">
      <div className="cyberhub-section-heading"><div><span className="eyebrow">THREAT INTELLIGENCE</span><h2>الثغرات الأمنية الحديثة</h2><p>ثغرات CVE المنشورة خلال آخر 7 أيام عبر قاعدة NVD التابعة لـ NIST.</p></div><button className="ghost-btn" type="button" onClick={() => void loadIntel()} disabled={intelLoading}>{intelLoading ? "جارٍ التحديث..." : "↻ تحديث"}</button></div>
      <div className="cyberintel-meta"><span>المصدر: <a href="https://nvd.nist.gov/" target="_blank" rel="noreferrer">NVD / NIST</a></span>{intelUpdated && <span>آخر تحديث: {intelUpdated}</span>}</div>
      {intelError && <p className="cyberhub-error" role="alert">{intelError}</p>}
      {intelLoading && cves.length === 0 && <div className="cyberhub-empty">جارٍ تحميل أحدث الثغرات...</div>}
      {!intelLoading && !intelError && cves.length === 0 && <div className="cyberhub-empty">لا توجد نتائج ضمن الفترة الحالية، أو أن مصدر NVD لم يُرجع بيانات بعد.</div>}
      <div className="cyberintel-list">{cves.map(cve => <article className="cyberintel-card" key={cve.id}>
        <div className="cyberintel-card-head"><a href={"https://nvd.nist.gov/vuln/detail/" + encodeURIComponent(cve.id)} target="_blank" rel="noreferrer">{cve.id}</a><span className={"cyberintel-severity " + severityClass(cve.severity)}>{cve.severity}{cve.score !== null ? " · " + cve.score : ""}</span></div>
        <p>{cve.description || "لا يوجد وصف متاح."}</p>
        <div className="cyberintel-card-foot"><span>النشر: {cve.published ? new Date(cve.published).toLocaleDateString("ar") : "غير متاح"}</span>{cve.references?.[0] && <a href={cve.references[0]} target="_blank" rel="noreferrer">مرجع إضافي ↗</a>}</div>
      </article>)}</div>
      <small className="muted">المعلومات للتوعية والفرز الأولي وليست توصية بتطبيق استغلال. تحقق من تفاصيل الثغرة وتأثيرها على إصداراتك من المصدر الرسمي.</small>
    </section>}
    <footer className="cyberhub-footer">ZERO DAY CYBER HUB <span>تعلم · اختبر بأمان · احمِ</span></footer>
  </main>;
}
