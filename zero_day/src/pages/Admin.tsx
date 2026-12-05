import { useCallback,useEffect,useState,type FormEvent } from "react";
import { Link,useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

type Rank={id:string;slug:string;name_ar:string;name_en:string;color:string;frame_style:string;icon:string;priority:number;animated:boolean;active:boolean;is_system:boolean};
type Background={id:string;name_ar:string;name_en:string;image_url:string;storage_path?:string|null;active:boolean;sort_order:number};
type NewsItem={id:string;title:string;summary:string;image_url:string|null;original_url:string;source_name:string;published_at:string|null;status:string;pinned:boolean};
type Member={id:string;username:string;display_name:string;status:string;rank_id:string|null;rank_name_ar:string|null;created_at:string;role:"admin"|"moderator"|"member"};
type Audit={id:string;action:string;target_type:string|null;target_id:string|null;created_at:string;metadata:Record<string,unknown>};
type Report={id:string;reporter_id:string;target_type:string;target_id:string;reason:string;details:string;status:"open"|"reviewing"|"resolved"|"dismissed";created_at:string};
type NewsSource={id:string;name:string;feed_url:string;language:"ar"|"en";enabled:boolean;last_fetched_at:string|null;last_error:string|null};
type Category={id:string;slug:string;name_ar:string;name_en:string;icon:string;sort_order:number;active:boolean};

export default function Admin(){
 const navigate=useNavigate();
 const [authorized,setAuthorized]=useState(false);
 const [checking,setChecking]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [members,setMembers]=useState<Member[]>([]);
 const [ranks,setRanks]=useState<Rank[]>([]);
 const [backgrounds,setBackgrounds]=useState<Background[]>([]);
 const [audit,setAudit]=useState<Audit[]>([]);
 const [reports,setReports]=useState<Report[]>([]);
 const [newsSources,setNewsSources]=useState<NewsSource[]>([]);
 const [newsItems,setNewsItems]=useState<NewsItem[]>([]);
 const [newsDraft,setNewsDraft]=useState({title:"",summary:"",original_url:""});
 const [newsCover,setNewsCover]=useState<File|null>(null);
 const [categories,setCategories]=useState<Category[]>([]);
 const [categoryDraft,setCategoryDraft]=useState({slug:"",name_ar:"",name_en:"",icon:"code",sort_order:90});
 const [sourceDraft,setSourceDraft]=useState({name:"",feed_url:"",language:"en" as "ar"|"en"});
 const [syncingNews,setSyncingNews]=useState(false);
 const [adminId,setAdminId]=useState("");
 const [memberSearch,setMemberSearch]=useState("");
 const [editingRankId,setEditingRankId]=useState<string|null>(null);
 const [rankDraft,setRankDraft]=useState({slug:"",name_ar:"",name_en:"",color:"#008CFF",frame_style:"circle",icon:"sparkles",priority:10,animated:true});
 const [backgroundDraft,setBackgroundDraft]=useState({name_ar:"",name_en:"",imageFile:null as File|null});

 const load=useCallback(async()=>{
  setChecking(true);setError("");
  const db=getSupabase();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){navigate("/login",{replace:true});return;}
  setAdminId(user.id);
  const {data:role,error:roleError}=await db.rpc("has_role",{_user_id:user.id,_role:"admin"});
  if(roleError||role!==true){setAuthorized(false);setChecking(false);return;}
  setAuthorized(true);
  const [m,r,b,a,rep,ns,cats,news]=await Promise.all([
   db.rpc("admin_list_members"),
   db.from("ranks").select("id,slug,name_ar,name_en,color,frame_style,icon,priority,animated,active,is_system").order("priority",{ascending:true}),
   db.from("backgrounds").select("id,name_ar,name_en,image_url,storage_path,active,sort_order").eq("section","profile").order("sort_order"),
   db.from("admin_audit_logs").select("id,action,target_type,target_id,created_at,metadata").order("created_at",{ascending:false}).limit(12),
   db.from("reports").select("id,reporter_id,target_type,target_id,reason,details,status,created_at").order("created_at",{ascending:false}).limit(100),
   db.from("news_sources").select("id,name,feed_url,language,enabled,last_fetched_at,last_error").order("created_at",{ascending:false}),
   db.from("forum_categories").select("id,slug,name_ar,name_en,icon,sort_order,active").order("sort_order"),
   db.from("news").select("id,title,summary,image_url,original_url,source_name,published_at,status,pinned").order("published_at",{ascending:false}).limit(100)
  ]);
  if(m.error)setError(m.error.message);else setMembers((m.data??[]) as Member[]);
  if(r.error)setError(r.error.message);else setRanks((r.data??[]) as Rank[]);
  if(b.error)setError(b.error.message);else setBackgrounds((b.data??[]) as Background[]);
  if(a.error)setError(a.error.message);else setAudit((a.data??[]) as Audit[]);
  if(rep.error)setError(rep.error.message);else setReports((rep.data??[]) as Report[]);
  if(ns.error)setError(ns.error.message);else setNewsSources((ns.data??[]) as NewsSource[]);
  if(cats.error)setError(cats.error.message);else setCategories((cats.data??[]) as Category[]);
  if(news.error)setError(news.error.message);else setNewsItems((news.data??[]) as NewsItem[]);
  setChecking(false);
 },[navigate]);

 useEffect(()=>{void load();},[load]);

 async function createRank(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const slug=rankDraft.slug.toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"");
  const payload={...rankDraft,slug,effects:rankDraft.animated?{shine:true,emblemSpin:true}:{}};
  const result=editingRankId
   ? await getSupabase().from("ranks").update(payload).eq("id",editingRankId)
   : await getSupabase().from("ranks").insert(payload);
  if(result.error)setError(result.error.message);else{setNotice(editingRankId?"تم تحديث الشارة.":"تم إنشاء الشارة.");setEditingRankId(null);setRankDraft({slug:"",name_ar:"",name_en:"",color:"#008CFF",frame_style:"circle",icon:"sparkles",priority:10,animated:true});await load();}
  setBusy(false);
}

