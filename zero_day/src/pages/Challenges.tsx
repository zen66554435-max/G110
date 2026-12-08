import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock3, Code2, FileSearch, Filter, Flag, Lightbulb, LoaderCircle, LockKeyhole, Medal, RefreshCw, Send, ShieldCheck, Terminal, Trophy, XCircle } from "lucide-react";

type Challenge = {
  id:string; title:string; sequence_no:number; weekly_release:boolean; category:"programming"|"defense"|"linux"|"forensics";
  difficulty:"beginner"|"intermediate"|"advanced"|"expert"; points:number; duration_minutes:number;
  description:string; instructions:string; hints:string[]; status:string; created_at:string;
};
type Submission={id:string;challenge_id:string;is_correct:boolean;points_awarded:number;submitted_at:string};
type Leader={user_id:string;username:string;display_name:string;points:number;solved_count:number};
const categories=[{id:"all",label:"الكل"},{id:"programming",label:"البرمجة"},{id:"defense",label:"الأمن الدفاعي"},{id:"linux",label:"Linux"},{id:"forensics",label:"التحليل الجنائي"}];
const categoryNames:Record<string,string>={programming:"البرمجة",defense:"الأمن الدفاعي",linux:"Linux",forensics:"التحليل الجنائي"};
const levels:Record<string,string>={beginner:"مبتدئ",intermediate:"متوسط",advanced:"متقدم",expert:"خبير"};
const levelClass:Record<string,string>={beginner:"beginner",intermediate:"intermediate",advanced:"advanced",expert:"expert"};

