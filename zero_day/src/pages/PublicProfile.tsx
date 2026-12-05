import { useEffect,useState } from "react";
import { Link,useNavigate,useParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";

type Rank={slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean};
type Profile={id:string;username:string;display_name:string;avatar_url:string|null;bio:string|null;created_at:string;profile_background_id:string|null;ranks:Rank|Rank[]|null};
type Post={id:string;body:string;created_at:string;category_id:string|null};

export default function PublicProfile(){
 const {username=""}=useParams();const navigate=useNavigate();
 const [viewer,setViewer]=useState("");const [profile,setProfile]=useState<Profile|null>(null);const [posts,setPosts]=useState<Post[]>([]);
 const [background,setBackground]=useState("");const [following,setFollowing]=useState(false);const [followers,setFollowers]=useState(0);const [followingCount,setFollowingCount]=useState(0);const [relationMode,setRelationMode]=useState<"followers"|"following"|null>(null);const [relationMembers,setRelationMembers]=useState<{id:string;username:string;display_name:string;avatar_url:string|null}[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
  const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user){navigate("/login",{replace:true});return;}setViewer(user.id);
  const {data:p,error:pe}=await db.from("profiles").select("id,username,display_name,avatar_url,bio,created_at,profile_background_id,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("username",username).eq("status","active").maybeSingle();
  if(!alive)return;if(pe||!p){setError(pe?.message||"هذا الملف الشخصي غير موجود أو غير متاح.");setLoading(false);return;}
  const person=p as unknown as Profile;setProfile(person);
  const [postsResult,backgroundResult,followersResult,followingResult,followResult]=await Promise.all([
   db.from("posts").select("id,body,created_at,category_id").eq("author_id",person.id).eq("status","published").eq("visibility","public").order("created_at",{ascending:false}).limit(50),
   person.profile_background_id?db.from("backgrounds").select("image_url").eq("id",person.profile_background_id).maybeSingle():Promise.resolve({data:null,error:null}),
   db.from("follows").select("follower_id",{count:"exact",head:true}).eq("following_id",person.id),
   db.from("follows").select("following_id",{count:"exact",head:true}).eq("follower_id",person.id),
   db.from("follows").select("follower_id").eq("follower_id",user.id).eq("following_id",person.id).maybeSingle()
  ]);
  if(!alive)return;setPosts((postsResult.data??[]) as Post[]);setBackground(backgroundResult.data?.image_url||"");setFollowers(followersResult.count??0);setFollowingCount(followingResult.count??0);setFollowing(Boolean(followResult.data));setLoading(false);
 })();return()=>{alive=false;};},[username,navigate]);
 async function loadRelations(mode:"followers"|"following"){
  if(!profile)return;setRelationMode(mode);const db=getSupabase();
  const {data,error:err}=mode==="followers"
   ? await db.from("follows").select("follower_id").eq("following_id",profile.id).limit(200)
   : await db.from("follows").select("following_id").eq("follower_id",profile.id).limit(200);
  if(err){setError(err.message);return;}
  const ids=(data??[]).map((row:any)=>mode==="followers"?row.follower_id:row.following_id);
  if(!ids.length){setRelationMembers([]);return;}
  const {data:people,error:peopleError}=await db.from("profiles").select("id,username,display_name,avatar_url").in("id",ids).eq("status","active");
  if(peopleError)setError(peopleError.message);else setRelationMembers((people??[]) as {id:string;username:string;display_name:string;avatar_url:string|null}[]);
 }
 async function toggleFollow(){if(!profile||!viewer||profile.id===viewer)return;setBusy(true);const db=getSupabase();const result=following?await db.from("follows").delete().eq("follower_id",viewer).eq("following_id",profile.id):await db.from("follows").insert({follower_id:viewer,following_id:profile.id});if(result.error)setError(result.error.message);else{setFollowing(!following);setFollowers(n=>n+(following?-1:1));}setBusy(false);}
 return <main className="public-profile-shell"><header className="directory-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">MEMBER PROFILE</span><h1>الملف الشخصي</h1></div><Link className="ghost-btn small" to="/members">الأعضاء</Link></header>
 {loading?<div className="panel empty">جارٍ تحميل الملف…</div>:error&&!profile?<p className="notice">{error}</p>:profile&&<><section className="panel public-profile-cover" style={background?{backgroundImage:`linear-gradient(90deg,#020812e8,#02081288),url("${background}")`}:undefined}><div className="public-profile-person"><span className="public-profile-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt=""/>:(profile.display_name||profile.username).slice(0,1).toUpperCase()}</span><div><h2>{profile.display_name||profile.username}</h2><p>@{profile.username}</p><RankBadge rank={profile.ranks}/><p className="profile-bio">{profile.bio||"لم يضف العضو نبذة بعد."}</p></div></div><div className="profile-actions">{profile.id!==viewer&&<button className="primary-btn small" disabled={busy} onClick={()=>void toggleFollow()}>{following?"إلغاء المتابعة":"متابعة"}</button>}<Link className="ghost-btn small" to={"/chat?to="+encodeURIComponent(profile.username)}>مراسلة</Link></div></section>
 <div className="profile-stats"><div><strong>{posts.length}</strong><span>منشور ظاهر</span></div><button type="button" onClick={()=>void loadRelations("followers")}><strong>{followers}</strong><span>المتابعون</span></button><button type="button" onClick={()=>void loadRelations("following")}><strong>{followingCount}</strong><span>يتابع</span></button><div><strong>{new Date(profile.created_at).toLocaleDateString()}</strong><span>تاريخ الانضمام</span></div></div>{relationMode&&<section className="panel relation-list"><div className="relation-list-head"><strong>{relationMode==="followers"?"متابعو العضو":"الأعضاء الذين يتابعهم"}</strong><button className="link-button" onClick={()=>setRelationMode(null)}>إغلاق</button></div>{relationMembers.length?relationMembers.map(person=><Link className="relation-member" key={person.id} to={"/u/"+encodeURIComponent(person.username)}><span className="member-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:(person.display_name||person.username).slice(0,1)}</span><span>{person.display_name||person.username}<small>@{person.username}</small></span></Link>):<p className="muted tiny">لا توجد حسابات في هذه القائمة.</p>}</section>}
 {error&&<p className="notice">{error}</p>}<section className="profile-posts"><h2>منشورات {profile.display_name||profile.username}</h2>{posts.length?posts.map(post=><article className="panel post" key={post.id}><p className="post-body">{post.body}</p><time className="muted tiny">{new Date(post.created_at).toLocaleString()}</time></article>):<div className="panel empty">لا توجد منشورات عامة بعد.</div>}</section></>}
 </main>;
}
