import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

type Reel = {id:string;author_id:string;video_path:string;caption:string;duration_seconds:number;created_at:string;profiles:{username:string;display_name:string;avatar_url:string|null}|null};
type Comment = {id:string;reel_id:string;body:string;author_id:string;created_at:string;profiles:{username:string;display_name:string;avatar_url:string|null}|null};
const db=getSupabase();
export default function Reels(){
 const navigate=useNavigate();const {username:targetUsername}=useParams();const [viewingName,setViewingName]=useState("");const [uid,setUid]=useState("");const [items,setItems]=useState<Reel[]>([]);
 const [likes,setLikes]=useState<{reel_id:string;user_id:string}[]>([]);const [reposts,setReposts]=useState<{reel_id:string;user_id:string}[]>([]);
 const [comments,setComments]=useState<Comment[]>([]);const [caption,setCaption]=useState("");const [file,setFile]=useState<File|null>(null);const [previewUrl,setPreviewUrl]=useState("");
 const [duration,setDuration]=useState(0);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const [notice,setNotice]=useState("");const [composer,setComposer]=useState(false);const [commentOpen,setCommentOpen]=useState<string|null>(null);
 const [draft,setDraft]=useState("");const [seen,setSeen]=useState<string[]>([]);const videoRefs=useRef<Record<string,HTMLVideoElement|null>>({});
 const load=useCallback(async()=>{const {data:{user}}=await db.auth.getUser();if(!user){navigate("/login");return;}setUid(user.id);
   let targetId:string|null=null;
   if(targetUsername){const {data:target,error:targetError}=await db.from("profiles").select("id,username").eq("username",targetUsername).maybeSingle();if(targetError||!target){setError("تعذر العثور على حساب العضو.");return;}targetId=target.id;setViewingName(target.username);}else setViewingName("");
   let reelQuery=db.from("reels").select("id,author_id,video_path,caption,duration_seconds,created_at,profiles(username,display_name,avatar_url)").order("created_at",{ascending:false}).limit(30);
   if(targetId)reelQuery=reelQuery.eq("author_id",targetId);
   const [r,l,p,c]=await Promise.all([
    reelQuery,
    db.from("reel_likes").select("reel_id,user_id"),db.from("reel_reposts").select("reel_id,user_id"),
    db.from("reel_comments").select("id,reel_id,body,author_id,created_at,profiles(username,display_name,avatar_url)").order("created_at",{ascending:true}).limit(200)
   ]);
   if(r.error){setError(r.error.message);return;}setItems((r.data??[]) as unknown as Reel[]);if(!l.error)setLikes(l.data??[]);if(!p.error)setReposts(p.data??[]);if(!c.error)setComments((c.data??[]) as unknown as Comment[]);
 },[navigate,targetUsername]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)},[previewUrl]);
 useEffect(()=>{const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{const el=entry.target as HTMLVideoElement;if(entry.isIntersecting&&entry.intersectionRatio>.7){void el.play().catch(()=>{});}else el.pause()}),{threshold:[.2,.7]});
   Object.values(videoRefs.current).forEach(el=>{if(el)observer.observe(el)});return()=>observer.disconnect()},[items]);
 async function publish(e:FormEvent){e.preventDefault();if(!uid||!file)return;
   if(!["video/mp4","video/webm","video/quicktime"].includes(file.type)){setError("الصيغ المسموحة MP4 أو WebM أو MOV.");return;}
   if(file.size>200*1024*1024){setError("حجم الفيديو يتجاوز الحد المسموح 200MB.");return;}
   if(duration<1||duration>180){setError("مدة الفيديو يجب ألا تتجاوز 3 دقائق.");return;}
   setBusy(true);setError("");const ext=file.type==="video/webm"?"webm":file.type==="video/quicktime"?"mov":"mp4";const path=uid+"/"+crypto.randomUUID()+"."+ext;
   const up=await db.storage.from("reels-media").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
   if(up.error){setError(up.error.message);setBusy(false);return;}
   const {error:err}=await db.from("reels").insert({author_id:uid,video_path:path,caption:caption.trim(),duration_seconds:Math.round(duration)});
   if(err){await db.storage.from("reels-media").remove([path]);setError(err.message);}else{setCaption("");setFile(null);setPreviewUrl("");setDuration(0);setComposer(false);setNotice("تم نشر الفيديو في الريلز فقط، ولن يظهر كمنشور في المنتدى.");await load();}
   setBusy(false);
 }
 async function toggleLike(id:string){const exists=likes.some(x=>x.reel_id===id&&x.user_id===uid);const result=exists?await db.from("reel_likes").delete().eq("reel_id",id).eq("user_id",uid):await db.from("reel_likes").insert({reel_id:id,user_id:uid});if(result.error)setError(result.error.message);else setLikes(v=>exists?v.filter(x=>!(x.reel_id===id&&x.user_id===uid)):[...v,{reel_id:id,user_id:uid}]);}
 async function toggleRepost(id:string){const exists=reposts.some(x=>x.reel_id===id&&x.user_id===uid);const result=exists?await db.from("reel_reposts").delete().eq("reel_id",id).eq("user_id",uid):await db.from("reel_reposts").insert({reel_id:id,user_id:uid});if(result.error)setError(result.error.message);else setReposts(v=>exists?v.filter(x=>!(x.reel_id===id&&x.user_id===uid)):[...v,{reel_id:id,user_id:uid}]);}
 async function addComment(e:FormEvent){e.preventDefault();if(!commentOpen||!draft.trim())return;const {error:err}=await db.from("reel_comments").insert({reel_id:commentOpen,author_id:uid,body:draft.trim()});if(err)setError(err.message);else{setDraft("");const {data}=await db.from("reel_comments").select("id,reel_id,body,author_id,created_at,profiles(username,display_name,avatar_url)").eq("reel_id",commentOpen).order("created_at");setComments(v=>[...v.filter(x=>x.reel_id!==commentOpen),...((data??[]) as unknown as Comment[])]);}}
 const videoUrl=(path:string)=>db.storage.from("reels-media").getPublicUrl(path).data.publicUrl;
 function onVideoSelect(f:File|null){if(previewUrl)URL.revokeObjectURL(previewUrl);setFile(f);setPreviewUrl(f?URL.createObjectURL(f):"");setDuration(0);}
 const visible=items.filter(x=>!seen.includes(x.id));
 return <main className="zd-reels-page" dir="rtl">
  <header className="zd-reels-top"><button onClick={()=>navigate(-1)} aria-label="رجوع">← رجوع</button><strong>ZERO DAY <span>REELS</span>{viewingName&&<small className="zd-reels-viewing"> · @{viewingName}</small>}</strong><button className="zd-reels-publish" onClick={()=>setComposer(v=>!v)}>＋ نشر</button></header>
  {error&&<div className="zd-reels-alert">{error}</div>}{notice&&<div className="zd-reels-notice">{notice}</div>}
  {composer&&<form className="zd-reels-composer" onSubmit={publish}><h2>انشر ريل جديد</h2><label className="zd-upload-label">اختر فيديو (حتى 3 دقائق، 200MB)<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>onVideoSelect(e.target.files?.[0]??null)} required/></label>{file&&<video className="zd-reel-preview" src={previewUrl||undefined} controls playsInline onLoadedMetadata={e=>setDuration(e.currentTarget.duration)}/>}<textarea maxLength={500} rows={2} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="اكتب وصفاً للفيديو..."/><p className="zd-muted">المدة: {duration?Math.floor(duration/60)+" دقيقة و "+Math.floor(duration%60)+" ثانية":"سيتم فحصها بعد اختيار الفيديو"}</p><div className="zd-form-actions"><button className="zd-primary" disabled={busy||!file||duration<1||duration>180}>{busy?"جارٍ الرفع...":"نشر الفيديو"}</button><button type="button" className="zd-secondary" onClick={()=>setComposer(false)}>إغلاق</button></div><small className="zd-muted">اسمك وصورتك من ملفك الأساسي ولا يمكن تعديلهما هنا. الفيديو ينشر في الريلز فقط.</small></form>}
  <section className="zd-reels-feed" aria-label="فيديوهات الريلز">
   {visible.length===0?<div className="zd-reels-empty"><b>{viewingName?"لا توجد مقاطع لهذا العضو":"انتهت الفيديوهات الجديدة"}</b><p>{viewingName?"لم ينشر هذا العضو مقاطع بعد.":"شاهدت كل المقاطع المتاحة في هذه الزيارة. ارجع للصفحة لاحقاً لمشاهدة الجديد."}</p></div>:visible.map(reel=><article className="zd-reel" key={reel.id}><video ref={el=>{videoRefs.current[reel.id]=el}} src={videoUrl(reel.video_path)} playsInline preload="metadata" controls onEnded={()=>setSeen(v=>v.includes(reel.id)?v:[...v,reel.id])} onError={()=>setError("تعذر تشغيل أحد الفيديوهات.")}/><div className="zd-reel-shade"/><div className="zd-reel-info"><Link to={"/reels/"+encodeURIComponent(reel.profiles?.username||"")} className="zd-reel-author"><img src={reel.profiles?.avatar_url||""} alt=""/><span>{reel.profiles?.display_name||reel.profiles?.username||"عضو"} <small>@{reel.profiles?.username||"member"}</small></span></Link>{reel.caption&&<p>{reel.caption}</p>}<small>{new Date(reel.created_at).toLocaleDateString("ar")}</small></div><div className="zd-reel-actions"><button className={likes.some(x=>x.reel_id===reel.id&&x.user_id===uid)?"active":""} onClick={()=>void toggleLike(reel.id)}>♥<small>{likes.filter(x=>x.reel_id===reel.id).length}</small></button><button onClick={()=>setCommentOpen(commentOpen===reel.id?null:reel.id)}>▢<small>{comments.filter(x=>x.reel_id===reel.id).length}</small></button><button className={reposts.some(x=>x.reel_id===reel.id&&x.user_id===uid)?"active":""} onClick={()=>void toggleRepost(reel.id)}>↻<small>{reposts.filter(x=>x.reel_id===reel.id).length}</small></button>{reel.author_id===uid&&<button onClick={async()=>{if(!confirm("حذف هذا الريل؟"))return;const {error:err}=await db.from("reels").delete().eq("id",reel.id);if(err)setError(err.message);else{await db.storage.from("reels-media").remove([reel.video_path]);setItems(v=>v.filter(x=>x.id!==reel.id));}}}>⌫<small>حذف</small></button>}</div>
    {commentOpen===reel.id&&<aside className="zd-reel-comments"><div className="zd-reel-comments-head"><b>التعليقات</b><button onClick={()=>setCommentOpen(null)}>×</button></div><div className="zd-reel-comments-list">{comments.filter(x=>x.reel_id===reel.id).map(c=><p key={c.id}><b>{c.profiles?.display_name||c.profiles?.username||"عضو"}</b> {c.body}</p>)}</div><form onSubmit={addComment}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1000} placeholder="اكتب تعليقاً..."/><button disabled={!draft.trim()}>إرسال</button></form></aside>}
   </article>)}
  </section>
 </main>;
}
