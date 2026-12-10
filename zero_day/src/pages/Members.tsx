import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";
import { getMemberNameFrameClass, type MemberCosmetics } from "../components/CosmeticAvatar";
import NameBadge from "../components/NameBadge";

type Rank={id:string;slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number};
type Person={id:string;username:string;display_name:string;avatar_url:string|null;bio:string;rank_id:string|null;ranks:Rank|null;member_cosmetics:MemberCosmetics & {equipped_name_badge?:string}};

export default function Members(){
 const navigate=useNavigate();
 const [members,setMembers]=useState<Person[]>([]);
 const [following,setFollowing]=useState<string[]>([]);
 const [userId,setUserId]=useState("");
 const [query,setQuery]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
  const db=getSupabase();const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){navigate("/login",{replace:true});return;}
  const [p,f]=await Promise.all([
   db.from("profiles").select("id,username,display_name,avatar_url,bio,rank_id,ranks(id,slug,name_ar,color,frame_style,icon,animated,priority),member_cosmetics(equipped_name_color,equipped_profile_effect,equipped_name_badge)").eq("status","active").order("created_at",{ascending:false}).limit(500),
   db.from("follows").select("following_id").eq("follower_id",user.id)
  ]);
  if(!alive)return;
  if(p.error)setError(p.error.message);else setMembers((p.data??[]) as unknown as Person[]);
  if(f.error)setError(f.error.message);else setFollowing((f.data??[]).map(x=>x.following_id));
  setUserId(user.id);setLoading(false);
 })();return()=>{alive=false;};},[navigate]);
 const filtered=useMemo(()=>members.filter(p=>(p.username+" "+p.display_name+" "+p.bio).toLocaleLowerCase().includes(query.toLocaleLowerCase())),[members,query]);
 async function toggle(id:string){
  if(!userId||id===userId)return;setBusy(id);setError("");
  const active=following.includes(id);
  const result=active?await getSupabase().from("follows").delete().eq("follower_id",userId).eq("following_id",id):await getSupabase().from("follows").insert({follower_id:userId,following_id:id});
  if(result.error)setError(result.error.message);else setFollowing(old=>active?old.filter(x=>x!==id):[...old,id]);
  setBusy("");
 }
 return <main className="members-shell">
  <header className="chat-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">COMMUNITY DIRECTORY</span><h1>أعضاء المجتمع</h1></div><Link className="ghost-btn small" to="/home">الرئيسية</Link></header>
  <section className="panel members-intro"><div><h2>مجتمع ZERO DAY</h2><p className="muted">تصفح الأعضاء وافتح ملفاتهم الشخصية وتابع ما ينشرونه.</p></div><strong className="members-count">{members.length} عضو</strong><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="تصفية الأعضاء بالاسم أو اسم المستخدم…" aria-label="تصفية الأعضاء"/></section>
  {error&&<p className="notice" role="alert">{error}</p>}
  {loading?<div className="panel empty">جارٍ تحميل الأعضاء…</div>:filtered.length===0?<div className="panel empty">لا توجد نتائج مطابقة.</div>:<section className="members-grid">{filtered.map(p=><article className="panel member-card" key={p.id}>
   <Link className="member-main" to={"/profile/"+encodeURIComponent(p.username)}><span className="avatar member-avatar">{p.avatar_url?<img src={p.avatar_url} alt=""/>:(p.display_name||p.username).slice(0,1).toUpperCase()}</span><span className="member-copy"><strong className={getMemberNameFrameClass(p.member_cosmetics)}>{p.display_name||p.username}</strong><NameBadge slug={p.member_cosmetics?.equipped_name_badge}/><small>@{p.username}</small></span></Link>
   {p.ranks&&<RankBadge rank={p.ranks}/>}
   <p className="muted member-bio">{p.bio||"لم يضف نبذة بعد."}</p>
   <div className="member-actions"><Link className="ghost-btn small" to={"/profile/"+encodeURIComponent(p.username)}>عرض الملف</Link>{p.id!==userId&&<button className="primary-btn small" disabled={busy===p.id} onClick={()=>void toggle(p.id)}>{following.includes(p.id)?"إلغاء المتابعة":"متابعة"}</button>}</div>
  </article>)}</section>}
 </main>;
}