function editRank(rank:Rank){
  setEditingRankId(rank.id);setRankDraft({slug:rank.slug,name_ar:rank.name_ar,name_en:rank.name_en,color:rank.color,frame_style:rank.frame_style,icon:rank.icon,priority:rank.priority,animated:rank.animated});
}

async function toggleRank(rank:Rank){
  setBusy(true);const {error:err}=await getSupabase().from("ranks").update({active:!rank.active}).eq("id",rank.id);
  if(err)setError(err.message);else{setNotice("تم تحديث حالة الشارة.");await load();}setBusy(false);
}

async function toggleRankAnimation(rank:Rank){
  setBusy(true);const animated=!rank.animated;const {error:err}=await getSupabase().from("ranks").update({animated,effects:animated?{shine:true,emblemSpin:true}:{}}).eq("id",rank.id);
  if(err)setError(err.message);else{setNotice("تم تحديث حركة الشارة.");await load();}setBusy(false);
}

async function deleteRank(rank:Rank){
  if(rank.is_system||!window.confirm("حذف الشارة؟"))return;
  setBusy(true);const {error:err}=await getSupabase().from("ranks").delete().eq("id",rank.id);
  if(err)setError(err.message);else{setNotice("تم حذف الشارة.");await load();}setBusy(false);
}

  async function createBackground(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const file=backgroundDraft.imageFile;
  if(!file){setError("اختر صورة أو GIF للخلفية.");setBusy(false);return;}
  const allowed=["image/jpeg","image/png","image/webp","image/gif"];
  if(!allowed.includes(file.type)||file.size>12*1024*1024){setError("الخلفية يجب أن تكون JPG/PNG/WebP/GIF وبحد أقصى 12MB.");setBusy(false);return;}
  const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":file.type==="image/webp"?"webp":"gif";
  const path="admin/"+crypto.randomUUID()+"."+ext;
  const db=getSupabase();
  const {error:uploadError}=await db.storage.from("profile-backgrounds").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
  if(uploadError){setError(uploadError.message);setBusy(false);return;}
  const image_url=db.storage.from("profile-backgrounds").getPublicUrl(path).data.publicUrl;
  const {error:err}=await db.from("backgrounds").insert({name_ar:backgroundDraft.name_ar.trim(),name_en:backgroundDraft.name_en.trim(),image_url,storage_path:path,section:"profile",active:true,sort_order:backgrounds.length*10});
  if(err){await db.storage.from("profile-backgrounds").remove([path]);setError(err.message);}
  else{setNotice("تم رفع الخلفية وإضافتها إلى المكتبة.");setBackgroundDraft({name_ar:"",name_en:"",imageFile:null});await load();}
  setBusy(false);
 }

 async function toggleBackground(bg:Background){
  setBusy(true);const {error:err}=await getSupabase().from("backgrounds").update({active:!bg.active}).eq("id",bg.id);
  if(err)setError(err.message);else{setNotice("تم تحديث حالة الخلفية.");await load();}setBusy(false);
 }

 async function renameBackground(bg:Background){
  const name=window.prompt("الاسم العربي للخلفية",bg.name_ar);if(name===null||!name.trim())return;
  setBusy(true);const {error:err}=await getSupabase().from("backgrounds").update({name_ar:name.trim()}).eq("id",bg.id);
  if(err)setError(err.message);else{setNotice("تم تعديل اسم الخلفية.");await load();}setBusy(false);
 }

 async function deleteBackground(bg:Background){
  if(!window.confirm("حذف هذه الخلفية من المكتبة؟"))return;setBusy(true);const db=getSupabase();
  if(bg.storage_path){const {error:storageError}=await db.storage.from("profile-backgrounds").remove([bg.storage_path]);if(storageError){setError(storageError.message);setBusy(false);return;}}
  const {error:err}=await db.from("backgrounds").delete().eq("id",bg.id);
  if(err)setError(err.message);else{setNotice("تم حذف الخلفية.");await load();}setBusy(false);
 }

 async function moveBackground(bg:Background,direction:-1|1){
  const index=backgrounds.findIndex(item=>item.id===bg.id);const other=backgrounds[index+direction];if(!other)return;
  setBusy(true);const db=getSupabase();
  const [a,b]=await Promise.all([
   db.from("backgrounds").update({sort_order:other.sort_order}).eq("id",bg.id),
   db.from("backgrounds").update({sort_order:bg.sort_order}).eq("id",other.id)
  ]);
  if(a.error||b.error)setError(a.error?.message||b.error?.message||"تعذر ترتيب الخلفيات.");else{setNotice("تم تحديث ترتيب الخلفيات.");await load();}setBusy(false);
 }

 async function changeStatus(member:Member,status:string){
  setBusy(true);const {error:err}=await getSupabase().rpc("admin_set_member_status",{_target_user:member.id,_status:status});
  if(err)setError(err.message);else{setNotice("تم تحديث حالة العضو وتسجيل العملية.");await load();}setBusy(false);
 }

 async function changeRole(member:Member,role:"member"|"moderator"){
  setBusy(true);const {error:err}=await getSupabase().rpc("admin_set_member_role",{_target_user:member.id,_role:role});
  if(err)setError(err.message);else{setNotice("تم تحديث رتبة الصلاحية وتسجيل العملية.");await load();}setBusy(false);
 }

 async function assignRank(member:Member,rankId:string){
  setBusy(true);const {error:err}=await getSupabase().rpc("admin_assign_rank",{_target_user:member.id,_rank_id:rankId});
  if(err)setError(err.message);else{setNotice("تم تعيين الشارة وتسجيل العملية.");await load();}setBusy(false);
 }

 async function createCategory(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const slug=categoryDraft.slug.toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"");
  const {error:err}=await getSupabase().from("forum_categories").insert({...categoryDraft,slug,active:true});
  if(err)setError(err.message);else{setCategoryDraft(v=>({...v,slug:"",name_ar:"",name_en:""}));setNotice("تم إنشاء التصنيف.");await load();}
  setBusy(false);
 }

 async function toggleCategory(category:Category){
  setBusy(true);const {error:err}=await getSupabase().from("forum_categories").update({active:!category.active}).eq("id",category.id);
  if(err)setError(err.message);else{setNotice("تم تحديث حالة التصنيف.");await load();}setBusy(false);
 }

 async function publishNews(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const db=getSupabase();let image_url:string|null=null;let path:string|null=null;
  if(newsCover){
   const allowed=["image/jpeg","image/png","image/webp","image/gif"];
   if(!allowed.includes(newsCover.type)||newsCover.size>10*1024*1024){setError("غلاف الخبر يجب أن يكون JPG/PNG/WebP/GIF وبحد أقصى 10MB.");setBusy(false);return;}
   const ext=newsCover.type==="image/jpeg"?"jpg":newsCover.type==="image/png"?"png":newsCover.type==="image/webp"?"webp":"gif";
   path="admin/"+crypto.randomUUID()+"."+ext;
   const {error:uploadError}=await db.storage.from("news-images").upload(path,newsCover,{contentType:newsCover.type,cacheControl:"3600",upsert:false});
   if(uploadError){setError(uploadError.message);setBusy(false);return;}
   image_url=db.storage.from("news-images").getPublicUrl(path).data.publicUrl;
  }
  const link=newsDraft.original_url.trim()||"https://zero-day-community.pages.dev/home#news";
  const {error:err}=await db.from("news").insert({title:newsDraft.title.trim(),summary:newsDraft.summary.trim(),original_url:link,source_name:"ZERO DAY · الإدارة",external_id:"admin:"+crypto.randomUUID(),language:"ar",image_url,status:"published",pinned:false,published_at:new Date().toISOString()});
  if(err){if(path)await db.storage.from("news-images").remove([path]);setError(err.message);}
  else{setNewsDraft({title:"",summary:"",original_url:""});setNewsCover(null);setNotice("تم نشر الخبر في واجهة المجتمع.");await load();}
  setBusy(false);
 }

 async function updateNewsCover(item:NewsItem,file:File){
  setBusy(true);setError("");setNotice("");
  const allowed=["image/jpeg","image/png","image/webp","image/gif"];
  if(!allowed.includes(file.type)||file.size>10*1024*1024){setError("الصورة يجب أن تكون JPG/PNG/WebP/GIF وبحد أقصى 10MB.");setBusy(false);return;}
  const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":file.type==="image/webp"?"webp":"gif";
  const path="admin/"+crypto.randomUUID()+"."+ext;const db=getSupabase();
  const {error:uploadError}=await db.storage.from("news-images").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
  if(uploadError){setError(uploadError.message);setBusy(false);return;}
  const image_url=db.storage.from("news-images").getPublicUrl(path).data.publicUrl;
  const {error:err}=await db.from("news").update({image_url}).eq("id",item.id);
  if(err){await db.storage.from("news-images").remove([path]);setError(err.message);}
  else{setNotice("تم تغيير صورة خلفية الخبر.");await load();}
  setBusy(false);
 }

 async function addNewsSource(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const feed=new URL(sourceDraft.feed_url);
  if(feed.protocol!=="https:"){setError("يجب أن يبدأ رابط RSS بـ HTTPS.");setBusy(false);return;}
  const {error:err}=await getSupabase().from("news_sources").insert({name:sourceDraft.name.trim(),feed_url:feed.toString(),language:sourceDraft.language,enabled:true});
  if(err)setError(err.message);else{setSourceDraft({name:"",feed_url:"",language:"en"});setNotice("تمت إضافة مصدر الأخبار.");await load();}
  setBusy(false);
 }

 async function toggleNewsSource(source:NewsSource){
  setBusy(true);const {error:err}=await getSupabase().from("news_sources").update({enabled:!source.enabled}).eq("id",source.id);
  if(err)setError(err.message);else{setNotice("تم تحديث حالة المصدر.");await load();}setBusy(false);
 }

 async function syncNews(){
  setSyncingNews(true);setError("");setNotice("");
  const {data,error:err}=await getSupabase().functions.invoke("sync-news",{body:{}});
  if(err)setError(err.message);
  else{setNotice(`اكتمل تحديث الأخبار: ${data?.processed??0} مادة، ${data?.failed??0} مصدر به خطأ.`);await load();}
  setSyncingNews(false);
 }

 async function reviewReport(report:Report,status:Report["status"]){
  setBusy(true);setError("");setNotice("");
  const db=getSupabase();
  const {error:err}=await db.from("reports").update({status,reviewed_by:adminId,reviewed_at:new Date().toISOString()}).eq("id",report.id);
  if(err)setError(err.message);
  else{
   await db.from("admin_audit_logs").insert({actor_id:adminId,action:"review_report",target_type:report.target_type,target_id:report.target_id,metadata:{report_id:report.id,status}});
   setNotice("تم تحديث البلاغ وتسجيل مراجعته.");await load();
  }
  setBusy(false);
 }

 const visibleMembers=members.filter(m=>[m.username,m.display_name,m.role].join(" ").toLowerCase().includes(memberSearch.toLowerCase()));

 if(checking)return <main className="admin-shell"><div className="panel empty">جارٍ التحقق من صلاحيات الإدارة…</div></main>;
 if(!authorized)return <main className="admin-shell"><section className="panel admin-denied"><h1>وصول مقيّد</h1><p className="muted">هذه الصفحة متاحة لحسابات ADMIN فقط. لم يتم منح صلاحيات إضافية لحسابك.</p><Link to="/home">العودة إلى المنتدى</Link></section></main>;

 return <main className="admin-shell">
  <header className="admin-header"><div><span className="eyebrow">ZERO DAY CONTROL</span><h1>لوحة الإدارة</h1><p className="muted">إدارة الأعضاء والرتب والخلفيات مع تسجيل العمليات الحساسة.</p></div><Link className="ghost-btn small" to="/home">العودة للمنتدى</Link></header>
  {error&&<p className="notice" role="alert">{error}</p>}{notice&&<p className="success-note" role="status">{notice}</p>}
  <section className="panel admin-section"><div className="admin-section-head"><div><h2>إدارة الأعضاء</h2><p className="muted tiny">حتى 200 عضو، مع أدوار وصلاحيات مسترجعة من قاعدة البيانات.</p></div><span className="admin-count">{members.length}</span></div>
   <input className="admin-search" value={memberSearch} onChange={e=>setMemberSearch(e.target.value)} placeholder="ابحث باسم المستخدم أو الدور…"/>
   <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>العضو</th><th>الدور</th><th>الحالة</th><th>شارة المنتدى</th></tr></thead><tbody>
    {visibleMembers.map(member=><tr key={member.id}><td><strong>{member.display_name||member.username}</strong><small>@{member.username}</small></td><td>{member.role==="admin"?"ADMIN":<select aria-label={`دور ${member.username}`} value={member.role} disabled={busy} onChange={e=>void changeRole(member,e.target.value as "member"|"moderator")}><option value="member">MEMBER</option><option value="moderator">MODERATOR</option></select>}</td><td><select aria-label={`حالة ${member.username}`} value={member.status} disabled={busy||member.role==="admin"} onChange={e=>void changeStatus(member,e.target.value)}><option value="active">نشط</option><option value="suspended">معلّق</option><option value="banned">محظور</option></select></td><td><select aria-label={`شارة ${member.username}`} value={member.rank_id||""} disabled={busy} onChange={e=>void assignRank(member,e.target.value)}><option value="" disabled>اختر شارة</option>{ranks.filter(x=>x.active).map(rank=><option key={rank.id} value={rank.id}>{rank.name_ar}</option>)}</select></td></tr>)}
    {!visibleMembers.length&&<tr><td colSpan={4}>لا توجد نتائج.</td></tr>}
   </tbody></table></div>
  </section>
  <section className="panel admin-section"><div className="admin-section-head"><div><h2>تصنيفات المنتدى</h2><p className="muted tiny">إضافة التصنيفات وترتيبها وإيقاف ظهورها في واجهة النشر.</p></div><span className="admin-count">{categories.filter(x=>x.active).length}</span></div>
   <form className="admin-form" onSubmit={createCategory}>
    <div className="admin-form-row"><label>المعرّف التقني<input required value={categoryDraft.slug} onChange={e=>setCategoryDraft(v=>({...v,slug:e.target.value}))} placeholder="web-development"/></label><label>الأيقونة<input value={categoryDraft.icon} onChange={e=>setCategoryDraft(v=>({...v,icon:e.target.value}))}/></label></div>
    <div className="admin-form-row"><label>الاسم العربي<input required value={categoryDraft.name_ar} onChange={e=>setCategoryDraft(v=>({...v,name_ar:e.target.value}))}/></label><label>الاسم الإنجليزي<input required value={categoryDraft.name_en} onChange={e=>setCategoryDraft(v=>({...v,name_en:e.target.value}))}/></label></div>
    <label>ترتيب العرض<input type="number" value={categoryDraft.sort_order} onChange={e=>setCategoryDraft(v=>({...v,sort_order:Number(e.target.value)}))}/></label>
    <button className="primary-btn small" disabled={busy}>إضافة تصنيف</button>
   </form>
   <div className="admin-item-list">{categories.map(category=><div className="admin-item" key={category.id}><span><strong>{category.name_ar}</strong><small>{category.name_en} · {category.slug}</small></span><button className="ghost-btn small" disabled={busy} onClick={()=>void toggleCategory(category)}>{category.active?"إيقاف":"تفعيل"}</button></div>)}</div>
  </section>
  <section className="panel admin-section"><div className="admin-section-head"><div><h2>نشر الأخبار والتحكم في أغلفتها</h2><p className="muted tiny">هذه الأدوات للمدير فقط. يمكنك نشر خبر وتغيير صورة خلفيته برفع ملف من جهازك.</p></div><span className="admin-count">{newsItems.length}</span></div>
   <form className="admin-form" onSubmit={publishNews}>
    <label>عنوان الخبر<input required maxLength={240} value={newsDraft.title} onChange={e=>setNewsDraft(v=>({...v,title:e.target.value}))}/></label>
    <label>ملخص الخبر<textarea rows={3} maxLength={5000} value={newsDraft.summary} onChange={e=>setNewsDraft(v=>({...v,summary:e.target.value}))}/></label>
    <label>رابط الخبر (اختياري)<input type="url" value={newsDraft.original_url} onChange={e=>setNewsDraft(v=>({...v,original_url:e.target.value}))} placeholder="https://…"/></label>
    <label>صورة غلاف الخبر<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>setNewsCover(e.target.files?.[0]??null)}/><small className="muted">JPG / PNG / WebP / GIF · حتى 10MB</small></label>
    <button className="primary-btn small" disabled={busy}>نشر الخبر</button>
   </form>
   <div className="admin-news-list">{newsItems.map(item=><article className="admin-news-item" key={item.id}>{item.image_url&&<img src={item.image_url} alt="" loading="lazy"/>}<div><strong>{item.title}</strong><small>{item.source_name} · {item.published_at?new Date(item.published_at).toLocaleString():""}</small><label>تغيير صورة خلفية الخبر<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void updateNewsCover(item,file);e.currentTarget.value="";}}/></label></div></article>)}</div>
   {!newsItems.length&&<p className="muted tiny">لا توجد أخبار حتى الآن. انشر أول خبر أو شغّل مزامنة RSS أدناه.</p>}
  </section>
  <section className="panel admin-section"><div className="admin-section-head"><div><h2>مصادر الأخبار RSS</h2><p className="muted tiny">إضافة مصادر HTTPS وتحديث الأخبار يدوياً عبر وظيفة آمنة تتحقق من جلسة ADMIN.</p></div><span className="admin-count">{newsSources.filter(x=>x.enabled).length}</span></div>
   <form className="admin-form" onSubmit={addNewsSource}>
    <div className="admin-form-row"><label>اسم المصدر<input required value={sourceDraft.name} onChange={e=>setSourceDraft(v=>({...v,name:e.target.value}))} placeholder="GitHub Blog"/></label><label>اللغة<select value={sourceDraft.language} onChange={e=>setSourceDraft(v=>({...v,language:e.target.value as "ar"|"en"}))}><option value="ar">العربية</option><option value="en">English</option></select></label></div>
    <label>رابط RSS / Atom<input type="url" required value={sourceDraft.feed_url} onChange={e=>setSourceDraft(v=>({...v,feed_url:e.target.value}))} placeholder="https://example.com/feed.xml"/></label>
    <div className="admin-section-head"><button className="primary-btn small" disabled={busy}>إضافة المصدر</button><button className="ghost-btn small" type="button" disabled={syncingNews||busy||!newsSources.some(x=>x.enabled)} onClick={()=>void syncNews()}>{syncingNews?"جارٍ جلب الأخبار…":"تحديث الأخبار الآن"}</button></div>
   </form>
   <div className="admin-item-list">{newsSources.map(source=><div className="admin-item" key={source.id}><span><strong>{source.name}</strong><small>{source.feed_url}</small><small>{source.last_fetched_at?new Date(source.last_fetched_at).toLocaleString():"لم يتم التحديث بعد"}{source.last_error? ` · ${source.last_error}`:""}</small></span><button className="ghost-btn small" disabled={busy} onClick={()=>void toggleNewsSource(source)}>{source.enabled?"إيقاف":"تفعيل"}</button></div>)}</div>
   {!newsSources.length&&<p className="muted tiny">لا توجد مصادر بعد. أضف رابط RSS/Atom موثوقاً ثم اضغط «تحديث الأخبار الآن».</p>}
  </section>
  <section className="panel admin-section"><div className="admin-section-head"><div><h2>بلاغات المجتمع</h2><p className="muted tiny">مراجعة البلاغات وتحديث حالتها مع تسجيل أثر المراجعة.</p></div><span className="admin-count">{reports.filter(x=>x.status==="open"||x.status==="reviewing").length}</span></div>
   {reports.length?reports.map(report=><article className="audit-row" key={report.id}><div><strong>{report.reason}</strong><p className="muted tiny">{report.target_type} · {report.target_id} · {new Date(report.created_at).toLocaleString()}</p>{report.details&&<p className="muted">{report.details}</p>}</div><select aria-label="حالة البلاغ" value={report.status} disabled={busy} onChange={e=>void reviewReport(report,e.target.value as Report["status"])}><option value="open">مفتوح</option><option value="reviewing">قيد المراجعة</option><option value="resolved">تم الحل</option><option value="dismissed">مرفوض</option></select></article>):<p className="muted">لا توجد بلاغات مسجلة.</p>}
  </section>
  <div className="admin-two-col">
   <section className="panel admin-section"><h2>إدارة الشارات</h2><form className="admin-form" onSubmit={createRank}>
    <label>المعرّف التقني<input required value={rankDraft.slug} onChange={e=>setRankDraft(v=>({...v,slug:e.target.value}))} placeholder="senior-developer"/></label>
    <div className="admin-form-row"><label>الاسم العربي<input required value={rankDraft.name_ar} onChange={e=>setRankDraft(v=>({...v,name_ar:e.target.value}))}/></label><label>الاسم الإنجليزي<input required value={rankDraft.name_en} onChange={e=>setRankDraft(v=>({...v,name_en:e.target.value}))}/></label></div>
    <div className="admin-form-row"><label>اللون<input type="color" value={rankDraft.color} onChange={e=>setRankDraft(v=>({...v,color:e.target.value}))}/></label><label>الأيقونة<input value={rankDraft.icon} onChange={e=>setRankDraft(v=>({...v,icon:e.target.value}))}/></label></div>
    <label>نمط الإطار<select value={rankDraft.frame_style} onChange={e=>setRankDraft(v=>({...v,frame_style:e.target.value}))}><option value="circle">دائري</option><option value="hexagon">سداسي</option><option value="architectural">هندسي</option><option value="royal-double">ملكي مزدوج</option><option value="imperial">إمبراطوري</option></select></label>
    <label>الأولوية<input type="number" value={rankDraft.priority} onChange={e=>setRankDraft(v=>({...v,priority:Number(e.target.value)}))}/></label>
    <label className="rank-animation-toggle"><input type="checkbox" checked={rankDraft.animated} onChange={e=>setRankDraft(v=>({...v,animated:e.target.checked}))}/> تفعيل حركة اللمعان والشعار</label><div className="rank-preview"><span className={rankDraft.animated?"rank-badge rank-animated":"rank-badge"} style={{"--rank-color":rankDraft.color,color:rankDraft.color,borderColor:rankDraft.color} as React.CSSProperties}>{rankDraft.icon} · {rankDraft.name_ar||"معاينة الشارة"}</span></div>
    <div className="admin-section-head"><button className="primary-btn small" disabled={busy}>{editingRankId?"حفظ تعديل الشارة":"إنشاء الشارة"}</button>{editingRankId&&<button type="button" className="ghost-btn small" onClick={()=>{setEditingRankId(null);setRankDraft({slug:"",name_ar:"",name_en:"",color:"#008CFF",frame_style:"circle",icon:"sparkles",priority:10,animated:true});}}>إلغاء التعديل</button>}</div>
   </form><div className="admin-item-list">{ranks.map(rank=><div className="admin-item rank-admin-item" key={rank.id}><span style={{color:rank.color}}>◆ {rank.name_ar} <small>({rank.slug}) · {rank.animated?"متحركة":"ثابتة"}</small></span><div className="rank-admin-actions"><button className="ghost-btn small" disabled={busy} onClick={()=>editRank(rank)}>تعديل</button><button className="ghost-btn small" disabled={busy} onClick={()=>void toggleRankAnimation(rank)}>{rank.animated?"إيقاف الحركة":"تفعيل الحركة"}</button><button className="ghost-btn small" disabled={busy||rank.is_system===true} onClick={()=>void toggleRank(rank)}>{rank.active?"تعطيل":"تفعيل"}</button>{!rank.is_system&&<button className="link-button" disabled={busy} onClick={()=>void deleteRank(rank)}>حذف</button>}</div></div>)}</div></section>
   <section className="panel admin-section"><h2>مكتبة الخلفيات المتحركة</h2><p className="muted tiny">رفع مباشر من الجهاز. صور GIF تحتفظ بالحركة عند عرض الخلفية.</p><form className="admin-form" onSubmit={createBackground}><label>الاسم العربي<input required value={backgroundDraft.name_ar} onChange={e=>setBackgroundDraft(v=>({...v,name_ar:e.target.value}))}/></label><label>الاسم الإنجليزي<input required value={backgroundDraft.name_en} onChange={e=>setBackgroundDraft(v=>({...v,name_en:e.target.value}))}/></label><label>تحميل صورة الخلفية<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" required onChange={e=>setBackgroundDraft(v=>({...v,imageFile:e.target.files?.[0]??null}))}/><small className="muted">JPG / PNG / WebP / GIF · حتى 12MB</small></label><button className="primary-btn small" disabled={busy}>رفع وإضافة الخلفية</button></form>
    <div className="admin-background-list">{backgrounds.map(bg=><div className="admin-background" key={bg.id} style={{backgroundImage:`linear-gradient(90deg,#020812ee,#02081266),url("${bg.image_url}")`}}><strong>{bg.name_ar}</strong><button className="ghost-btn small" disabled={busy} onClick={()=>void toggleBackground(bg)}>{bg.active?"تعطيل":"تفعيل"}</button></div>)}</div>
   </section>
  </div>
  <section className="panel admin-section"><h2>سجل العمليات الإدارية</h2>{audit.length?audit.map(item=><div className="audit-row" key={item.id}><strong>{item.action}</strong><span className="muted tiny">{item.target_type||"—"} · {item.created_at?new Date(item.created_at).toLocaleString():""}</span></div>):<p className="muted">لا توجد عمليات مسجلة حتى الآن.</p>}</section>
 </main>;
}
