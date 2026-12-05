import { useEffect,useState,type FormEvent } from "react";
import { Link,useSearchParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";

type Person={id:string;username:string;display_name:string;avatar_url:string|null;ranks:{slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean}|null};
type Post={id:string;body:string;author_id:string;created_at:string;profiles:{username:string;display_name:string}|null};
type News={id:string;title:string;summary:string;source_name:string;original_url:string;published_at:string|null};
export default function SearchPage(){
 const [params,setParams]=useSearchParams();const [term,setTerm]=useState(params.get("q")||"");const [people,setPeople]=useState<Person[]>([]);const [posts,setPosts]=useState<Post[]>([]);const [news,setNews]=useState<News[]>([]);const [loading,setLoading]=useState(false);const [error,setError]=useState("");
 const query=params.get("q")||"";
 useEffect(()=>{setTerm(query);if(!query.trim()){setPeople([]);setPosts([]);setNews([]);return;}let alive=true;(async()=>{
  setLoading(true);setError("");const db=getSupabase();const pattern="%"+query.trim().replace(/[%_]/g,"\\$&")+"%";
  const [p,po,n]=await Promise.all([
   db.from("profiles").select("id,username,display_name,avatar_url,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("status","active").or("username.ilike."+pattern+",display_name.ilike."+pattern).limit(30),
   db.from("posts").select("id,body,author_id,created_at,profiles(username,display_name)").eq("status","published").eq("visibility","public").ilike("body",pattern).order("created_at",{ascending:false}).limit(30),
   db.from("news").select("id,title,summary,source_name,original_url,published_at").eq("status","published").or("title.ilike."+pattern+",summary.ilike."+pattern).order("published_at",{ascending:false}).limit(30)
  ]);
  if(!alive)return;if(p.error||po.error||n.error)setError(p.error?.message||po.error?.message||n.error?.message||"تعذر إكمال البحث.");setPeople((p.data??[]) as unknown as Person[]);setPosts((po.data??[]) as unknown as Post[]);setNews((n.data??[]) as News[]);setLoading(false);
 })();return()=>{alive=false;};},[query]);
 function submit(e:FormEvent){e.preventDefault();const next=term.trim();setParams(next?{q:next}:{});}
 return <main className="directory-shell"><header className="directory-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">GLOBAL SEARCH</span><h1>البحث الشامل</h1><p className="muted">ابحث في الأعضاء والمنشورات والأخبار.</p></div><Link className="ghost-btn small" to="/members">الأعضاء</Link></header>
 <form className="global-search-form panel" onSubmit={submit}><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="اسم عضو، موضوع، أو خبر…"/><button className="primary-btn">بحث</button></form>
 {error&&<p className="notice">{error}</p>}{loading?<div className="panel empty">جارٍ البحث…</div>:query?<div className="search-results">
 <section className="panel"><h2>الأعضاء ({people.length})</h2>{people.length?people.map(person=><Link className="search-person" key={person.id} to={"/u/"+encodeURIComponent(person.username)}><span className="member-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:(person.display_name||person.username).slice(0,1)}</span><span>{person.display_name||person.username}<small>@{person.username}</small></span><RankBadge rank={person.ranks}/></Link>):<p className="muted tiny">لا توجد نتائج للأعضاء.</p>}</section>
 <section className="panel"><h2>المنشورات ({posts.length})</h2>{posts.length?posts.map(post=><article className="search-post" key={post.id}><p>{post.body}</p><small><Link to={"/u/"+encodeURIComponent(post.profiles?.username||"")}>{post.profiles?.display_name||post.profiles?.username||"عضو"}</Link> · {new Date(post.created_at).toLocaleDateString()}</small></article>):<p className="muted tiny">لا توجد منشورات مطابقة.</p>}</section>
 <section className="panel"><h2>الأخبار ({news.length})</h2>{news.length?news.map(item=><article className="search-post" key={item.id}><a href={item.original_url} target="_blank" rel="noreferrer">{item.title}</a><p>{item.summary}</p><small>{item.source_name}</small></article>):<p className="muted tiny">لا توجد أخبار مطابقة.</p>}</section>
 </div>:<div className="panel empty">اكتب كلمة للبحث في محتوى ZERO DAY.</div>}</main>;
}
