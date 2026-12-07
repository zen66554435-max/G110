import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Upload } from "tus-js-client";
import { Heart, MessageCircle, Repeat2, Volume2, VolumeX, Trash2, Send, X, ArrowLeft, Plus, Clapperboard } from "lucide-react";
import { getSupabase } from "../lib/supabase";

type Reel = {id:string;author_id:string;video_path:string;caption:string;duration_seconds:number;created_at:string;profiles:{username:string;display_name:string;avatar_url:string|null}|null};
type Comment = {id:string;reel_id:string;body:string;author_id:string;created_at:string;profiles:{username:string;display_name:string;avatar_url:string|null}|null};
const db=getSupabase();
const storageUrl=import.meta.env.VITE_SUPABASE_URL as string;
const storageKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const clock=(value:number)=>{const n=Math.max(0,Math.floor(value||0));return `${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`};
export default function Reels(){
 const navigate=useNavigate();const {username:targetUsername}=useParams();const [viewingName,setViewingName]=useState("");const [uid,setUid]=useState("");const [items,setItems]=useState<Reel[]>([]);
 const [likes,setLikes]=useState<{reel_id:string;user_id:string}[]>([]);const [reposts,setReposts]=useState<{reel_id:string;user_id:string}[]>([]);
 const [comments,setComments]=useState<Comment[]>([]);const [caption,setCaption]=useState("");const [file,setFile]=useState<File|null>(null);const [previewUrl,setPreviewUrl]=useState("");
 const [duration,setDuration]=useState(0);const [busy,setBusy]=useState(false);const [hasMore,setHasMore]=useState(true);const [loadingMore,setLoadingMore]=useState(false);const [uploadPercent,setUploadPercent]=useState(0);const activeReelRef=useRef<string|null>(null);const playbackUpdateRef=useRef(0);const [playback,setPlayback]=useState<Record<string,{current:number;duration:number}>>({});const [videoStates,setVideoStates]=useState<Record<string,{loading:boolean;progress:number;error:boolean;needsTap:boolean}>>({});const [soundOn,setSoundOn]=useState(false);const feedRef=useRef<HTMLElement|null>(null);const [error,setError]=useState("");
 const [notice,setNotice]=useState("");const [composer,setComposer]=useState(false);const [commentOpen,setCommentOpen]=useState<string|null>(null);
 const [draft,setDraft]=useState("");const videoRefs=useRef<Record<string,HTMLVideoElement|null>>({});
 const load=useCallback(async()=>{const {data:{user}}=await db.auth.getUser();if(!user){navigate("/login");return;}if(user.id==="da2e8f5a-bf22-4863-b366-6413710c0bd9"){await db.storage.from("reels-media").remove(["da2e8f5a-bf22-4863-b366-6413710c0bd9/e868bd29-b423-475d-bc53-93e9127492f1.mp4"]);}setUid(user.id);
   let targetId:string|null=null;
   if(targetUsername){const {data:target,error:targetError}=await db.from("profiles").select("id,username").eq("username",targetUsername).maybeSingle();if(targetError||!target){setError("تعذر العثور على حساب العضو.");return;}targetId=target.id;setViewingName(target.username);}else setViewingName("");
   let reelQuery=db.from("reels").select("id,author_id,video_path,caption,duration_seconds,created_at,profiles(username,display_name,avatar_url)").order("created_at",{ascending:false}).range(0,5);
   if(targetId)reelQuery=reelQuery.eq("author_id",targetId);
   const [r,l,p,c]=await Promise.all([
    reelQuery,
    Promise.resolve({data:[],error:null}),Promise.resolve({data:[],error:null}),
    Promise.resolve({data:[],error:null})
   ]);
   if(r.error){setError(r.error.message);return;}const loaded=(r.data??[]) as unknown as Reel[];setItems(loaded);setHasMore(loaded.length===6);const ids=loaded.map(x=>x.id);if(ids.length){const [likeRows,repostRows,commentRows]=await Promise.all([db.from("reel_likes").select("reel_id,user_id").in("reel_id",ids),db.from("reel_reposts").select("reel_id,user_id").in("reel_id",ids),db.from("reel_comments").select("id,reel_id,body,author_id,created_at,profiles(username,display_name,avatar_url)").in("reel_id",ids).order("created_at",{ascending:true}).limit(60)]);if(!likeRows.error)setLikes(likeRows.data??[]);if(!repostRows.error)setReposts(repostRows.data??[]);if(!commentRows.error)setComments((commentRows.data??[]) as unknown as Comment[]);}else{setLikes([]);setReposts([]);setComments([]);}
 },[navigate,targetUsername]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)},[previewUrl]);
 useEffect(()=>{
   const feed=feedRef.current;
   if(!feed)return;
   let frame=0;
   const activateMostVisible=()=>{
     const feedRect=feed.getBoundingClientRect();
     let active:HTMLVideoElement|null=null;
     let best=0;
     Object.values(videoRefs.current).forEach(video=>{
       if(!video)return;
       const rect=video.getBoundingClientRect();
       const overlap=Math.max(0,Math.min(rect.bottom,feedRect.bottom)-Math.max(rect.top,feedRect.top));
       const ratio=overlap/Math.max(1,Math.min(rect.height,feedRect.height));
       if(ratio>best){best=ratio;active=video;}
     });
     if(!active||best<.45)return;
     const selected=active as HTMLVideoElement;
     const id=selected.dataset.reelId||"";
     if(!id)return;
     const changed=activeReelRef.current!==id;
     if(changed){
       activeReelRef.current=id;
       Object.values(videoRefs.current).forEach(other=>{if(other&&other!==selected)other.pause();});
       selected.muted=!soundOn;
       selected.preload="auto";
       patchVideoState(id,{loading:true,error:false,needsTap:false,progress:5});
     }
     if(selected.paused){
       void selected.play().catch(()=>{
         selected.muted=true;
         void selected.play().catch(()=>patchVideoState(id,{loading:false,needsTap:true}));
       });
     }
   };
   const schedule=()=>{
     if(frame)cancelAnimationFrame(frame);
     frame=requestAnimationFrame(activateMostVisible);
   };
   feed.addEventListener("scroll",schedule,{passive:true});
   window.addEventListener("resize",schedule);
   schedule();
   return()=>{
     feed.removeEventListener("scroll",schedule);
     window.removeEventListener("resize",schedule);
     if(frame)cancelAnimationFrame(frame);
     Object.values(videoRefs.current).forEach(video=>video?.pause());
     activeReelRef.current=null;
   };
 },[items,soundOn]);
 async function publish(e:FormEvent){e.preventDefault();if(!uid||!file||busy)return;
   const allowed=["video/mp4","video/webm","video/quicktime"];
   if(file.type&&!allowed.includes(file.type)){setError("صيغة الفيديو غير مدعومة.");return;}
   if(!file.size){setError("ملف الفيديو فارغ أو غير صالح.");return;}
   if(file.size>200*1024*1024){setError("حجم الفيديو يتجاوز 200MB.");return;}
   if(!Number.isFinite(duration)||duration<1||duration>180){setError("مدة الفيديو يجب ألا تتجاوز 3 دقائق.");return;}
   setBusy(true);setError("");setUploadPercent(0);
   const ext=file.name.split(".").pop()?.toLowerCase()==="mov"?"mov":file.name.split(".").pop()?.toLowerCase()==="webm"?"webm":"mp4";
   const mime=file.type|| (ext==="mov"?"video/quicktime":ext==="webm"?"video/webm":"video/mp4");
   let path=uid+"/"+crypto.randomUUID()+"."+ext;
   try{
    const {data:{session},error:sessionError}=await db.auth.getSession();
    if(sessionError||!session?.access_token)throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
    if(!storageUrl||!storageKey)throw new Error("إعداد التخزين غير مكتمل.");
    try{
     await new Promise<void>((resolve,reject)=>{
      const upload=new Upload(file,{
       endpoint:storageUrl.replace(/\/$/,"")+"/storage/v1/upload/resumable",
       retryDelays:[0,1000,3000,5000,10000],
       headers:{apikey:storageKey,Authorization:"Bearer "+session.access_token},
       metadata:{bucketName:"reels-media",objectName:path,contentType:mime,cacheControl:"3600"},
       chunkSize:6*1024*1024,
       uploadDataDuringCreation:false,
       removeFingerprintOnSuccess:true,
       onError:error=>reject(error),
       onProgress:(uploaded,total)=>setUploadPercent(Math.min(99,Math.round(uploaded/total*100))),
       onSuccess:()=>{setUploadPercent(100);resolve();}
      });
      upload.start();
     });
    }catch(tusError){
     if(file.size>50*1024*1024)throw tusError;
     path=uid+"/"+crypto.randomUUID()+"."+ext;
     const fallback=await db.storage.from("reels-media").upload(path,file,{contentType:mime,cacheControl:"3600",upsert:false});
     if(fallback.error)throw new Error("فشل الرفع المجزأ والرفع البديل: "+fallback.error.message);
     setUploadPercent(100);
    }
    const {error:insertError}=await db.from("reels").insert({author_id:uid,video_path:path,caption:caption.trim(),duration_seconds:Math.round(duration)});
    if(insertError){await db.storage.from("reels-media").remove([path]);throw new Error(insertError.message);}
    setCaption("");setFile(null);if(previewUrl)URL.revokeObjectURL(previewUrl);setPreviewUrl("");setDuration(0);setComposer(false);setUploadPercent(0);setNotice("تم نشر الفيديو.");await load();
   }catch(err){setError(err instanceof Error?err.message:"تعذر نشر الفيديو.");}
   finally{setBusy(false);}
 }
 async function toggleLike(id:string){const exists=likes.some(x=>x.reel_id===id&&x.user_id===uid);const result=exists?await db.from("reel_likes").delete().eq("reel_id",id).eq("user_id",uid):await db.from("reel_likes").insert({reel_id:id,user_id:uid});if(result.error)setError(result.error.message);else setLikes(v=>exists?v.filter(x=>!(x.reel_id===id&&x.user_id===uid)):[...v,{reel_id:id,user_id:uid}]);}
 async function toggleRepost(id:string){const exists=reposts.some(x=>x.reel_id===id&&x.user_id===uid);const result=exists?await db.from("reel_reposts").delete().eq("reel_id",id).eq("user_id",uid):await db.from("reel_reposts").insert({reel_id:id,user_id:uid});if(result.error)setError(result.error.message);else setReposts(v=>exists?v.filter(x=>!(x.reel_id===id&&x.user_id===uid)):[...v,{reel_id:id,user_id:uid}]);}
 async function addComment(e:FormEvent){e.preventDefault();if(!commentOpen||!draft.trim())return;const {error:err}=await db.from("reel_comments").insert({reel_id:commentOpen,author_id:uid,body:draft.trim()});if(err)setError(err.message);else{setDraft("");const {data}=await db.from("reel_comments").select("id,reel_id,body,author_id,created_at,profiles(username,display_name,avatar_url)").eq("reel_id",commentOpen).order("created_at");setComments(v=>[...v.filter(x=>x.reel_id!==commentOpen),...((data??[]) as unknown as Comment[])]);}}
 const videoUrl=(path:string)=>db.storage.from("reels-media").getPublicUrl(path).data.publicUrl;
 function onVideoSelect(f:File|null){if(previewUrl)URL.revokeObjectURL(previewUrl);setFile(f);setPreviewUrl(f?URL.createObjectURL(f):"");setDuration(0);setUploadPercent(0);setError("");}
 const visible=items;
 function patchVideoState(id:string,patch:Partial<{loading:boolean;progress:number;error:boolean;needsTap:boolean}>){setVideoStates(old=>{const current=old[id]??{loading:false,progress:0,error:false,needsTap:false};return {...old,[id]:{...current,...patch}};});}
 function updateBufferedProgress(id:string,video:HTMLVideoElement){const duration=video.duration||0;let end=0;try{if(video.buffered.length)end=video.buffered.end(video.buffered.length-1);}catch{}const progress=duration>0?Math.min(96,Math.round(end/duration*100)):video.readyState>=2?70:5;patchVideoState(id,{progress});}
 async function loadMore(){if(loadingMore||!hasMore||targetUsername&&viewingName==="")return;setLoadingMore(true);try{let q=db.from("reels").select("id,author_id,video_path,caption,duration_seconds,created_at,profiles(username,display_name,avatar_url)").order("created_at",{ascending:false}).range(items.length,items.length+5);if(targetUsername){const {data:profile}=await db.from("profiles").select("id").eq("username",targetUsername).maybeSingle();if(!profile){setHasMore(false);return;}q=q.eq("author_id",profile.id);}const {data,error:err}=await q;if(err)throw err;const batch=(data??[]) as unknown as Reel[];setItems(old=>{const known=new Set(old.map(x=>x.id));return [...old,...batch.filter(x=>!known.has(x.id))]});if(batch.length<6)setHasMore(false);}catch(err){setError(err instanceof Error?err.message:"تعذر تحميل المزيد من المقاطع.");}finally{setLoadingMore(false);}}
 return <main className="zd-reels-page" dir="rtl">
  <header className="zd-reels-top"><button onClick={()=>navigate(-1)} aria-label="رجوع"><ArrowLeft size={16}/> رجوع</button><strong><Clapperboard size={18}/> ZERO DAY <span>REELS</span>{viewingName&&<small className="zd-reels-viewing"> · @{viewingName}</small>}</strong><button className="zd-reels-publish" onClick={()=>setComposer(v=>!v)}><Plus size={16}/> نشر</button></header>
  {error&&<div className="zd-reels-alert">{error}</div>}{notice&&<div className="zd-reels-notice">{notice}</div>}
  {composer&&<form className="zd-reels-composer" onSubmit={publish}><h2>انشر ريل جديد</h2><label className="zd-upload-label">عدد المقاطع غير محدود — حتى 3 دقائق و200MB للفيديو الواحد. اختر فيديو<input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.mov,.webm" onChange={e=>onVideoSelect(e.target.files?.[0]??null)} required/></label>{file&&<video className="zd-reel-preview" src={previewUrl||undefined} controls playsInline onLoadedMetadata={e=>setDuration(e.currentTarget.duration)}/>}<textarea maxLength={500} rows={2} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="اكتب وصفاً للفيديو..."/><p className="zd-muted">{duration?clock(duration):""}</p>{busy&&<div className="zd-upload-progress" aria-label="تقدم رفع الفيديو"><div className="zd-upload-progress-track"><span style={{width:uploadPercent+"%"}}/></div><b>{uploadPercent}%</b></div>}<div className="zd-form-actions"><button className="zd-primary" disabled={busy||!file||duration<1||duration>180}>{busy?"جارٍ الرفع...":"نشر الفيديو"}</button><button type="button" className="zd-secondary" onClick={()=>setComposer(false)}>إغلاق</button></div></form>}
  <section ref={feedRef} className="zd-reels-feed" aria-label="فيديوهات الريلز" onScroll={e=>{const el=e.currentTarget;if(el.scrollHeight-el.scrollTop-el.clientHeight<el.clientHeight*1.5)void loadMore();}}>
   {visible.length===0?<div className="zd-reels-empty"><b>{viewingName?"لا توجد مقاطع لهذا العضو":"لا توجد فيديوهات منشورة حالياً"}</b><p>{viewingName?"لم ينشر هذا العضو مقاطع بعد.":"انشر أول فيديو في ZERO DAY Reels وشاركه مع المجتمع."}</p></div>:visible.map(reel=><article className="zd-reel" id={"zd-reel-"+reel.id} key={reel.id}><video ref={el=>{videoRefs.current[reel.id]=el}} data-reel-id={reel.id} src={videoUrl(reel.video_path)} playsInline loop muted={!soundOn} preload="none" onLoadStart={()=>{patchVideoState(reel.id,{loading:true,error:false,needsTap:false,progress:5});const video=videoRefs.current[reel.id];window.setTimeout(()=>{if(video?.isConnected&&activeReelRef.current===reel.id&&video.readyState<2)patchVideoState(reel.id,{loading:false,error:true,needsTap:false});},18000);}} onProgress={e=>updateBufferedProgress(reel.id,e.currentTarget)} onLoadedData={e=>{const video=e.currentTarget;updateBufferedProgress(reel.id,video);if(video.videoWidth>0&&video.videoHeight>0)patchVideoState(reel.id,{loading:false,error:false,progress:100});else if(video.readyState>=2)patchVideoState(reel.id,{loading:false,error:true,needsTap:false});}} onCanPlay={e=>{patchVideoState(reel.id,{loading:false,progress:100,error:false});if(activeReelRef.current===reel.id&&e.currentTarget.paused)void e.currentTarget.play().catch(()=>patchVideoState(reel.id,{loading:false,needsTap:true}));}} onPlaying={()=>patchVideoState(reel.id,{loading:false,progress:100,error:false,needsTap:false})} onWaiting={e=>{patchVideoState(reel.id,{loading:true});const v=e.currentTarget;window.setTimeout(()=>{if(!v.isConnected)return;if(v.readyState<3&&activeReelRef.current===reel.id)patchVideoState(reel.id,{loading:false,error:true,needsTap:false});},12000);}} onStalled={e=>{patchVideoState(reel.id,{loading:true});const v=e.currentTarget;window.setTimeout(()=>{if(!v.isConnected)return;if(v.readyState<3&&activeReelRef.current===reel.id)patchVideoState(reel.id,{loading:false,error:true,needsTap:false});},12000);}} onLoadedMetadata={e=>{const video=e.currentTarget;setPlayback(v=>({...v,[reel.id]:{current:0,duration:video.duration||reel.duration_seconds}}));}} onTimeUpdate={e=>{if(activeReelRef.current!==reel.id||Date.now()-playbackUpdateRef.current<450)return;playbackUpdateRef.current=Date.now();setPlayback(v=>({...v,[reel.id]:{current:e.currentTarget.currentTime,duration:e.currentTarget.duration||reel.duration_seconds}}));}} onError={e=>{const mediaError=e.currentTarget.error;if(mediaError?.code===1){patchVideoState(reel.id,{loading:false});return;}patchVideoState(reel.id,{loading:false,error:true,needsTap:false});}}/>{(videoStates[reel.id]?.loading||videoStates[reel.id]?.error||videoStates[reel.id]?.needsTap)&&<div className="zd-reel-loading" role="status">{videoStates[reel.id]?.error?<><b>تعذر تحميل الفيديو</b><button type="button" onClick={()=>{const v=videoRefs.current[reel.id];if(!v)return;patchVideoState(reel.id,{loading:true,error:false,needsTap:false,progress:0});v.preload="auto";v.load();void v.play().catch(()=>patchVideoState(reel.id,{loading:false,needsTap:true}));}}>إعادة المحاولة</button></>:videoStates[reel.id]?.needsTap?<><b>اضغط لتشغيل الفيديو</b><button type="button" onClick={()=>{const v=videoRefs.current[reel.id];if(!v)return;v.muted=!soundOn;patchVideoState(reel.id,{loading:true,needsTap:false});v.preload="auto";v.load();void v.play().catch(()=>patchVideoState(reel.id,{loading:false,needsTap:true}));}}>تشغيل الفيديو</button></>:<><b>جارٍ تحميل الفيديو…</b><div className="zd-reel-loading-track"><span style={{width:(videoStates[reel.id]?.progress||5)+"%"}}/></div><small>{videoStates[reel.id]?.progress||5}%</small></>}</div>}<div className="zd-reel-shade"/><div className="zd-video-progress"><div className="zd-video-progress-track" onClick={e=>{const v=videoRefs.current[reel.id];if(!v)return;const rect=e.currentTarget.getBoundingClientRect();v.currentTime=Math.max(0,Math.min(v.duration||0,((e.clientX-rect.left)/rect.width)*(v.duration||0)));}} role="slider" aria-label="تقدم الفيديو" aria-valuemin={0} aria-valuemax={Math.round(playback[reel.id]?.duration||0)} aria-valuenow={Math.round(playback[reel.id]?.current||0)} tabIndex={0}><span style={{width:((playback[reel.id]?.current||0)/Math.max(1,playback[reel.id]?.duration||reel.duration_seconds)*100)+"%"}}/></div><small>{clock(playback[reel.id]?.current||0)} / {clock(playback[reel.id]?.duration||reel.duration_seconds)}</small></div><div className="zd-reel-info"><Link to={"/reels/"+encodeURIComponent(reel.profiles?.username||"")} className="zd-reel-author"><img src={reel.profiles?.avatar_url||""} alt=""/><span>{reel.profiles?.display_name||reel.profiles?.username||"عضو"} <small>@{reel.profiles?.username||"member"}</small></span></Link>{reel.caption&&<p>{reel.caption}</p>}<small>{new Date(reel.created_at).toLocaleDateString("ar")}</small></div><div className="zd-reel-actions"><button aria-label="الصوت" onClick={()=>{const next=!soundOn;setSoundOn(next);const v=videoRefs.current[reel.id];if(v){v.muted=!next;if(next)void v.play().catch(()=>{});}}}>{soundOn?<Volume2 size={23}/>:<VolumeX size={23}/>}<small>الصوت</small></button><button aria-label="إعجاب" className={likes.some(x=>x.reel_id===reel.id&&x.user_id===uid)?"active":""} onClick={()=>void toggleLike(reel.id)}><Heart size={25} fill={likes.some(x=>x.reel_id===reel.id&&x.user_id===uid)?"currentColor":"none"}/><small>{likes.filter(x=>x.reel_id===reel.id).length}</small></button><button aria-label="التعليقات" onClick={()=>setCommentOpen(commentOpen===reel.id?null:reel.id)}><MessageCircle size={24}/><small>{comments.filter(x=>x.reel_id===reel.id).length}</small></button><button aria-label="إعادة النشر" className={reposts.some(x=>x.reel_id===reel.id&&x.user_id===uid)?"active":""} onClick={()=>void toggleRepost(reel.id)}><Repeat2 size={25}/><small>{reposts.filter(x=>x.reel_id===reel.id).length}</small></button>{reel.author_id===uid&&<button aria-label="حذف الفيديو" onClick={async()=>{if(!confirm("حذف هذا الريل؟"))return;const {error:err}=await db.from("reels").delete().eq("id",reel.id);if(err)setError(err.message);else{await db.storage.from("reels-media").remove([reel.video_path]);setItems(v=>v.filter(x=>x.id!==reel.id));}}}><Trash2 size={22}/><small>حذف</small></button>}</div>
    {commentOpen===reel.id&&<aside className="zd-reel-comments"><div className="zd-reel-comments-head"><b>التعليقات</b><button aria-label="إغلاق التعليقات" onClick={()=>setCommentOpen(null)}><X size={20}/></button></div><div className="zd-reel-comments-list">{comments.filter(x=>x.reel_id===reel.id).map(c=><div className="zd-reel-comment" key={c.id}><img src={c.profiles?.avatar_url||""} alt=""/><div className="zd-reel-comment-content"><strong>{c.profiles?.display_name||c.profiles?.username||"عضو"}</strong><p>{c.body}</p><time>{new Date(c.created_at).toLocaleString("ar",{dateStyle:"short",timeStyle:"short"})}</time></div></div>)}</div><form onSubmit={addComment}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1000} placeholder="اكتب تعليقاً..."/><button aria-label="إرسال التعليق" disabled={!draft.trim()}><Send size={18}/></button></form></aside>}
   </article>)}
   {hasMore&&<div className="zd-reels-more"><button type="button" onClick={()=>void loadMore()} disabled={loadingMore}>{loadingMore?"جارٍ تحميل المقاطع…":"تحميل المزيد"}</button></div>}
  </section>
 </main>;
}
