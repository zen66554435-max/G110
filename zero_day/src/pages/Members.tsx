import { useEffect,useState } from "react";
import { Link,useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";

type Rank={slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean};
type Member={id:string;username:string;display_name:string;avatar_url:string|null;bio:string|null;rank_id:string|null;ranks:Rank|Rank[]|null};

export default function Members(){
 const navigate=useNavigate();
 const [members,setMembers]=useState<Member[]>([]);
 const [query,setQuery]=useState("");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
  const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user){navigate("/login",{replace:true});return;}
  const {data,error:err}=await db.from("profiles").select("id,username,display_name,avatar_url,bio,rank_id,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("status","active").order("username").limit(200);
  if(!alive)return;if(err)setError(err.message);else setMembers((data??[]) as unknown as Member[]);setLoading(false);
 })();return()=>{alive=false;};},[navigate]);
 const visible=members.filter(m=>(m.display_name+" "+m.username).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 return <main className="directory-shell"><header className="directory-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">COMMUNITY DIRECTORY</span><h1>أعضاء المجتمع</h1><p className="muted">تصفح الأعضاء وافتح ملفاتهم الشخصية وتابع ما ينشرونه.</p></div><Link className="ghost-btn small" to="/home">العودة للمنتدى</Link></header>
 <section className="panel directory-panel"><div className="directory-tools"><strong>{members.length} عضو</strong><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="تصفية الأعضاء بالاسم أو اسم المستخدم…"/></div>
 {error&&<p className="notice">{error}</p>}{loading?<p className="empty">جارٍ تحميل الأعضاء…</p>:visible.length?<div className="member-grid">{visible.map(member=><Link className="member-card" key={member.id} to={"/u/"+encodeURIComponent(member.username)}><span className="member-avatar">{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username).slice(0,1).toUpperCase()}</span><span className="member-copy"><strong>{member.display_name||member.username}</strong><small>@{member.username}</small><RankBadge rank={member.ranks}/><span className="muted tiny">{member.bio||"عضو في مجتمع ZERO DAY"}</span></span><span className="member-open">فتح الملف ←</span></Link>)}</div>:<p className="empty">لا يوجد أعضاء مطابقون.</p>}</section></main>;
}
