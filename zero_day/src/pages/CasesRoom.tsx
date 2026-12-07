import { useCallback,useEffect,useMemo,useState,type FormEvent } from "react";
import { Link } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import { ArrowRight, ArrowLeft, Plus, Scale } from "lucide-react";

type CaseRow={id:string;author_id:string;title:string;category:string;severity:string;details:string;impact:string;evidence_text:string;service_tier:string;status:string;admin_note:string;created_at:string;profiles?:{username?:string;display_name?:string;avatar_url?:string|null}|null};
type Reply={id:string;case_id:string;author_id:string;body:string;is_official:boolean;created_at:string;profiles?:{username?:string;display_name?:string}|null};
type PriorityRequest={id:string;case_id:string;author_id:string;member_message:string;admin_reply:string;agreed_amount_usd:number|null;payment_status:string;created_at:string};
type FeeMessage={id:string;case_id:string;sender_id:string;body:string;created_at:string};
const CATEGORIES=["اختراق حساب","احتيال إلكتروني","ابتزاز إلكتروني","تسريب بيانات","اختراق موقع","برمجية خبيثة","مشكلة أمنية","أخرى"];
const SEVERITIES=["منخفضة","متوسطة","عالية","حرجة"];
const STATUS:Record<string,string>={pending:"منشورة",approved:"منشورة",rejected:"مغلقة",in_progress:"قيد المعالجة",resolved:"تم الحل"};
const STATUS_CLASS:Record<string,string>={pending:"pending",approved:"approved",rejected:"rejected",in_progress:"working",resolved:"resolved"};
export default function CasesRoom(){
 const [userId,setUserId]=useState("");const [isAdmin,setIsAdmin]=useState(false);
 const [cases,setCases]=useState<CaseRow[]>([]);const [replies,setReplies]=useState<Reply[]>([]);
 const [selected,setSelected]=useState<string|null>(null);const [showForm,setShowForm]=useState(false);
 const [title,setTitle]=useState("");const [category,setCategory]=useState(CATEGORIES[0]);const [severity,setSeverity]=useState("متوسطة");
 const [details,setDetails]=useState("");const [impact,setImpact]=useState("");const [evidence,setEvidence]=useState("");
 const [replyDraft,setReplyDraft]=useState("");const [adminNote,setAdminNote]=useState("");const [filter,setFilter]=useState("all");
 const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);const [message,setMessage]=useState("");const [priorityRequests,setPriorityRequests]=useState<PriorityRequest[]>([]);const [feeMessages,setFeeMessages]=useState<FeeMessage[]>([]);const [feeDraft,setFeeDraft]=useState("");
 const db=getSupabase();
 const load=useCallback(async()=>{
  setLoading(true);setMessage("");
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){setMessage("يرجى تسجيل الدخول لعرض غرفة القضايا.");setLoading(false);return;}
  setUserId(user.id);
  const {data:admin}=await db.rpc("has_role",{_user_id:user.id,_role:"admin"});setIsAdmin(admin===true);
  const [list,priority]=await Promise.all([
   db.from("community_cases").select("*,profiles!community_cases_author_id_fkey(username,display_name,avatar_url)").order("created_at",{ascending:false}).limit(100),
   db.from("case_priority_payment_requests").select("*").order("created_at",{ascending:false})
  ]);
  if(list.error)setMessage("تعذر تحميل القضايا: "+list.error.message);else setCases((list.data??[]) as CaseRow[]);
  if(!priority.error)setPriorityRequests((priority.data??[]) as PriorityRequest[]);setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 const active=cases.find(c=>c.id===selected)??null;
 const visibleCases=useMemo(()=>cases.filter(c=>filter==="all"||(filter==="mine"&&c.author_id===userId)||(filter==="pending"&&c.status==="pending")||(filter==="high"&&["عالية","حرجة"].includes(c.severity))),[cases,filter,userId]);
 async function submitCase(e:FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  const {data,error}=await db.rpc("submit_community_case",{_title:title,_category:category,_severity:severity,_details:details,_impact:impact,_evidence_text:evidence,_service_tier:"free"});
  if(error)setMessage("تعذر نشر القضية: "+error.message);else{setMessage("نُشرت قضيتك مباشرة وأصبحت متاحة للمجتمع للنقاش والحلول.");setShowForm(false);setTitle("");setDetails("");setImpact("");setEvidence("");await load();}
  setBusy(false);
 }
 async function loadReplies(caseId:string){
  const {data,error}=await db.from("community_case_replies").select("*,profiles(username,display_name)").eq("case_id",caseId).order("created_at");
  if(error)setMessage("تعذر تحميل الردود: "+error.message);else setReplies((data??[]) as Reply[]);
 }
 async function loadFeeMessages(caseId:string){const {data,error}=await db.from("case_fee_messages").select("*").eq("case_id",caseId).order("created_at");if(error)setMessage("تعذر تحميل محادثة الأتعاب الخاصة: "+error.message);else setFeeMessages((data??[]) as FeeMessage[]);}
 async function openCase(item:CaseRow){setSelected(item.id);setAdminNote(item.admin_note??"");await Promise.all([loadReplies(item.id),loadFeeMessages(item.id)]);}
 async function sendFeeMessage(e:FormEvent){e.preventDefault();if(!active||!feeDraft.trim())return;setBusy(true);const {error}=await db.from("case_fee_messages").insert({case_id:active.id,sender_id:userId,body:feeDraft.trim()});if(error)setMessage("تعذر إرسال الرسالة الخاصة: "+error.message);else{setFeeDraft("");await loadFeeMessages(active.id);}setBusy(false);}
 async function sendReply(e:FormEvent){
  e.preventDefault();if(!active||!replyDraft.trim())return;setBusy(true);
  const {error}=await db.from("community_case_replies").insert({case_id:active.id,author_id:userId,body:replyDraft.trim(),is_official:isAdmin});
  if(error)setMessage("تعذر إرسال الرد: "+error.message);else{setReplyDraft("");await loadReplies(active.id);}
  setBusy(false);
 }
 async function review(decision:string){
  if(!active)return;
  let fee:number|undefined;
  if(decision==="resolved"){
   const raw=window.prompt("بعد حل القضية، أدخل أتعاب العمل بالدولار الأمريكي (USD):");
   if(raw===null)return;
   fee=Number(raw.trim());
   if(!Number.isFinite(fee)||fee<=0){setMessage("أدخل مبلغاً صحيحاً أكبر من صفر.");return;}
  }
  setBusy(true);setMessage("");
  const {error}=await db.rpc("review_community_case",{_case_id:active.id,_decision:decision,_admin_note:adminNote});
  if(error)setMessage("تعذر تحديث القضية: "+error.message);
  else{
   if(decision==="resolved"&&fee!==undefined){
    const {error:payError}=await db.from("case_priority_payment_requests").upsert({case_id:active.id,author_id:active.author_id,member_message:"",admin_reply:adminNote||"تم إنجاز حل القضية. يرجى التواصل مع الإدارة لإتمام تسوية الأتعاب.",agreed_amount_usd:fee,payment_status:"awaiting_payment",updated_at:new Date().toISOString()},{onConflict:"case_id"});
    if(payError)setMessage("تم تسجيل حل القضية، لكن تعذر تسجيل الأتعاب: "+payError.message);
    else setMessage("تم إغلاق القضية كمنجزة وتسجيل الأتعاب المستحقة بشكل خاص.");
   }else setMessage("تم تحديث حالة القضية.");
   await load();await loadReplies(active.id);await loadFeeMessages(active.id);
  }
  setBusy(false);
 }
 const severityClass=(s:string)=>s==="حرجة"?"critical":s==="عالية"?"high":s==="متوسطة"?"medium":"low";
 return <main className="cases-page" dir="rtl">
  <header className="cases-top"><Link to="/home"><ArrowRight size={16}/> العودة للمنتدى</Link><Link to="/store">متجر النقاط</Link></header>
  <section className="cases-hero panel"><div><span className="eyebrow">ZERO DAY • COMMUNITY CASES</span><h1>غرفة <b>حلّ القضايا</b></h1><p>اعرض مشكلتك الإلكترونية، وستُنشر مباشرة ليشارك المجتمع في تحليلها واقتراح الحلول. بعد إنجاز العمل تُحدَّد الأتعاب بالتواصل الخاص مع الإدارة.</p><button className="primary-btn" onClick={()=>{setShowForm(v=>!v);setSelected(null);}}>{showForm?"إغلاق النموذج":<><Plus size={17}/> قدّم قضيتك</>}</button></div><div className="cases-emblem">CASE<br/><strong>ROOM</strong><small>COMMUNITY</small></div></section>
  <div className="cases-stats"><div className="panel"><strong>{cases.filter(c=>["approved","pending","in_progress","resolved"].includes(c.status)).length}</strong><span>قضايا منشورة</span></div><div className="panel"><strong>{cases.filter(c=>c.author_id===userId).length}</strong><span>قضاياك</span></div><div className="panel"><strong>{cases.filter(c=>c.status==="resolved").length}</strong><span>قضايا تم حلها</span></div></div>
  {message&&<div className="cases-message" role="status">{message}</div>}
  {showForm&&<form className="cases-form panel" onSubmit={submitCase}><div className="cases-section-head"><div><h2>تقديم قضية إلكترونية</h2><p>اكتب التفاصيل بوضوح، ولا تضع كلمات مرور أو رموز تحقق أو بيانات شخصية حساسة.</p></div><span className="case-private-tag">تُنشر مباشرة للجميع</span></div>
   <label>عنوان القضية<input required minLength={8} maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثال: تعرض حسابي لمحاولة اختراق"/></label>
   <div className="cases-form-grid"><label>تصنيف القضية<select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label><label>درجة الخطورة<select value={severity} onChange={e=>setSeverity(e.target.value)}>{SEVERITIES.map(x=><option key={x}>{x}</option>)}</select></label></div>
   <label>اشرح القضية بالكامل<textarea required minLength={30} maxLength={10000} rows={7} value={details} onChange={e=>setDetails(e.target.value)} placeholder="ماذا حدث؟ متى بدأ؟ ما الأنظمة أو الحسابات المتأثرة؟ ما الذي جربته حتى الآن؟"/></label>
   <label>الأثر أو الضرر (اختياري)<textarea maxLength={2000} rows={3} value={impact} onChange={e=>setImpact(e.target.value)} placeholder="مثلاً: فقدان الوصول للحساب أو توقف الموقع..."/></label>
   <label>الأدلة أو المؤشرات (اختياري)<textarea maxLength={5000} rows={3} value={evidence} onChange={e=>setEvidence(e.target.value)} placeholder="أضف رسائل الخطأ أو مؤشرات منقحة. لا تضع أسراراً أو بيانات ضحايا."/></label>
   <div className="cases-form-foot"><span>النشر فوري ومجاني. الأتعاب تُناقش بعد إنجاز الحل مع الإدارة على الخاص فقط.</span><button className="primary-btn" disabled={busy}>{busy?"جارٍ النشر...":"نشر القضية الآن"}</button></div>
  </form>}
  {isAdmin&&priorityRequests.length>0&&<section className="cases-workspace panel"><h2>تسوية أتعاب القضايا المنجزة — خاص بالإدارة</h2>{priorityRequests.map(request=><article className="case-replies" key={request.id}><b>طلب خاص للقضية: {cases.find(item=>item.id===request.case_id)?.title||request.case_id}</b><p className="case-long-text">{request.member_message||"لا توجد رسالة إضافية."}</p><p>الحالة: {request.payment_status} · المبلغ المتفق عليه: {request.agreed_amount_usd==null?"لم يُحدد":request.agreed_amount_usd+" USD"}</p><button className="case-refresh" onClick={async()=>{const reply=window.prompt("اكتب رد الإدارة الخاص:");if(reply===null)return;const amount=window.prompt("المبلغ المتفق عليه بالدولار (اتركه فارغاً إذا لم يتم الاتفاق بعد):");const parsed=amount?.trim()?Number(amount):null;if(amount?.trim()&&(!Number.isFinite(parsed)||parsed!<=0)){setMessage("المبلغ غير صالح.");return;}const {error}=await getSupabase().from("case_priority_payment_requests").update({admin_reply:reply,agreed_amount_usd:parsed,payment_status:parsed?"awaiting_payment":"discussion",updated_at:new Date().toISOString()}).eq("id",request.id);if(error)setMessage(error.message);else{setMessage("تم حفظ رد الإدارة والاتفاق.");await load();}}}>الرد وتحديد المبلغ</button><button className="case-refresh" disabled={request.payment_status==="payment_confirmed"} onClick={async()=>{if(!window.confirm("تأكيد أنك استلمت المبلغ فعلياً؟"))return;const {error}=await db.from("case_priority_payment_requests").update({payment_status:"payment_confirmed",admin_verified_by:userId,admin_verified_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",request.id);if(error)setMessage(error.message);else{setMessage("تم تأكيد استلام الدفع وتفعيل حالة الدفع للقضية.");await load();}}}>تأكيد استلام الدفع</button>{request.admin_reply&&<p className="case-admin-note">{request.admin_reply}</p>}</article>)}</section>}{selected&&active?<section className="cases-workspace panel"><div className="cases-workspace-head"><button className="case-back" onClick={()=>{setSelected(null);setReplies([]);}}><ArrowLeft size={15}/> قائمة القضايا</button><span className={"case-status "+STATUS_CLASS[active.status]}>{STATUS[active.status]}</span></div>
   <div className="case-detail-top"><span className={"case-severity "+severityClass(active.severity)}>{active.severity} الخطورة</span><span>{active.category}</span><span>{new Date(active.created_at).toLocaleString("ar")}</span></div><h2>{active.title}</h2><p className="case-author">مقدم القضية: {active.profiles?.display_name||active.profiles?.username||"عضو المنتدى"}</p>
   <h3>تفاصيل القضية</h3><p className="case-long-text">{active.details}</p>{active.impact&&<><h3>الأثر أو الضرر</h3><p className="case-long-text">{active.impact}</p></>}{active.evidence_text&&<><h3>الأدلة والمؤشرات</h3><p className="case-long-text">{active.evidence_text}</p></>}
   {(isAdmin||active.author_id===userId)&&priorityRequests.find(request=>request.case_id===active.id)&&<div className="case-admin-note"><b>الاتفاق الخاص مع الإدارة</b><p>حالة الدفع: {priorityRequests.find(request=>request.case_id===active.id)?.payment_status==="payment_confirmed"?"تم تأكيد الدفع":priorityRequests.find(request=>request.case_id===active.id)?.payment_status==="awaiting_payment"?"بانتظار الدفع":"قيد الاتفاق"}</p>{priorityRequests.find(request=>request.case_id===active.id)?.admin_reply&&<p>{priorityRequests.find(request=>request.case_id===active.id)?.admin_reply}</p>}</div>}{active.admin_note&&<div className="case-admin-note"><b>ملاحظة الإدارة</b><p>{active.admin_note}</p></div>}{(isAdmin||active.author_id===userId)&&active.status==="resolved"&&<section className="case-fee-private"><h3>التواصل الخاص حول أتعاب القضية</h3>{priorityRequests.find(request=>request.case_id===active.id)&&<p>الأتعاب المتفق عليها: <b>{priorityRequests.find(request=>request.case_id===active.id)?.agreed_amount_usd?.toFixed(2)} USD</b> · الحالة: {priorityRequests.find(request=>request.case_id===active.id)?.payment_status==="payment_confirmed"?"تم تأكيد الاستلام":"بانتظار التسوية"}</p>}<div className="case-fee-thread">{feeMessages.map(item=><article key={item.id} className={item.sender_id===userId?"mine":"theirs"}><small>{item.sender_id===userId?"أنت": "الإدارة"}</small><p>{item.body}</p><time>{new Date(item.created_at).toLocaleString("ar")}</time></article>)}{feeMessages.length===0&&<p className="case-empty">هذه محادثة خاصة لا يراها بقية أعضاء المنتدى.</p>}</div><form className="case-reply-form" onSubmit={sendFeeMessage}><textarea rows={2} maxLength={3000} required value={feeDraft} onChange={e=>setFeeDraft(e.target.value)} placeholder="اكتب رسالة خاصة للإدارة بخصوص الأتعاب أو التسوية..."/><button className="primary-btn" disabled={busy||!feeDraft.trim()}>إرسال رسالة خاصة</button></form></section>}
   <h3>نقاش وحلول الأعضاء</h3><div className="case-replies">{replies.length?replies.map(r=><article key={r.id} className={r.is_official?"official":""}><div><b>{r.profiles?.display_name||r.profiles?.username||"عضو"}</b>{r.is_official&&<span>رد الإدارة الرسمي</span>}<time>{new Date(r.created_at).toLocaleString("ar")}</time></div><p>{r.body}</p></article>):<p className="case-empty">لا توجد ردود بعد. كن أول من يقترح حلاً.</p>}</div>
   {active.status!=="rejected"&&(["pending","approved","in_progress","resolved"].includes(active.status)||isAdmin)&&<form className="case-reply-form" onSubmit={sendReply}><textarea rows={3} required maxLength={4000} value={replyDraft} onChange={e=>setReplyDraft(e.target.value)} placeholder="اكتب تحليلك أو الحل المقترح..."/><button className="primary-btn" disabled={busy||!replyDraft.trim()}>{isAdmin?"إرسال رد الإدارة":"إضافة رد"}</button></form>}
   {isAdmin&&<div className="case-admin-tools"><h3>لوحة الإدارة</h3><label>ملاحظة أو رد إداري لصاحب القضية<textarea rows={3} value={adminNote} onChange={e=>setAdminNote(e.target.value)} maxLength={3000} placeholder="اكتب سبب الرفض أو توجيه الإدارة أو تحديث الحالة"/></label><div className="case-admin-actions"><button disabled={busy} onClick={()=>void review("in_progress")}>قيد المعالجة</button><button disabled={busy} onClick={()=>void review("resolved")}>تم الحل وتحديد الأتعاب</button></div></div>}
  </section>:<><div className="cases-controls panel"><div><h2>{isAdmin?"متابعة القضايا والأتعاب":"القضايا الإلكترونية"}</h2><p>كل القضايا منشورة مباشرة. شارك في الحلول، وتُدار الأتعاب بعد إنجاز القضية بين صاحبها والإدارة بشكل خاص.</p></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">كل القضايا المتاحة</option><option value="mine">قضاياي</option><option value="high">عالية وحرجة</option></select><button className="case-refresh" onClick={()=>void load()}>تحديث</button></div>
   {loading?<div className="cases-message">جارٍ تحميل القضايا...</div>:visibleCases.length===0?<div className="cases-empty panel">لا توجد قضايا في هذا التصنيف حالياً. يمكنك تقديم قضية جديدة من الزر أعلاه.</div>:<section className="cases-grid">{visibleCases.map(item=><article className="case-card panel" key={item.id}><div className="case-card-top"><span>{new Date(item.created_at).toLocaleDateString("ar")}</span><b className={"case-status "+STATUS_CLASS[item.status]}>{STATUS[item.status]}</b></div><div className="case-detail-top"><span className={"case-severity "+severityClass(item.severity)}>{item.severity}</span><span>{item.category}</span>{item.service_tier==="priority"&&priorityRequests.some(request=>request.case_id===item.id&&request.payment_status==="payment_confirmed")&&<span className="case-priority">تم الاتفاق على الأتعاب</span>}</div><h3>{item.title}</h3><p>{item.details.slice(0,155)}{item.details.length>155?"…":""}</p><div className="case-meta"><span>{item.profiles?.display_name||item.profiles?.username||"عضو"}</span></div><button className="primary-btn" onClick={()=>void openCase(item)}>عرض القضية والنقاش</button></article>)}</section>}</>}
  <footer className="cases-footer">ZERO DAY • مجتمع يساعد بعضه بمسؤولية واحترام</footer>
 </main>;
}
