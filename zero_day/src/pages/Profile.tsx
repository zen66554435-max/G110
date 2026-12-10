import { useEffect,useState } from "react";
import { Link,useNavigate,useParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";
import CosmeticAvatar, { getMemberNameColor, getMemberNameFrameClass, type MemberCosmetics } from "../components/CosmeticAvatar";
import NameBadge from "../components/NameBadge";

type Rank={id:string;slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number;html_template?:string};
type ProfileData={id:string;username:string;display_name:string;avatar_url:string|null;bio:string;created_at:string;profile_background_id:string|null;ranks:Rank|null;member_cosmetics:MemberCosmetics & {equipped_post_background?:string;equipped_animated_cover?:string;equipped_name_badge?:string;equipped_name_badge_color?:string;equipped_name_badge_glow?:string;equipped_name_badge_size?:number}};
type Post={id:string;body:string;created_at:string;category_id:string|null};
type Background={id:string;image_url:string;name_ar:string};
const videoCoverSources:Record<string,string>={
  "video-cover-1": "https://raw.githubusercontent.com/zen66554435-max/G110/main/-5728741719687318851.mp4",
  "video-cover-2": "https://raw.githubusercontent.com/zen66554435-max/G110/main/-6589283400197144323.mp4",
  "video-cover-3": "https://raw.githubusercontent.com/zen66554435-max/G110/main/-8540216309585279747.mp4",
  "video-cover-4": "https://raw.githubusercontent.com/zen66554435-max/G110/main/244841554736956130.mp4",
  "video-cover-5": "https://raw.githubusercontent.com/zen66554435-max/G110/main/7543355339519405277.mp4"
};
export default function Profile(){
 const {username=""}=useParams();const navigate=useNavigate();
 const [profile,setProfile]=useState<ProfileData|null>(null);const [posts,setPosts]=useState<Post[]>([]);
 const [background,setBackground]=useState<Background|null>(null);const [userId,setUserId]=useState("");
 const [followers,setFollowers]=useState(0);const [followingCount,setFollowingCount]=useState(0);const [postCount,setPostCount]=useState(0);const [isFollowing,setIsFollowing]=useState(false);
 const [loading,setLoading]=useState(true);
 const videoCoverUrl=profile?.member_cosmetics?.equipped_animated_cover?videoCoverSources[profile.member_cosmetics.equipped_animated_cover]||null:null;
 const nameBadgeSlug=profile?.member_cosmetics?.equipped_name_badge||"none";const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [previewMode,setPreviewMode]=useState(false);
 useEffect(()=>{let alive=true;(async()=>{
  const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user){navigate("/login",{replace:true});return;}setUserId(user.id);
  const {data:p,error:pError}=await db.from("profiles").select("id,username,display_name,avatar_url,bio,created_at,profile_background_id,ranks(id,slug,name_ar,color,frame_style,icon,animated,priority,html_template),member_cosmetics(equipped_name_color,equipped_avatar_frame,equipped_profile_effect,equipped_profile_background,equipped_post_background,equipped_animated_cover,equipped_name_badge,equipped_name_badge_color,equipped_name_badge_glow,equipped_name_badge_size)").eq("username",username).eq("status","active").maybeSingle();
  if(!alive)return;if(pError){setError(pError.message);setLoading(false);return;}if(!p){setLoading(false);return;}
  const [postsResult,followersResult,followingResult,mineResult,bgResult]=await Promise.all([
   db.from("posts").select("id,body,created_at,category_id",{count:"exact"}).eq("author_id",p.id).eq("status","published").eq("visibility","public").order("created_at",{ascending:false}).limit(50),
   db.from("follows").select("follower_id",{count:"exact",head:true}).eq("following_id",p.id),
   db.from("follows").select("following_id",{count:"exact",head:true}).eq("follower_id",p.id),
   db.from("follows").select("follower_id").eq("follower_id",user.id).eq("following_id",p.id).maybeSingle(),
   p.profile_background_id?db.from("backgrounds").select("id,image_url,name_ar").eq("id",p.profile_background_id).maybeSingle():Promise.resolve({data:null,error:null})
  ]);
  if(!alive)return;setProfile(p as unknown as ProfileData);setPosts((postsResult.data??[]) as Post[]);setPostCount(postsResult.count??0);setFollowers(followersResult.count??0);setFollowingCount(followingResult.count??0);setIsFollowing(Boolean(mineResult.data));setBackground(bgResult.data as Background|null);
  if(postsResult.error)setError(postsResult.error.message);setLoading(false);
 })();return()=>{alive=false;};},[username,navigate]);
 async function toggleFollow(){if(!profile||!userId||profile.id===userId)return;setBusy(true);setError("");const result=isFollowing?await getSupabase().from("follows").delete().eq("follower_id",userId).eq("following_id",profile.id):await getSupabase().from("follows").insert({follower_id:userId,following_id:profile.id});if(result.error)setError(result.error.message);else{setIsFollowing(!isFollowing);setFollowers(n=>n+(isFollowing?-1:1));}setBusy(false);}
 if(loading)return <main className="members-shell"><div className="panel empty">جارٍ تحميل الملف الشخصي…</div></main>;
 if(!profile)return <main className="members-shell"><div className="panel empty"><h2>الملف غير متاح</h2><Link to="/members">العودة إلى الأعضاء</Link></div></main>;
 return <main className="members-shell">
  <header className="chat-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">MEMBER PROFILE</span><h1>الملف الشخصي</h1></div><Link className="ghost-btn small" to="/members">الأعضاء</Link></header>
  {error&&<p className="notice">{error}</p>}
  {profile.id===userId&&<div className="public-profile-preview-bar"><p><strong>كيف يراني الآخرون؟</strong><br/><span className="muted tiny">اعرض ملفك كما يظهر للأعضاء، دون أدوات الإدارة أو التعديل.</span></p><button type="button" className="primary-btn small" onClick={()=>setPreviewMode(v=>!v)}>{previewMode?"إنهاء المعاينة":"معاينة ملفي كعضو آخر"}</button></div>}
  <section className={"panel public-profile"+(previewMode?" public-profile-preview-mode":"")}>
   <div className="public-profile-cover" style={background&&!videoCoverUrl?{backgroundImage:"linear-gradient(90deg,#030914dd,#03091477),url("+JSON.stringify(background.image_url)+")"}:undefined}>{videoCoverUrl&&<video className="public-profile-cover-video" src={videoCoverUrl} autoPlay muted loop playsInline preload="metadata" aria-label="غلاف الملف الشخصي" />}</div>
   <div className="public-profile-main"><CosmeticAvatar size={84} src={profile.avatar_url} fallback={profile.display_name||profile.username} cosmetics={profile.member_cosmetics}/><div className="public-profile-meta"><div className="profile-name-line"><h2 className={getMemberNameFrameClass(profile.member_cosmetics)} style={{color:getMemberNameColor(profile.member_cosmetics)}}>{profile.display_name||profile.username}</h2><NameBadge slug={nameBadgeSlug} color={profile.member_cosmetics?.equipped_name_badge_color} glow={profile.member_cosmetics?.equipped_name_badge_glow} size={profile.member_cosmetics?.equipped_name_badge_size}/></div><p className="muted">@{profile.username}</p>{profile.ranks&&<RankBadge rank={profile.ranks}/>}<p>{profile.bio||"لم يضف العضو نبذة تعريفية بعد."}</p><small className="muted">انضم في {new Date(profile.created_at).toLocaleDateString()}</small></div>
   <div className="profile-actions">{profile.id!==userId&&<><button className="primary-btn small" disabled={busy} onClick={()=>void toggleFollow()}>{isFollowing?"إلغاء المتابعة":"متابعة"}</button><Link className="ghost-btn small" to={"/chat?user="+encodeURIComponent(profile.username)}>مراسلة</Link></>}</div></div>
   <div className="profile-stats"><div><strong>{postCount}</strong><small>منشوراً</small></div><div><strong>{followers}</strong><small>متابعاً</small></div><div><strong>{followingCount}</strong><small>يتابع</small></div></div>
  </section>
  <section className="profile-posts"><h2>منشورات {profile.display_name||profile.username}</h2>{posts.length?posts.map(post=><article className={"panel post"+(profile.member_cosmetics?.equipped_post_background&&profile.member_cosmetics.equipped_post_background!=="none"?" has-post-background post-bg-"+profile.member_cosmetics.equipped_post_background:"")} key={post.id}><p className="post-body">{post.body}</p><time className="muted tiny">{new Date(post.created_at).toLocaleString()}</time></article>):<div className="panel empty">لا توجد منشورات عامة بعد.</div>}</section>
 </main>;
}