export default function Challenges(){
 const [challenges,setChallenges]=useState<Challenge[]>([]);
 const [submissions,setSubmissions]=useState<Submission[]>([]);
 const [leaders,setLeaders]=useState<Leader[]>([]);
 const [userId,setUserId]=useState("");
 const [isAdmin,setIsAdmin]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [category,setCategory]=useState("all");
 const [tab,setTab]=useState<"challenges"|"leaderboard">("challenges");
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [results,setResults]=useState<Record<string,{correct:boolean;points_awarded:number}>>({});
 const [revealedHints,setRevealedHints]=useState<Record<string,number>>({});
 const [showCreate,setShowCreate]=useState(false);
 const [draft,setDraft]=useState({title:"",category:"defense",difficulty:"beginner",points:"50",duration:"20",description:"",instructions:"",hints:"",answer:"",status:"draft"});

 const load=useCallback(async()=>{
  setLoading(true);setError("");
  const db=getSupabase();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){setError("يلزم تسجيل الدخول لعرض التحديات.");setLoading(false);return;}
  setUserId(user.id);
  const [role,items,attempts,board]=await Promise.all([
   db.rpc("has_role",{_user_id:user.id,_role:"admin"}),
   db.from("challenges").select("id,title,sequence_no,weekly_release,category,difficulty,points,duration_minutes,description,instructions,hints,status,created_at").order("created_at",{ascending:false}),
   db.from("challenge_submissions").select("id,challenge_id,is_correct,points_awarded,submitted_at").eq("user_id",user.id).order("submitted_at",{ascending:false}),
   db.rpc("get_challenge_leaderboard")
  ]);
  if(items.error)setError(items.error.message);else setChallenges((items.data??[]) as Challenge[]);
  if(attempts.error)setError(attempts.error.message);else setSubmissions((attempts.data??[]) as Submission[]);
  if(board.error)setError(board.error.message);else setLeaders((board.data??[]) as Leader[]);
  setIsAdmin(role.data===true);
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);

 const solvedIds=new Set(submissions.filter(s=>s.is_correct).map(s=>s.challenge_id));
 const nextSequence=useMemo(()=>challenges.filter(c=>c.status==="published"&&!solvedIds.has(c.id)).reduce((min,c)=>Math.min(min,c.sequence_no||999999),999999),[challenges,submissions]);
 const visible=useMemo(()=>challenges.filter(c=>c.status==="published"&&(solvedIds.has(c.id)||(c.sequence_no||999999)<=nextSequence)&&(category==="all"||c.category===category)),[challenges,category,submissions,nextSequence]);
 const myPoints=submissions.reduce((sum,s)=>sum+s.points_awarded,0);
 const totalAttempts=submissions.length;

 async function submitAnswer(e:FormEvent,id:string){
  e.preventDefault();const answer=(answers[id]||"").trim();
  if(!answer)return;
  setBusy(true);setError("");setNotice("");
  const {data,error:err}=await getSupabase().rpc("submit_challenge_answer",{_challenge_id:id,_answer:answer});
  if(err)setError(err.message);
  else{
   const result=data as {correct:boolean;points_awarded:number};
   setResults(v=>({...v,[id]:result}));
   setNotice(result.correct?(result.points_awarded>0?`إجابة صحيحة! حصلت على ${result.points_awarded} نقطة. تم تسجيل الحل وفتح التحدي التالي لك تلقائيًا إذا كان منشورًا.`:"حللت هذا التحدي سابقًا؛ لا تُكرر النقاط."):"الإجابة غير صحيحة. راجع التعليمات والتلميحات وحاول مجددًا.");
   await load();
  }
  setBusy(false);
 }
 async function createChallenge(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const {data,error:err}=await getSupabase().rpc("admin_create_challenge",{
   _title:draft.title,_category:draft.category,_difficulty:draft.difficulty,_points:Number(draft.points),
   _duration_minutes:Number(draft.duration),_description:draft.description,_instructions:draft.instructions,
   _hints:draft.hints.split("\n").map(x=>x.trim()).filter(Boolean),_answer:draft.answer,_status:draft.status
  });
  if(err)setError(err.message);
  else{setNotice(draft.status==="draft"?"تمت إضافة التحدي إلى طابور النشر الأسبوعي وحفظ الإجابة بشكل خاص.":"تم نشر التحدي فورًا وحفظ الإجابة بشكل خاص.");setShowCreate(false);setDraft({title:"",category:"defense",difficulty:"beginner",points:"50",duration:"20",description:"",instructions:"",hints:"",answer:"",status:"draft"});await load();}
  setBusy(false);
 }
 const myRank=leaders.findIndex(x=>x.user_id===userId)+1;

 return <main className="challenges-shell" dir="rtl">
  <header className="challenges-top"><Link className="brand" to="/home">ZERO DAY</Link><nav><Link to="/home">المنتدى</Link><Link to="/academy">الأكاديمية</Link><Link to="/cyber-hub">Cyber Hub</Link></nav><Link className="ghost-btn small" to="/home"><ArrowRight size={15}/> العودة</Link></header>
  <section className="challenges-hero panel">
   <div className="challenges-hero-copy"><span className="eyebrow">ZERO DAY · SKILL ARENA</span><h1>ساحة <span>التحديات</span></h1><p>اختبر مهاراتك في البرمجة والأمن الدفاعي وLinux والتحليل الرقمي. حلّ، تعلّم، واجمع النقاط.</p><div className="challenges-hero-actions"><button className="primary-btn" onClick={()=>{setTab("challenges");document.getElementById("challenge-list")?.scrollIntoView({behavior:"smooth"});}}><Flag size={17}/> استكشف التحديات</button><button className="ghost-btn" onClick={()=>setTab("leaderboard")}><Trophy size={17}/> لوحة المتصدرين</button></div></div>
   <div className="challenges-emblem"><Trophy size={52}/><span>CHALLENGE</span><strong>ARENA</strong></div>
  </section>
  <section className="challenge-stats">
   <div className="panel"><Trophy/><strong>{myPoints.toLocaleString("ar")}</strong><span>نقاط التحديات</span></div>
   <div className="panel"><CheckCircle2/><strong>{solvedIds.size.toLocaleString("ar")}</strong><span>تحديات محلولة</span></div>
   <div className="panel"><BookOpen/><strong>{totalAttempts.toLocaleString("ar")}</strong><span>إجمالي المحاولات</span></div>
   <div className="panel"><Medal/><strong>{myRank?("#"+myRank):"—"}</strong><span>ترتيبك العام</span></div>
  </section>
  <div className="challenges-toolbar">
   <div className="challenge-tabs"><button className={tab==="challenges"?"active":""} onClick={()=>setTab("challenges")}><Flag size={16}/> التحديات</button><button className={tab==="leaderboard"?"active":""} onClick={()=>setTab("leaderboard")}><Trophy size={16}/> المتصدرون</button></div>
   <div className="challenge-toolbar-actions">{isAdmin&&<button className="primary-btn small" onClick={()=>setShowCreate(v=>!v)}>{showCreate?"إغلاق النموذج":"إنشاء تحدٍّ جديد"}</button>}<button className="icon-btn" onClick={()=>void load()} title="تحديث"><RefreshCw size={17}/></button></div>
  </div>
  {error&&<div className="challenge-alert error"><XCircle size={17}/>{error}</div>}
  {notice&&<div className="challenge-alert success"><CheckCircle2 size={17}/>{notice}</div>}
  {showCreate&&isAdmin&&<form className="panel challenge-create-form" onSubmit={createChallenge}>
   <div className="challenge-section-title"><div><span className="eyebrow">ADMIN CONSOLE</span><h2>إنشاء تحدٍّ جديد</h2></div><LockKeyhole size={22}/></div>
   <label>عنوان التحدي<input required minLength={4} maxLength={120} value={draft.title} onChange={e=>setDraft(v=>({...v,title:e.target.value}))}/></label>
   <div className="challenge-form-grid">
    <label>التصنيف<select value={draft.category} onChange={e=>setDraft(v=>({...v,category:e.target.value}))}>{categories.slice(1).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    <label>المستوى<select value={draft.difficulty} onChange={e=>setDraft(v=>({...v,difficulty:e.target.value}))}>{Object.entries(levels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>النقاط<input type="number" min="10" max="1000" value={draft.points} onChange={e=>setDraft(v=>({...v,points:e.target.value}))}/></label>
    <label>المدة بالدقائق<input type="number" min="5" max="240" value={draft.duration} onChange={e=>setDraft(v=>({...v,duration:e.target.value}))}/></label>
   </div>
   <label>وصف مختصر<textarea required minLength={10} maxLength={1000} rows={2} value={draft.description} onChange={e=>setDraft(v=>({...v,description:e.target.value}))}/></label>
   <label>التعليمات وبيانات التحدي<textarea required minLength={10} maxLength={5000} rows={6} value={draft.instructions} onChange={e=>setDraft(v=>({...v,instructions:e.target.value}))}/></label>
   <label>التلميحات (كل تلميح في سطر)<textarea rows={3} value={draft.hints} onChange={e=>setDraft(v=>({...v,hints:e.target.value}))}/></label>
   <div className="challenge-form-grid"><label>الإجابة الصحيحة (سرية)<input required maxLength={500} value={draft.answer} onChange={e=>setDraft(v=>({...v,answer:e.target.value}))}/></label><label>حالة النشر<select value={draft.status} onChange={e=>setDraft(v=>({...v,status:e.target.value}))}><option value="draft">إضافة إلى طابور النشر الأسبوعي</option><option value="published">نشر فوري</option></select></label></div>
   <p className="muted tiny">مفتاح الإجابة لا يظهر للأعضاء؛ يخزّن كـ SHA-256 داخل schema خاص ويجري التحقق منه في قاعدة البيانات.</p>
   <button className="primary-btn" disabled={busy}>{busy?"جارٍ الحفظ...":"حفظ ونشر التحدي"}</button>
  </form>}
  {tab==="challenges"&&<section id="challenge-list" className="challenge-list-section">
   <div className="challenge-section-title"><div><span className="eyebrow">LIVE MISSIONS</span><h2>التحديات المتاحة</h2><p className="muted">ابدأ بالتحدي الأول، وكلما حللته ينفتح لك التالي. ينشر تحدٍّ جديد تلقائيًا كل أسبوع.</p></div><div className="challenge-count-wrap"><span className="challenge-count">{visible.length} تحديات متاحة لك</span>{isAdmin&&<span className="challenge-count">{challenges.filter(c=>c.status==="draft"&&c.weekly_release).length} في الطابور الأسبوعي</span>}</div></div>
   <div className="challenge-filters">{categories.map(c=><button key={c.id} className={category===c.id?"active":""} onClick={()=>setCategory(c.id)}><Filter size={14}/>{c.label}</button>)}</div>
   {loading?<div className="panel challenge-empty"><LoaderCircle className="spin"/><p>جارٍ تحميل التحديات...</p></div>:visible.length===0?<div className="panel challenge-empty"><Flag size={30}/><p>لا توجد تحديات في هذا التصنيف حاليًا.</p></div>:<div className="challenge-grid">{visible.map(ch=>{
    const solved=solvedIds.has(ch.id);const result=results[ch.id];const hints=ch.hints||[];
    return <article className="panel challenge-card" key={ch.id}>
     <div className="challenge-card-head"><span className="challenge-category">{categoryNames[ch.category]||ch.category}</span><span className={"challenge-level "+levelClass[ch.difficulty]}>{levels[ch.difficulty]||ch.difficulty}</span></div>
     <h3><span className="challenge-sequence">#{ch.sequence_no}</span> {ch.title}</h3><p className="challenge-description">{ch.description}</p>
     <div className="challenge-meta"><span><Award size={15}/>{ch.points} نقطة</span><span><Clock3 size={15}/>{ch.duration_minutes} دقيقة</span><span><Flag size={15}/>{submissions.filter(s=>s.challenge_id===ch.id&&s.is_correct).length>0?"تم الحل":"مفتوح"}</span></div>
     <details className="challenge-details"><summary>عرض المهمة والتعليمات</summary><pre>{ch.instructions}</pre></details>
     {hints.length>0&&<div className="challenge-hints"><button type="button" className="link-button" onClick={()=>setRevealedHints(v=>({...v,[ch.id]:Math.min(hints.length,(v[ch.id]||0)+1)}))}><Lightbulb size={15}/> إظهار تلميح ({revealedHints[ch.id]||0}/{hints.length})</button>{hints.slice(0,revealedHints[ch.id]||0).map((hint,i)=><p key={i}>{hint}</p>)}</div>}
     {solved?<div className="challenge-solved"><CheckCircle2 size={17}/> تم حل هذا التحدي</div>:<form className="challenge-answer-form" onSubmit={e=>void submitAnswer(e,ch.id)}><input aria-label={"إجابتك عن "+ch.title} placeholder="اكتب إجابتك هنا..." value={answers[ch.id]||""} onChange={e=>setAnswers(v=>({...v,[ch.id]:e.target.value}))} maxLength={500}/><button className="primary-btn small" disabled={busy||!(answers[ch.id]||"").trim()}><Send size={15}/> إرسال</button></form>}
     {result&&<p className={result.correct?"challenge-result correct":"challenge-result wrong"}>{result.correct?"إجابة صحيحة":"إجابة غير صحيحة"}{result.points_awarded>0?" · +"+result.points_awarded+" نقطة":""}</p>}
    </article>;
   })}</div>}
  </section>}
  {tab==="leaderboard"&&<section className="panel challenge-leaderboard"><div className="challenge-section-title"><div><span className="eyebrow">HALL OF FAME</span><h2>لوحة المتصدرين</h2><p className="muted">الترتيب مبني على النقاط المكتسبة من أول حل صحيح لكل تحدٍّ.</p></div><Trophy size={30}/></div>
   {leaders.length===0?<div className="challenge-empty">لا توجد نتائج بعد. كن أول المتصدرين!</div>:leaders.map((leader,index)=><div className={"leader-row "+(leader.user_id===userId?"mine":"")} key={leader.user_id}><span className={"leader-rank rank-"+(index+1)}>{index+1}</span><div className="leader-avatar">{(leader.display_name||leader.username||"Z").slice(0,1)}</div><div className="leader-identity"><strong>{leader.display_name||leader.username}</strong><small>@{leader.username}</small></div><span className="leader-solves">{leader.solved_count} محلول</span><strong className="leader-points">{leader.points} نقطة</strong></div>)}
  </section>}
  <footer className="challenges-footer"><ShieldCheck size={16}/> جميع التحديات ضمن بيئات تدريبية وبيانات تجريبية؛ استخدم المهارات على الأنظمة التي تملك تصريحًا لاختبارها فقط.</footer>
 </main>;
}
