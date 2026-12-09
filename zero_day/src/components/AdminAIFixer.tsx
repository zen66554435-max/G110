import { useState } from "react";
import { getSupabase } from "../lib/supabase";

type Patch={path:string;content:string;reason:string};
type Result={diagnosis:string;root_cause:string;patches:Patch[];tests:string[];risk:string};
export default function AdminAIFixer(){
 const [problem,setProblem]=useState("");
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState<Result|null>(null);
 const [message,setMessage]=useState("");
 const [branch,setBranch]=useState("");
 async function run(action:"diagnose"|"apply"){
  setBusy(true);setMessage("");
  try{
   const db=getSupabase();
   const {data,error}=await db.functions.invoke("admin-ai-fixer",{body:action==="diagnose"?{action,problem}:{action,patches:result?.patches}});
   if(error) throw new Error(error.message);
   if(!data?.ok) throw new Error(data?.error||"تعذر إكمال العملية.");
   if(action==="diagnose"){setResult(data.result);setMessage("اكتمل التشخيص. راجع الملفات والتعديلات المقترحة قبل تطبيقها.");}
   else{setBranch(data.branch);setMessage("تم إنشاء فرع إصلاح مستقل ورفع التعديلات إليه. لم يتم تغيير الفرع الأساسي.");}
  }catch(e){setMessage(e instanceof Error?e.message:"حدث خطأ غير معروف.");}
  finally{setBusy(false);}
 }
 return <section className="panel admin-section" style={{border:"1px solid #087dca",boxShadow:"0 0 24px #008cff18"}}>
  <div className="admin-section-head"><div><span className="eyebrow">ZERO DAY · ADMIN INTELLIGENCE</span><h2>ZERO DAY ADMIN AI FIXER</h2><p className="muted tiny">محرك إصلاح خاص بالمدير — يفحص مستودع المشروع ويقترح تعديلات قابلة للمراجعة.</p></div><span className="admin-count">AI</span></div>
  <label>اشرح المشكلة التي تواجهها<textarea rows={4} maxLength={4000} value={problem} onChange={e=>setProblem(e.target.value)} placeholder="مثال: تسجيل الصوت في الرسائل الخاصة يفشل برسالة Permission denied…"/></label>
  <button className="primary-btn" disabled={busy||problem.trim().length<8} onClick={()=>void run("diagnose")}>{busy?"جارٍ الفحص…":"فحص المشروع وتشخيص المشكلة"}</button>
  {message&&<p className="notice" role="status">{message}</p>}
  {result&&<div className="admin-item-list" style={{marginTop:16}}>
   <article className="audit-row"><div><strong>التشخيص</strong><p>{result.diagnosis}</p><small className="muted">السبب المحتمل: {result.root_cause}</small></div></article>
   <div><strong>التعديلات المقترحة ({result.patches.length})</strong>{result.patches.map((p,i)=><article className="audit-row" key={p.path}><div><strong dir="ltr">{p.path}</strong><p className="muted tiny">{p.reason}</p><pre style={{whiteSpace:"pre-wrap",maxHeight:180,overflow:"auto",fontSize:11,direction:"ltr"}}>{p.content.slice(0,2500)}{p.content.length>2500?"…":""}</pre></div></article>)}</div>
   <div><strong>الاختبارات المطلوبة</strong><ul>{result.tests.map(t=><li key={t}>{t}</li>)}</ul><p className="muted tiny">مستوى المخاطر: {result.risk}. سيُنشأ فرع إصلاح منفصل؛ لن يتم دمجه أو نشره على الأساسي تلقائيًا.</p></div>
   <button className="primary-btn" disabled={busy||!result.patches.length||!!branch} onClick={()=>void run("apply")}>إنشاء فرع وتطبيق التعديلات المقترحة</button>
  </div>}
  {branch&&<p className="success-note">فرع الإصلاح: <b dir="ltr">{branch}</b></p>}
 </section>;
}
