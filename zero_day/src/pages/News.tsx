import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import { ArrowRight, Plus, Newspaper, ExternalLink } from "lucide-react";

type FeedNews = { id:string; title:string; summary:string; source_name:string; original_url:string; published_at:string|null; image_url:string|null };
type MemberNews = { id:string; title:string; body:string; image_path:string|null; created_at:string; profiles:{username:string;display_name:string;avatar_url:string|null}|null };

export default function News() {
  const db=getSupabase(), navigate=useNavigate();
  const [automatic,setAutomatic]=useState<FeedNews[]>([]);
  const [community,setCommunity]=useState<MemberNews[]>([]);
  const [userId,setUserId]=useState("");
  const [title,setTitle]=useState(""); const [body,setBody]=useState("");
  const [image,setImage]=useState<File|null>(null); const [busy,setBusy]=useState(false);
  const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [showForm,setShowForm]=useState(false);
  useEffect(()=>{let live=true;(async()=>{
    const {data:{user}}=await db.auth.getUser(); if(!user){navigate("/login");return;} if(live)setUserId(user.id);
    const [a,c]=await Promise.all([
      db.from("news").select("id,title,summary,source_name,original_url,published_at,image_url").eq("status","published").order("published_at",{ascending:false}).limit(40),
      db.from("community_news").select("id,title,body,image_path,created_at,profiles(username,display_name,avatar_url)").eq("status","published").order("created_at",{ascending:false}).limit(40)
    ]);
    if(!live)return;if(!a.error)setAutomatic((a.data??[]) as FeedNews[]);if(!c.error)setCommunity((c.data??[]) as unknown as MemberNews[]);
    if(a.error||c.error)setError("تعذر تحميل بعض الأخبار. حدّث الصفحة وحاول مجدداً.");
  })();return()=>{live=false}},[navigate]);
  async function submit(e:FormEvent){e.preventDefault();if(!userId)return;
    if(title.trim().length<8||body.trim().length<20){setError("العنوان 8 أحرف على الأقل والخبر 20 حرفاً.");return;}
    if(image&&(!["image/jpeg","image/png","image/webp"].includes(image.type)||image.size>10*1024*1024)){setError("الصورة JPG أو PNG أو WebP وبحد أقصى 10MB.");return;}
    setBusy(true);setError("");setNotice("");let imagePath:string|null=null;
    if(image){const ext=image.type==="image/png"?"png":image.type==="image/webp"?"webp":"jpg";imagePath=userId+"/"+crypto.randomUUID()+"."+ext;
      const up=await db.storage.from("community-news-media").upload(imagePath,image,{contentType:image.type,cacheControl:"3600"});if(up.error){setError(up.error.message);setBusy(false);return;}}
    const {error:err}=await db.from("community_news").insert({author_id:userId,title:title.trim(),body:body.trim(),image_path:imagePath,status:"published"});
    if(err){if(imagePath)await db.storage.from("community-news-media").remove([imagePath]);setError(err.message);}
    else{setTitle("");setBody("");setImage(null);setShowForm(false);setNotice("تم نشر خبرك في أخبار الأعضاء.");}
    setBusy(false);
  }
  function imageUrl(path:string|null){return path?db.storage.from("community-news-media").getPublicUrl(path).data.publicUrl:null;}
  return <main className="zd-content-page zd-news-page" dir="rtl">
    <header className="zd-content-header"><Link to="/home" className="zd-back-link"><ArrowRight size={16}/> رجوع</Link><div><span className="zd-eyebrow">ZERO DAY / LIVE DESK</span><h1><Newspaper size={23}/> الأخبار</h1><p>آخر الأخبار التقنية والأمنية من مصادرها، وأخبار المجتمع</p></div><button className="zd-primary" onClick={()=>setShowForm(v=>!v)}><Plus size={16}/> أضف خبراً</button></header>
    {error&&<p className="zd-error">{error}</p>}{notice&&<p className="zd-success">{notice}</p>}
    {showForm&&<form className="zd-news-form" onSubmit={submit}><h2>نشر خبر للمراجعة</h2><input required minLength={8} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="عنوان الخبر"/><textarea required minLength={20} maxLength={6000} rows={5} value={body} onChange={e=>setBody(e.target.value)} placeholder="اكتب تفاصيل الخبر ومصدره إن وجد..."/><label className="zd-upload-label">صورة الخبر<input type="file" accept="image/jpeg,image/png,image/webp" onInput={e=>setImage(e.currentTarget.files?.[0]??null)} onChange={e=>setImage(e.currentTarget.files?.[0]??null)}/></label>{image&&<span className="zd-muted">{image.name}</span>}<div className="zd-form-actions"><button className="zd-primary" disabled={busy}>{busy?"جارٍ الإرسال...":"إرسال للمراجعة"}</button><button type="button" className="zd-secondary" onClick={()=>setShowForm(false)}>إلغاء</button></div></form>}
    <section className="zd-news-section"><div className="zd-section-heading"><div><span className="zd-eyebrow">AUTOMATED FEED</span><h2>الأخبار التلقائية</h2></div><span className="zd-live-dot">تتحدث تلقائياً</span></div>
      {automatic.length===0?<p className="zd-empty">لا توجد أخبار تلقائية منشورة حالياً.</p>:<div className="zd-news-grid">{automatic.map(item=><article className="zd-news-card" key={item.id}>{item.image_url?<img src={item.image_url} loading="lazy" alt=""/>:<div className="zd-news-placeholder">ZERO DAY NEWS</div>}<div className="zd-news-card-body"><span className="zd-source">{item.source_name}</span><h3>{item.title}</h3><p>{item.summary}</p><div className="zd-news-meta"><time>{item.published_at?new Date(item.published_at).toLocaleString("ar",{dateStyle:"medium",timeStyle:"short"}):""}</time><a href={item.original_url} target="_blank" rel="noreferrer"><><ExternalLink size={14}/> المصدر</></a></div></div></article>)}</div>}
    </section>
    <section className="zd-news-section"><div className="zd-section-heading"><div><span className="zd-eyebrow">COMMUNITY REPORTS</span><h2>أخبار الأعضاء</h2></div></div>
      {community.length===0?<p className="zd-empty">لا توجد أخبار أعضاء منشورة بعد.</p>:<div className="zd-member-news-list">{community.map(item=><article className="zd-member-news" key={item.id}>{imageUrl(item.image_path)&&<img src={imageUrl(item.image_path)!} loading="lazy" alt=""/>}<div><span className="zd-source">من المجتمع · @{item.profiles?.username||"member"}</span><h3>{item.title}</h3><p>{item.body}</p><time>{new Date(item.created_at).toLocaleString("ar",{dateStyle:"medium",timeStyle:"short"})}</time></div></article>)}</div>}
    </section>
  </main>;
}
