import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link,useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "../lib/supabase";
import { Menu, X, Plus, Bell, Newspaper, Gem, GraduationCap, BrainCircuit, Wrench, Scale, Megaphone, Clapperboard, Send, Users, Globe, Lock, Terminal, ShieldCheck, Gift, Bookmark, Trophy, BookmarkCheck, Pencil, Trash2, Flag, Link2, Check, UserPlus, MessageCircle, MessageSquare, Heart, ShieldAlert, ThumbsUp, Laugh, Eye, Frown, Flame, Hand, Bold, Italic, Heading2, List, ListOrdered, Palette, Tag, ChevronDown } from "lucide-react";
import { getOrCreateIdentity } from "../lib/chat-crypto";
import RankBadge from "../components/RankBadge";
import LongText from "../components/LongText";
import CosmeticAvatar, { getMemberNameColor, getMemberNameFrameClass, type MemberCosmetics } from "../components/CosmeticAvatar";

type Rank = { id:string; slug:string; name_ar:string; name_en:string; color:string; frame_style:string; icon:string; animated:boolean; priority:number; html_template?:string };
type Background = { id:string; name_ar:string; name_en:string; image_url:string; section:string; sort_order:number };
type Profile = { id:string; username:string; display_name:string; avatar_url:string|null; bio:string; rank_id:string|null; profile_background_id:string|null; ranks:Rank|null; member_cosmetics:MemberCosmetics & {equipped_post_background?:string} };
type Post = { id:string; author_id:string; category_id:string|null; body:string; created_at:string; profiles:Profile|null };
type Comment = { id:string; post_id:string; author_id:string; body:string; created_at:string; profiles:Profile|null };
type Reaction = { id:string; post_id:string|null; comment_id:string|null; user_id:string; reaction:string };
type News = { id:string; title:string; summary:string; source_name:string; original_url:string; published_at:string|null; image_url:string|null };
type Notification = { id:string; kind:string; entity_type:string|null; entity_id:string|null; payload:Record<string,unknown>; read_at:string|null; created_at:string };
type Category = { id:string; slug:string; name_ar:string; name_en:string; icon:string; sort_order:number };
type PostMedia = { id:string; post_id:string; storage_path:string; media_type:"image"|"video"|"file"; mime_type:string; byte_size:number; sort_order:number; placement:"left"|"center"|"right"|"full" };


const EMOJIS = ["❤️","👍","😂","😮","😢","🔥","👏"];
const ReactionIcon=({emoji,size=16}:{emoji:string;size?:number})=>{const props={size,strokeWidth:1.9};switch(emoji){case "❤️":return <Heart {...props}/>;case "👍":return <ThumbsUp {...props}/>;case "😂":return <Laugh {...props}/>;case "😮":return <Eye {...props}/>;case "😢":return <Frown {...props}/>;case "🔥":return <Flame {...props}/>;case "👏":return <Hand {...props}/>;default:return <Heart {...props}/>;}};
const PROFILE_SELECT = "id,username,display_name,avatar_url,bio,rank_id,profile_background_id,ranks(id,slug,name_ar,name_en,color,frame_style,icon,animated,priority,html_template),member_cosmetics(equipped_name_color,equipped_avatar_frame,equipped_profile_effect,equipped_profile_background,equipped_post_background)";
const notificationIcon=(kind:string)=>{
  if(kind==="direct_message")return <MessageCircle size={17}/>;
  if(kind==="follow")return <UserPlus size={17}/>;
  if(kind==="comment"||kind==="reply")return <MessageSquare size={17}/>;
  if(kind==="reaction"||kind==="comment_reaction")return <Heart size={17}/>;
  if(kind==="store_gift")return <Gift size={17}/>;
  if(kind.includes("report")||kind.includes("security"))return <ShieldAlert size={17}/>;
  return <Bell size={17}/>;
};


async function optimizePostImage(file:File):Promise<File>{
  if(!file.type.startsWith("image/"))return file;
  const supported=["image/jpeg","image/png","image/webp"];
  const needsConversion=!supported.includes(file.type);
  if(!needsConversion&&file.size<700*1024)return file;
  let bitmap:ImageBitmap|null=null;let objectUrl:string|null=null;
  try{
    let source:CanvasImageSource;let sourceWidth=0,sourceHeight=0;
    try{bitmap=await createImageBitmap(file);source=bitmap;sourceWidth=bitmap.width;sourceHeight=bitmap.height;}
    catch{
      objectUrl=URL.createObjectURL(file);
      const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("تعذر قراءة الصورة"));img.src=objectUrl!;});
      source=image;sourceWidth=image.naturalWidth;sourceHeight=image.naturalHeight;
    }
    const scale=Math.min(1,1920/Math.max(sourceWidth,sourceHeight));
    const width=Math.max(1,Math.round(sourceWidth*scale)),height=Math.max(1,Math.round(sourceHeight*scale));
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    const context=canvas.getContext("2d");if(!context)return file;
    context.drawImage(source,0,0,width,height);
    const blob:Blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("تعذر تحويل الصورة")),"image/webp",0.84));
    if(!needsConversion&&blob.size>=file.size)return file;
    const base=file.name.replace(/[.][^.]+$/,"")||"image";
    return new File([blob],base+".webp",{type:"image/webp",lastModified:Date.now()});
  }catch{return file;}
  finally{bitmap?.close();if(objectUrl)URL.revokeObjectURL(objectUrl);}
}


const notificationTitle=(item:Notification)=>{
  if(item.kind==="admin_announcement")return String(item.payload?.title||"إشعار من الإدارة");
  const titles:Record<string,string>={direct_message:"رسالة خاصة جديدة",follow:"متابع جديد",comment:"تعليق جديد",reply:"رد جديد",reaction:"تفاعل جديد",comment_reaction:"تفاعل على تعليق",zero_app_number_pending:"طلب الرقم قيد مراجعة الإدارة",zero_app_number_approved:"تم تفعيل رقمك في Zero App",zero_app_number_rejected:"تم رفض طلب رقمك في Zero App"};
  return titles[item.kind]||"إشعار جديد";
};
const notificationDescription=(item:Notification)=>{
  if(item.kind==="admin_announcement")return String(item.payload?.message||"اضغط لفتح القسم المعلن عنه");
  return new Date(item.created_at).toLocaleString()+" · اضغط للانتقال إلى المحتوى";
};


async function sniffMediaMime(file:File):Promise<string>{
  try{
    const bytes=new Uint8Array(await file.slice(0,32).arrayBuffer());
    if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return "image/jpeg";
    if(bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a)return "image/png";
    if(bytes.length>=6&&bytes[0]===0x47&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x38&&(bytes[4]===0x37||bytes[4]===0x39)&&bytes[5]===0x61)return "image/gif";
    if(bytes.length>=12&&bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50)return "image/webp";
    if(bytes.length>=12&&bytes[4]===0x66&&bytes[5]===0x74&&bytes[6]===0x79&&bytes[7]===0x70){
      const brand=String.fromCharCode(...bytes.slice(8,12)).toLowerCase();
      if(["heic","heix","hevc","hevx","heim","heis","hevm","hevs","mif1","msf1"].includes(brand))return "image/heic";
      if(brand==="avif"||brand==="avis")return "image/avif";
      if(brand==="qt  ")return "video/quicktime";
      if(["mp41","mp42","isom","iso2","avc1","m4v "].includes(brand))return "video/mp4";
    }
    if(bytes.length>=4&&bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46)return "application/pdf";
  }catch{/* Some Android providers do not expose readable bytes. */}
  return "";
}
async function inspectImageFile(file:File):Promise<File>{
  if(file.size<=0)throw new Error("الملف المحدد فارغ.");
  const extension=file.name.split(".").pop()?.toLowerCase()||"";
  const extensionMime=({jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp",avif:"image/avif",heic:"image/heic",heif:"image/heic",mp4:"video/mp4",m4v:"video/mp4",mov:"video/quicktime",pdf:"application/pdf"} as Record<string,string>)[extension]||"";
  const reported=(file.type||"").trim().toLowerCase();
  const broken=!reported||reported==="application/octet-stream"||reported==="binary/octet-stream";
  const sniffed=await sniffMediaMime(file);
  const mime=sniffed|| (broken?extensionMime:reported);
  if(!mime)throw new Error("تعذر تحديد نوع الملف. أعد اختياره أو استخدم JPG أو PNG أو MP4 أو PDF.");
  const supported=["image/jpeg","image/png","image/webp","image/gif","image/heic","image/avif","video/mp4","video/quicktime","application/pdf"];
  if(!supported.includes(mime))throw new Error("نوع الملف غير مدعوم: "+file.name);
  if(sniffed&&reported&&!broken&&reported!==sniffed&&!(reported==="image/heif"&&sniffed==="image/heic")){
    // Trust the file signature over inconsistent MIME metadata supplied by Android.
  }
  if(mime===reported&&!broken)return file;
  const ext=mime==="image/jpeg"?"jpg":mime==="image/png"?"png":mime==="image/webp"?"webp":mime==="image/gif"?"gif":mime==="image/heic"?"heic":mime==="image/avif"?"avif":mime==="video/mp4"?"mp4":mime==="video/quicktime"?"mov":"pdf";
  const base=file.name.replace(/[.][^.]+$/,"")||"media";
  return new File([file],base+"."+ext,{type:mime,lastModified:file.lastModified});
}

export default function Home() {
  const navigate = useNavigate();
  const [user,setUser] = useState<User|null>(null);
  const [isAdmin,setIsAdmin] = useState(false);
  const [profile,setProfile] = useState<Profile|null>(null);
  const [posts,setPosts] = useState<Post[]>([]);
  const [comments,setComments] = useState<Comment[]>([]);
  const [postMedia,setPostMedia] = useState<PostMedia[]>([]);
  const [selectedMedia,setSelectedMedia] = useState<File[]>([]);
  const [selectedMediaPreviews,setSelectedMediaPreviews] = useState<string[]>([]);
  const [mediaUploadStatus,setMediaUploadStatus] = useState("");
  const [mediaPlacement,setMediaPlacement] = useState<"left"|"center"|"right"|"full">("center");
  const [editorColor,setEditorColor] = useState("#63caff");
  const [editorFontSize,setEditorFontSize] = useState("18");
  const [reactions,setReactions] = useState<Reaction[]>([]);
  const [news,setNews] = useState<News[]>([]);
  const [categories,setCategories] = useState<Category[]>([]);
  const [selectedCategory,setSelectedCategory] = useState("");
  const [categoryMenuOpen,setCategoryMenuOpen] = useState(false);
  const [savedPostIds,setSavedPostIds] = useState<string[]>([]);
  const [showSavedOnly,setShowSavedOnly] = useState(false);
  const [reportingPost,setReportingPost] = useState<string|null>(null);
  const [reportReason,setReportReason] = useState("محتوى غير مناسب");
  const [reportDetails,setReportDetails] = useState("");
  const [notifications,setNotifications] = useState<Notification[]>([]);
  const [showNotifications,setShowNotifications] = useState(false);
  const [pendingNotificationTarget,setPendingNotificationTarget] = useState<{postId:string;commentId:string|null}|null>(null);
  const [showSectionsMenu,setShowSectionsMenu] = useState(false);
  const [showAccountMenu,setShowAccountMenu] = useState(false);
  const [showComposer,setShowComposer] = useState(false);
  const [backgrounds,setBackgrounds] = useState<Background[]>([]);
  const [followed,setFollowed] = useState<string[]>([]);
  const [body,setBody] = useState("");
  const [commentDrafts,setCommentDrafts] = useState<Record<string,string>>({});
  const [editingPostId,setEditingPostId] = useState<string|null>(null);
  const [editingPostBody,setEditingPostBody] = useState("");
  const [editingPostMedia,setEditingPostMedia] = useState<File[]>([]);
  const [editingPostMediaPreviews,setEditingPostMediaPreviews] = useState<string[]>([]);
  const [deletingPostMediaPostId,setDeletingPostMediaPostId] = useState<string|null>(null);
  const [editingCommentId,setEditingCommentId] = useState<string|null>(null);
  const [editingCommentBody,setEditingCommentBody] = useState("");
  const [search,setSearch] = useState("");
  const [displayName,setDisplayName] = useState("");
  const [bio,setBio] = useState("");
  const [avatarFile,setAvatarFile] = useState<File|null>(null);
  const [editingProfile,setEditingProfile] = useState(false);
  const [showBackgrounds,setShowBackgrounds] = useState(false);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const bodyEditorRef=useRef<HTMLTextAreaElement|null>(null);
  const editEditorRef=useRef<HTMLTextAreaElement|null>(null);
  const bodySelection=useRef({start:0,end:0});
  const editSelection=useRef({start:0,end:0});
  function formatSelectedText(target:"new"|"edit",kind:"bold"|"italic"|"heading"|"list"|"ordered-list"|"link"|"color"|"size"){
    const ref=target==="new"?bodyEditorRef:editEditorRef;
    const selection=target==="new"?bodySelection:editSelection;
    const field=ref.current;const value=target==="new"?body:editingPostBody;
    if(!field)return;
    const start=selection.current.end>selection.current.start?selection.current.start:field.selectionStart;
    const end=selection.current.end>selection.current.start?selection.current.end:field.selectionEnd;
    if(end<=start){setNotice("حدد النص الذي تريد تنسيقه أولاً، ثم اختر أداة التنسيق.");field.focus();return;}
    const selected=value.slice(start,end);let replacement=selected;
    if(kind==="bold")replacement="**"+selected+"**";
    if(kind==="italic")replacement="_"+selected+"_";
    if(kind==="heading")replacement="# "+selected;
    if(kind==="list")replacement=selected.split("\n").map(line=>line.startsWith("- ")?line:"- "+line).join("\n");
    if(kind==="ordered-list")replacement=selected.split("\n").map((line,index)=>/^\s*\d+\.\s/.test(line)?line:String(index+1)+".    "+line).join("\n");
    if(kind==="link"){const url=window.prompt("أدخل رابط النص المحدد (https://...)");if(!url)return;if(!/^https?:\/\//i.test(url)){setError("الرابط يجب أن يبدأ بـ https:// أو http://");return;}replacement="["+selected+"]("+url+")";}
    if(kind==="color")replacement="[color="+editorColor+"]"+selected+"[/color]";
    if(kind==="size")replacement="[size="+editorFontSize+"]"+selected+"[/size]";
    const next=value.slice(0,start)+replacement+value.slice(end);
    if(target==="new")setBody(next);else setEditingPostBody(next);
    const nextStart=start,nextEnd=start+replacement.length;selection.current={start:nextStart,end:nextEnd};
    window.requestAnimationFrame(()=>{field.focus();field.setSelectionRange(nextStart,nextEnd);});
  }


  const load = useCallback(async () => {
    const db=getSupabase();
    const {data:{user:current},error:authError}=await db.auth.getUser();
    if(authError||!current){navigate("/login",{replace:true});return;}
    setUser(current);
    const {data:adminRole}=await db.rpc("has_role",{_user_id:current.id,_role:"admin"});
    setIsAdmin(adminRole===true);
    const [p,f,n,following,bg,notifs,cats,saved] = await Promise.all([
      db.from("profiles").select(PROFILE_SELECT).eq("id",current.id).maybeSingle(),
      db.from("posts").select(`id,author_id,category_id,body,created_at,profiles(${PROFILE_SELECT})`).eq("status","published").eq("visibility","public").order("pinned",{ascending:false}).order("created_at",{ascending:false}).limit(20),
      db.from("news").select("id,title,summary,source_name,original_url,published_at,image_url").eq("status","published").order("published_at",{ascending:false}).limit(5),
      db.from("follows").select("following_id").eq("follower_id",current.id),
      db.from("backgrounds").select("id,name_ar,name_en,image_url,section,sort_order").eq("active",true).eq("section","profile").order("sort_order"),
      db.from("notifications").select("id,kind,entity_type,entity_id,payload,read_at,created_at").order("created_at",{ascending:false}).limit(30),
      db.from("forum_categories").select("id,slug,name_ar,name_en,icon,sort_order").eq("active",true).order("sort_order"),
      db.from("saved_posts").select("post_id").eq("user_id",current.id)
    ]);
    if(p.error)setError(p.error.message);
    else if(p.data){setProfile(p.data as unknown as Profile);setDisplayName(p.data.display_name||"");setBio(p.data.bio||"");}
    if(f.error)setError(f.error.message);
    else {
      const loaded=(f.data??[]) as unknown as Post[];setPosts(loaded);
      const ids=loaded.map(x=>x.id);
      if(ids.length){
        const [c,r,m]=await Promise.all([
          db.from("comments").select(`id,post_id,author_id,body,created_at,profiles(${PROFILE_SELECT})`).in("post_id",ids).eq("status","published").order("created_at",{ascending:true}).limit(120),
          db.from("reactions").select("id,post_id,comment_id,user_id,reaction").in("post_id",ids),
          db.from("post_media").select("id,post_id,storage_path,media_type,mime_type,byte_size,sort_order,placement").in("post_id",ids).order("sort_order")
        ]);
        if(!c.error)setComments((c.data??[]) as unknown as Comment[]);
        if(!r.error)setReactions((r.data??[]) as Reaction[]);
        if(!m.error)setPostMedia((m.data??[]) as PostMedia[]);
      } else {setComments([]);setReactions([]);setPostMedia([]);}
    }
    if(!n.error){
      const loadedNews=(n.data??[]) as News[];setNews(loadedNews);
      if(adminRole===true&&loadedNews.length===0){
        const {data:sourceRows}=await db.from("news_sources").select("id,last_fetched_at").eq("enabled",true);
        if(sourceRows?.length&&sourceRows.every(source=>!source.last_fetched_at)){
          const {error:syncError}=await db.functions.invoke("sync-news",{body:{}});
          if(!syncError){
            const {data:refreshedNews}=await db.from("news").select("id,title,summary,source_name,original_url,published_at,image_url").eq("status","published").order("published_at",{ascending:false}).limit(5);
            setNews((refreshedNews??[]) as News[]);
          }else setError("تعذر جلب الأخبار تلقائياً. يمكنك إعادة المحاولة من لوحة الإدارة.");
        }
      }
    }
    if(!cats.error)setCategories((cats.data??[]) as Category[]);
    if(!saved.error)setSavedPostIds((saved.data??[]).map((item:{post_id:string})=>item.post_id));
    if(!bg.error)setBackgrounds((bg.data??[]) as Background[]);
    if(!notifs.error)setNotifications((notifs.data??[]) as Notification[]);
    if(!following.error)setFollowed((following.data??[]).map((x:{following_id:string})=>x.following_id));
    setLoading(false);
  },[navigate]);

  useEffect(()=>{
    const urls=selectedMedia.map(file=>file.type.startsWith("image/")?URL.createObjectURL(file):"");
    setSelectedMediaPreviews(urls);
    return ()=>{urls.forEach(url=>{if(url)URL.revokeObjectURL(url);});};
  },[selectedMedia]);

  useEffect(()=>{
    const urls=editingPostMedia.map(file=>URL.createObjectURL(file));
    setEditingPostMediaPreviews(urls);
    return ()=>{urls.forEach(url=>URL.revokeObjectURL(url));};
  },[editingPostMedia]);

  useEffect(()=>{
    if(user?.id)void getOrCreateIdentity(user.id,getSupabase()).catch(()=>{});
  },[user?.id]);

  useEffect(()=>{
    if(new URLSearchParams(window.location.search).get("compose")==="1")setShowComposer(true);
    try{
      const saved=sessionStorage.getItem("zero-day-composer-draft");
      if(saved){
        const draft=JSON.parse(saved) as {body?:string;category?:string;placement?:"left"|"center"|"right"|"full";show?:boolean};
        if(typeof draft.body==="string"&&draft.body)setBody(draft.body);
        if(typeof draft.category==="string")setSelectedCategory(draft.category);
        if(draft.placement)setMediaPlacement(draft.placement);
        if(draft.body||draft.show)setShowComposer(true);
      }
    }catch{/* Ignore unavailable or invalid session storage. */}
  },[]);
  useEffect(()=>{
    try{
      if(body.trim()||showComposer){
        sessionStorage.setItem("zero-day-composer-draft",JSON.stringify({body,category:selectedCategory,placement:mediaPlacement,show:showComposer}));
      }else sessionStorage.removeItem("zero-day-composer-draft");
    }catch{/* Draft persistence is best-effort on restricted browsers. */}
  },[body,selectedCategory,mediaPlacement,showComposer]);

  useEffect(()=>{
    void load();
    const db=getSupabase();
    const refreshPosts=async()=>{
      const {data,error:err}=await db.from("posts").select(`id,author_id,category_id,body,created_at,profiles(${PROFILE_SELECT})`).eq("status","published").eq("visibility","public").order("pinned",{ascending:false}).order("created_at",{ascending:false}).limit(20);
      if(err||!data)return;
      const loaded=data as unknown as Post[];setPosts(loaded);postsRef.current=loaded;
      const ids=loaded.map(item=>item.id);
      if(!ids.length){setComments([]);setReactions([]);setPostMedia([]);return;}
      const [commentsResult,reactionsResult,mediaResult]=await Promise.all([
        db.from("comments").select(`id,post_id,author_id,body,created_at,profiles(${PROFILE_SELECT})`).in("post_id",ids).eq("status","published").order("created_at",{ascending:true}).limit(120),
        db.from("reactions").select("id,post_id,comment_id,user_id,reaction").in("post_id",ids),
        db.from("post_media").select("id,post_id,storage_path,media_type,mime_type,byte_size,sort_order").in("post_id",ids).order("sort_order")
      ]);
      if(!commentsResult.error)setComments((commentsResult.data??[]) as unknown as Comment[]);
      if(!reactionsResult.error)setReactions((reactionsResult.data??[]) as Reaction[]);
      if(!mediaResult.error)setPostMedia((mediaResult.data??[]) as PostMedia[]);
    };
    const refreshComments=async()=>{
      const ids=postsRef.current.map(item=>item.id);if(!ids.length)return;
      const {data,error:err}=await db.from("comments").select(`id,post_id,author_id,body,created_at,profiles(${PROFILE_SELECT})`).in("post_id",ids).eq("status","published").order("created_at",{ascending:true}).limit(120);
      if(!err)setComments((data??[]) as unknown as Comment[]);
    };
    const refreshReactions=async()=>{
      const ids=postsRef.current.map(item=>item.id);if(!ids.length)return;
      const {data,error:err}=await db.from("reactions").select("id,post_id,comment_id,user_id,reaction").in("post_id",ids);
      if(!err)setReactions((data??[]) as Reaction[]);
    };
    const channel=db.channel("zero-day-live-feed")
      .on("postgres_changes",{event:"*",schema:"public",table:"posts"},()=>void refreshPosts())
      .on("postgres_changes",{event:"*",schema:"public",table:"comments"},()=>void refreshComments())
      .on("postgres_changes",{event:"*",schema:"public",table:"reactions"},()=>void refreshReactions())
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications"},payload=>{
        const item=payload.new as Notification;
        if(item?.id)setNotifications(items=>items.some(existing=>existing.id===item.id)?items:[item,...items].slice(0,30));
      })
      .subscribe();
    return ()=>{void db.removeChannel(channel);};
  },[load]);

  const filteredPosts=useMemo(()=>posts.filter(p=>(!showSavedOnly||savedPostIds.includes(p.id))&&(!selectedCategory||p.category_id===selectedCategory)&&(p.body.toLocaleLowerCase().includes(search.toLocaleLowerCase())||p.profiles?.username.toLocaleLowerCase().includes(search.toLocaleLowerCase()))),[posts,search,selectedCategory,showSavedOnly,savedPostIds]);
  const currentBackground=backgrounds.find(b=>b.id===profile?.profile_background_id);
  const postsRef=useRef<Post[]>([]);
  useEffect(()=>{postsRef.current=posts;},[posts]);

  useEffect(()=>{
    if(!pendingNotificationTarget)return;
    let frame=0;
    let cancelled=false;
    const scrollToTarget=()=>{
      if(cancelled)return;
      const id=pendingNotificationTarget.commentId?"comment-"+pendingNotificationTarget.commentId:"post-"+pendingNotificationTarget.postId;
      const element=document.getElementById(id)||document.getElementById("post-"+pendingNotificationTarget.postId);
      if(element){
        element.scrollIntoView({behavior:"smooth",block:"center"});
        element.classList.add("notification-target-highlight");
        window.setTimeout(()=>element.classList.remove("notification-target-highlight"),2400);
        setPendingNotificationTarget(null);
        return;
      }
      if(frame++<12)window.requestAnimationFrame(scrollToTarget);
      else setPendingNotificationTarget(null);
    };
    const first=window.requestAnimationFrame(scrollToTarget);
    return ()=>{cancelled=true;window.cancelAnimationFrame(first);};
  },[pendingNotificationTarget,posts,comments]);

  function handleEditorKeyDown(target:"new"|"edit",e:ReactKeyboardEvent<HTMLTextAreaElement>){
    const field=e.currentTarget;
    const value=target==="new"?body:editingPostBody;
    const start=field.selectionStart,end=field.selectionEnd;
    if(start!==end)return;
    const lineStart=value.lastIndexOf("\n",start-1)+1;
    const lineEndIndex=value.indexOf("\n",start);
    const lineEnd=lineEndIndex<0?value.length:lineEndIndex;
    const line=value.slice(lineStart,lineEnd);
    const update=(next:string,caret:number)=>{
      if(target==="new")setBody(next);else setEditingPostBody(next);
      window.requestAnimationFrame(()=>{field.focus();field.setSelectionRange(caret,caret);});
    };
    const numbered=line.match(/^(\s*)([0-9٠-٩۰-۹]+)\.[ \t]+(.*)$/);
    const toAscii=(digits:string)=>digits.replace(/[٠-٩۰-۹]/g,char=>{
      const code=char.charCodeAt(0);
      return String(code>=0x06f0?code-0x06f0:code-0x0660);
    });
    const fromArabic=(digits:string,source:string)=>/[٠-٩]/.test(source)?digits.replace(/[0-9]/g,char=>String.fromCharCode(0x0660+Number(char))):/[۰-۹]/.test(source)?digits.replace(/[0-9]/g,char=>String.fromCharCode(0x06f0+Number(char))):digits;
    // Convert "1." (or Arabic-Indic digits) into an indented numbered item on Space.
    if(e.key===" "&&/^[ \t]*[0-9٠-٩۰-۹]+\.$/.test(line)&&start===lineEnd){
      e.preventDefault();
      const next=value.slice(0,start)+"    "+value.slice(end);
      update(next,start+4);
      return;
    }
    // Continue numbering when Enter is pressed at the end of a numbered item.
    if(e.key==="Enter"&&numbered&&start===lineEnd){
      e.preventDefault();
      const indent=numbered[1]||"";
      const sourceNumber=numbered[2];
      const content=numbered[3]||"";
      if(!content.trim()){
        // A second Enter on an empty numbered item exits the list.
        const next=value.slice(0,lineStart)+value.slice(lineEnd);
        update(next,lineStart);
        return;
      }
      const nextNumber=fromArabic(String(Number(toAscii(sourceNumber))+1),sourceNumber);
      const marker="\n"+indent+nextNumber+".    ";
      const next=value.slice(0,start)+marker+value.slice(end);
      update(next,start+marker.length);
    }
  }

  async function publish(e:FormEvent){
    e.preventDefault();if(!body.trim()||!user)return;
    let media:File[];
    try{media=await Promise.all(selectedMedia.map(inspectImageFile));}
    catch(validationError){setError(validationError instanceof Error?validationError.message:"تعذر قراءة الملف المحدد.");return;}
    const allowed=["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/quicktime","application/pdf"];
    if(media.some(file=>file.type==="image/heic"||file.type==="image/avif")){setError("صيغة HEIC/AVIF غير مدعومة للتحويل داخل متصفح أندرويد. اختر JPG أو PNG بدلًا منها.");return;}
    if(media.length>4||media.some(file=>(!allowed.includes(file.type)&&!file.type.startsWith("image/"))||file.size>15*1024*1024)){
      setError("المرفقات المسموحة: حتى 4 ملفات صور أو MP4 أو MOV أو PDF، بحد أقصى 15MB لكل ملف.");return;
    }
    setBusy(true);setError("");setNotice("");setMediaUploadStatus("");
    try{
    const preparedMedia:File[]=[];
    for(let i=0;i<media.length;i++){
      setMediaUploadStatus(`جارٍ تجهيز الصورة أو الملف ${i+1} من ${media.length}…`);
      const file=await optimizePostImage(media[i]);
      if((!file.type.startsWith("image/")&&!allowed.includes(file.type))||file.size>15*1024*1024){
        throw new Error("تعذر تجهيز "+media[i].name+"؛ اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 15MB.");
      }
      preparedMedia.push(file);
    }
    const db=getSupabase();
    const {data:created,error:postError}=await db.from("posts").insert({author_id:user.id,category_id:selectedCategory||null,body:body.trim(),visibility:"public"}).select("id").single();
    if(postError||!created){setError(postError?.message||"تعذر إنشاء المنشور.");setBusy(false);return;}
    const uploadedPaths:string[]=[];
    for(let i=0;i<preparedMedia.length;i++){
      const originalFile=media[i];
      setMediaUploadStatus(`جارٍ رفع الملف ${i+1} من ${preparedMedia.length}…`);
      const file=preparedMedia[i];
      const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":file.type==="image/webp"?"webp":file.type==="image/gif"?"gif":file.type==="image/heic"?"heic":file.type==="image/heif"?"heif":file.type==="image/avif"?"avif":file.type==="video/mp4"?"mp4":file.type==="video/quicktime"?"mov":"pdf";
      const path=`${user.id}/${created.id}/${crypto.randomUUID()}.${ext}`;
      let uploadError:Error|null=null;
      for(let attempt=0;attempt<2;attempt++){
        const result=await db.storage.from("post-media").upload(path,file,{contentType:file.type,cacheControl:"31536000",upsert:false});
        if(!result.error){uploadError=null;break;}
        uploadError=result.error;
        if(attempt===0)await new Promise(resolve=>window.setTimeout(resolve,700));
      }
      if(uploadError){
        if(uploadedPaths.length)await db.storage.from("post-media").remove(uploadedPaths);
        await db.from("post_media").delete().eq("post_id",created.id);
        await db.from("posts").delete().eq("id",created.id);
        setError("تعذر رفع "+originalFile.name+": "+uploadError.message+" — حاول بصورة أصغر أو أعد المحاولة.");setMediaUploadStatus("");setBusy(false);return;
      }
      uploadedPaths.push(path);
      const media_type=file.type.startsWith("image/")?"image":file.type.startsWith("video/")?"video":"file";
      const {error:metaError}=await db.from("post_media").insert({post_id:created.id,owner_id:user.id,storage_path:path,media_type,mime_type:file.type,byte_size:file.size,sort_order:i,placement:mediaPlacement});
      if(metaError){
        await db.storage.from("post-media").remove(uploadedPaths);
        await db.from("post_media").delete().eq("post_id",created.id);
        await db.from("posts").delete().eq("id",created.id);
        setError(metaError.message);setBusy(false);return;
      }
    }
    setBody("");setSelectedMedia([]);setMediaUploadStatus("");setMediaPlacement("center");try{sessionStorage.removeItem("zero-day-composer-draft");}catch{/* Ignore storage restrictions. */}
    setShowComposer(false);
    bodySelection.current={start:0,end:0};
    setNotice("تم نشر المنشور ومرفقاته.");
    setBusy(false);
    await load();
    }catch(error){
      const message=error instanceof Error?error.message:String(error);
      setError("تعذر إكمال نشر المنشور: "+message+" — بقي نص المنشور والمرفقات كما هي، حاول مرة أخرى.");
      setMediaUploadStatus("");
      setBusy(false);
    }
  }

  async function savePostEdit(postId:string){
    const value=editingPostBody.trim();
    const target=posts.find(item=>item.id===postId);
    if(!value||!target||(target.author_id!==user?.id&&!isAdmin)||!user)return;
    const existingCount=postMedia.filter(item=>item.post_id===postId).length;
    if(existingCount+editingPostMedia.length>4){setError(`هذا المنشور يحتوي على ${existingCount} مرفقات. الحد الأقصى 4 ملفات إجمالاً.`);return;}
    setBusy(true);setError("");
    const db=getSupabase();const uploadedPaths:string[]=[];const insertedMedia:PostMedia[]=[];
    try{
      for(let i=0;i<editingPostMedia.length;i++){
        const original=editingPostMedia[i];const inspected=await inspectImageFile(original);
        if(!inspected.type.startsWith("image/"))throw new Error("يمكن إضافة الصور فقط من تعديل المنشور.");
        if(inspected.type==="image/heic"||inspected.type==="image/avif")throw new Error("اختر صورة JPG أو PNG أو WebP بدلاً من HEIC/AVIF.");
        const file=await optimizePostImage(inspected);if(!file.type.startsWith("image/")||file.size>15*1024*1024)throw new Error("حجم الصورة يجب ألا يتجاوز 15MB.");
        const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":file.type==="image/gif"?"gif":"webp";
        const storagePath=`${user.id}/${postId}/${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await db.storage.from("post-media").upload(storagePath,file,{contentType:file.type,cacheControl:"31536000",upsert:false});
        if(uploadError)throw new Error(`تعذر رفع ${original.name}: ${uploadError.message}`);uploadedPaths.push(storagePath);
        const {data:row,error:metaError}=await db.from("post_media").insert({post_id:postId,owner_id:user.id,storage_path:storagePath,media_type:"image",mime_type:file.type,byte_size:file.size,sort_order:existingCount+i,placement:"center"}).select("id,post_id,storage_path,media_type,mime_type,byte_size,sort_order,placement").single();
        if(metaError||!row)throw new Error(metaError?.message||"تعذر حفظ بيانات الصورة.");insertedMedia.push(row as PostMedia);
      }
      const {error:updateError}=await db.from("posts").update({body:value,updated_at:new Date().toISOString()}).eq("id",postId);if(updateError)throw updateError;
      setPosts(items=>items.map(item=>item.id===postId?{...item,body:value}:item));if(insertedMedia.length)setPostMedia(items=>[...items,...insertedMedia]);
      setEditingPostId(null);setEditingPostBody("");setEditingPostMedia([]);setNotice(insertedMedia.length?`تم تعديل المنشور وإضافة ${insertedMedia.length} صورة.`:"تم تعديل المنشور.");
    }catch(saveError){
      if(insertedMedia.length)await db.from("post_media").delete().in("id",insertedMedia.map(item=>item.id));if(uploadedPaths.length)await db.storage.from("post-media").remove(uploadedPaths);
      setError(saveError instanceof Error?saveError.message:"تعذر حفظ تعديل المنشور.");
    }finally{setBusy(false);}
  }

  async function deletePostImage(postId:string,media:PostMedia){
    const target=posts.find(item=>item.id===postId);
    if(!target||(!isAdmin&&target.author_id!==user?.id)||!user||media.media_type!=="image")return;
    if(!window.confirm("تأكيد حذف هذه الصورة من المنشور؟"))return;
    setBusy(true);setError("");setNotice("");
    const db=getSupabase();
    const {error:rowError}=await db.from("post_media").delete().eq("id",media.id).eq("post_id",postId);
    if(rowError){setError("تعذر حذف الصورة: "+rowError.message);setBusy(false);return;}
    setPostMedia(items=>items.filter(item=>item.id!==media.id));
    const {error:storageError}=await db.storage.from("post-media").remove([media.storage_path]);
    if(storageError)setError("حُذفت الصورة من المنشور، لكن تعذر تنظيف ملف التخزين: "+storageError.message);
    else setNotice("تم حذف الصورة من المنشور.");
    setBusy(false);
  }

  async function deletePost(postId:string){
    const target=posts.find(item=>item.id===postId);
    if(!target||(target.author_id!==user?.id&&!isAdmin)||!window.confirm("تأكيد حذف المنشور وجميع تعليقاته ومرفقاته؟ لا يمكن التراجع عن الحذف."))return;setBusy(true);setError("");
    const db=getSupabase();const {data:media}=await db.from("post_media").select("storage_path").eq("post_id",postId);
    const paths=(media??[]).map(item=>item.storage_path);
    const {error:err}=await db.from("posts").delete().eq("id",postId);
    if(err)setError(err.message);else{if(paths.length){const {error:storageError}=await db.storage.from("post-media").remove(paths);if(storageError)setError("تم حذف المنشور، لكن تعذر تنظيف بعض المرفقات: "+storageError.message);}
      setPosts(items=>items.filter(item=>item.id!==postId));setComments(items=>items.filter(item=>item.post_id!==postId));setPostMedia(items=>items.filter(item=>item.post_id!==postId));setReactions(items=>items.filter(item=>item.post_id!==postId));setNotice("تم حذف المنشور.");}
    setBusy(false);
  }

  async function saveCommentEdit(commentId:string){
    const value=editingCommentBody.trim();if(!isAdmin||!value)return;setBusy(true);setError("");
    const {error:err}=await getSupabase().from("comments").update({body:value,updated_at:new Date().toISOString()}).eq("id",commentId);
    if(err)setError(err.message);else{setComments(items=>items.map(item=>item.id===commentId?{...item,body:value}:item));setEditingCommentId(null);setEditingCommentBody("");setNotice("تم تعديل التعليق.");}
    setBusy(false);
  }

  async function deleteComment(commentId:string){
    if(!isAdmin||!window.confirm("تأكيد حذف التعليق؟"))return;setBusy(true);setError("");
    const {error:err}=await getSupabase().from("comments").delete().eq("id",commentId);
    if(err)setError(err.message);else{setComments(items=>items.filter(item=>item.id!==commentId));setNotice("تم حذف التعليق.");}
    setBusy(false);
  }

  async function addComment(postId:string){
    const value=(commentDrafts[postId]||"").trim();if(!value||!user)return;
    setBusy(true);const {error:err}=await getSupabase().from("comments").insert({post_id:postId,author_id:user.id,body:value});
    if(err)setError(err.message);else{setCommentDrafts(v=>({...v,[postId]:""}));await load();}
    setBusy(false);
  }

  async function toggleReaction(postId:string,emoji:string){
    if(!user)return;
    setBusy(true);setError("");
    const db=getSupabase();
    const current=reactions.find(r=>r.post_id===postId&&r.user_id===user.id);
    const result = !current
      ? await db.from("reactions").insert({post_id:postId,user_id:user.id,reaction:emoji})
      : current.reaction===emoji
        ? await db.from("reactions").delete().eq("id",current.id)
        : await db.from("reactions").update({reaction:emoji}).eq("id",current.id);
    if(result.error)setError(result.error.message);else await load();
    setBusy(false);
  }

  async function toggleFollow(targetId:string){
    if(!user||targetId===user.id)return;setBusy(true);
    const isFollowing=followed.includes(targetId);
    const result=isFollowing
      ? await getSupabase().from("follows").delete().eq("follower_id",user.id).eq("following_id",targetId)
      : await getSupabase().from("follows").insert({follower_id:user.id,following_id:targetId});
    if(result.error)setError(result.error.message);else await load();
    setBusy(false);
  }

  async function saveProfile(e:FormEvent){
    e.preventDefault();if(!user)return;setBusy(true);setError("");
    const db=getSupabase();let avatarUrl=profile?.avatar_url??null;
    if(avatarFile){
      let verifiedAvatar:File;
      try{verifiedAvatar=await inspectImageFile(avatarFile);}catch(validationError){setError(validationError instanceof Error?validationError.message:"تعذر قراءة الصورة.");setBusy(false);return;}
      if(!verifiedAvatar.type.startsWith("image/")||verifiedAvatar.size>10*1024*1024){setError("اختر صورة JPG أو PNG أو WebP أو GIF بحجم لا يتجاوز 10MB.");setBusy(false);return;}
      const image=await optimizePostImage(verifiedAvatar);
      if(!image.type.startsWith("image/")||image.size>10*1024*1024){setError("تعذر تجهيز الصورة أو حجمها أكبر من 10MB.");setBusy(false);return;}
      const extension=image.type==="image/jpeg"?"jpg":image.type==="image/png"?"png":image.type==="image/webp"?"webp":image.type==="image/gif"?"gif":image.type==="image/heic"?"heic":image.type==="image/heif"?"heif":image.type==="image/avif"?"avif":"img";
      const path=`${user.id}/${crypto.randomUUID()}.${extension}`;
      const {error:uploadError}=await db.storage.from("avatars").upload(path,image,{contentType:image.type,cacheControl:"3600",upsert:false});
      if(uploadError){setError("تعذر رفع الصورة الشخصية: "+uploadError.message);setBusy(false);return;}
      avatarUrl=db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    }
    const {error:err}=await db.from("profiles").update({display_name:displayName.trim(),bio:bio.trim(),avatar_url:avatarUrl,updated_at:new Date().toISOString()}).eq("id",user.id);
    if(err)setError(err.message);else{setAvatarFile(null);setNotice("تم تحديث الملف الشخصي.");setEditingProfile(false);await load();}
    setBusy(false);
  }

  async function chooseBackground(backgroundId:string|null){
    if(!user)return;setBusy(true);setError("");setNotice("");
    const {error:err}=await getSupabase().from("profiles").update({profile_background_id:backgroundId,updated_at:new Date().toISOString()}).eq("id",user.id);
    if(err)setError(err.message);else{setNotice("تم تحديث خلفية ملفك الشخصي.");setShowBackgrounds(false);await load();}
    setBusy(false);
  }

  async function submitReport(postId:string){
    if(!user)return;
    setBusy(true);setError("");setNotice("");
    const {error:err}=await getSupabase().from("reports").insert({reporter_id:user.id,target_type:"post",target_id:postId,reason:reportReason,details:reportDetails.trim()});
    if(err)setError(err.message);else{setNotice("تم إرسال البلاغ للمراجعة.");setReportingPost(null);setReportDetails("");}
    setBusy(false);
  }

  async function savePost(postId:string){
    if(!user)return;
    const saved=savedPostIds.includes(postId);
    const result=saved
      ? await getSupabase().from("saved_posts").delete().eq("user_id",user.id).eq("post_id",postId)
      : await getSupabase().from("saved_posts").insert({user_id:user.id,post_id:postId});
    if(result.error)setError(result.error.message);
    else{setSavedPostIds(ids=>saved?ids.filter(id=>id!==postId):[...ids,postId]);setNotice(saved?"تمت إزالة المنشور من المحفوظات.":"تم حفظ المنشور.");}
  }

  async function markNotificationsRead(){
    if(!user)return;setBusy(true);
    const readAt=new Date().toISOString();
    const {error:err}=await getSupabase().from("notifications").update({read_at:readAt}).eq("user_id",user.id).is("read_at",null);
    if(err)setError(err.message);else setNotifications(items=>items.map(item=>item.read_at?item:{...item,read_at:readAt}));
    setBusy(false);
  }

  async function openNotification(item:Notification){
    if(!user||(!item.entity_id&&item.kind!=="admin_announcement"))return;
    const readAt=new Date().toISOString();
    const {error:readError}=await getSupabase().from("notifications").update({read_at:readAt}).eq("id",item.id).eq("user_id",user.id);
    if(readError){setError(readError.message);return;}
    setNotifications(items=>items.map(entry=>entry.id===item.id?{...entry,read_at:readAt}:entry));
    setShowNotifications(false);
    if(item.kind==="admin_announcement"){
      const target=typeof item.payload?.target_path==="string"?item.payload.target_path:"/home";
      const allowed=["/home","/home?compose=1","/store","/academy","/zero-day-courses","/challenges","/cyber-hub","/tools","/cases","/news","/reels","/zero-app","/chat/group","/members"];
      navigate(allowed.includes(target)?target:"/home");return;
    }
    if(item.kind==="direct_message"){navigate("/chat?conversation="+encodeURIComponent(item.entity_id||""));return;}
    if(item.kind==="follow"||item.entity_type==="profile"){
      const {data:person,error:profileError}=await getSupabase().from("profiles").select("username").eq("id",item.entity_id).maybeSingle();
      if(profileError||!person?.username){setError(profileError?.message||"تعذر العثور على ملف العضو.");return;}
      navigate("/profile/"+encodeURIComponent(person.username));return;
    }
    const payload=item.payload||{};
    const postId=typeof payload.post_id==="string"?payload.post_id:item.entity_type==="post"?item.entity_id:null;
    const commentId=typeof payload.comment_id==="string"?payload.comment_id:(item.entity_type==="comment"?item.entity_id:null);
    if(!postId){setError("هذا الإشعار لا يحتوي على رابط منشور صالح.");return;}
    const db=getSupabase();
    const currentPost=posts.find(post=>post.id===postId);
    if(!currentPost){
      const {data,error:postError}=await db.from("posts").select(`id,author_id,category_id,body,created_at,profiles(${PROFILE_SELECT})`).eq("id",postId).eq("status","published").eq("visibility","public").maybeSingle();
      if(postError||!data){setError(postError?.message||"المنشور لم يعد متاحاً أو لم يعد عاماً.");return;}
      setPosts(items=>[data as unknown as Post,...items.filter(post=>post.id!==postId)]);
      const [commentRows,reactionRows,mediaRows]=await Promise.all([
        db.from("comments").select(`id,post_id,author_id,body,created_at,profiles(${PROFILE_SELECT})`).eq("post_id",postId).eq("status","published").order("created_at",{ascending:true}).limit(200),
        db.from("reactions").select("id,post_id,comment_id,user_id,reaction").eq("post_id",postId),
        db.from("post_media").select("id,post_id,storage_path,media_type,mime_type,byte_size,sort_order,placement").eq("post_id",postId).order("sort_order")
      ]);
      if(!commentRows.error)setComments(items=>[...items.filter(comment=>comment.post_id!==postId),...((commentRows.data??[]) as unknown as Comment[])]);
      if(!reactionRows.error)setReactions(items=>[...items.filter(reaction=>reaction.post_id!==postId),...((reactionRows.data??[]) as Reaction[])]);
      if(!mediaRows.error)setPostMedia(items=>[...items.filter(media=>media.post_id!==postId),...((mediaRows.data??[]) as PostMedia[])]);
    }
    if(commentId&&!comments.some(comment=>comment.id===commentId)){
      const {data:commentRow,error:commentError}=await db.from("comments").select(`id,post_id,author_id,body,created_at,profiles(${PROFILE_SELECT})`).eq("id",commentId).eq("post_id",postId).eq("status","published").maybeSingle();
      if(commentError){setError(commentError.message);return;}
      if(commentRow)setComments(items=>[...items.filter(comment=>comment.id!==commentId),commentRow as unknown as Comment]);
    }
    setShowSavedOnly(false);
    setSelectedCategory("");
    setSearch("");
    setPendingNotificationTarget({postId,commentId});
  }

  async function reviewZeroAppNumberRequest(item:Notification,decision:"approve"|"reject"){
    const requestId=typeof item.payload?.request_id==="string"?item.payload.request_id:item.entity_id;
    if(!requestId||!isAdmin)return;
    setBusy(true);setError("");setNotice("");
    const {error:reviewError}=await getSupabase().rpc("zero_app_review_number_request",{_request_id:requestId,_decision:decision});
    if(reviewError)setError(reviewError.message==="admin_required"?"هذا الإجراء مخصص للإدارة.":reviewError.message==="request_not_pending"?"تمت معالجة هذا الطلب مسبقاً.":"تعذر معالجة طلب الرقم، حاول مرة أخرى.");
    else{
      const readAt=new Date().toISOString();
      await getSupabase().from("notifications").update({read_at:readAt}).eq("id",item.id).eq("user_id",user?.id);
      setNotifications(rows=>rows.map(row=>row.id===item.id?{...row,read_at:readAt}:row));
      setNotice(decision==="approve"?"تم تفعيل الرقم وإشعار العضو.":"تم رفض الطلب وإشعار العضو.");
    }
    setBusy(false);
  }

  async function claimStoreGift(item:Notification){
    const giftId=typeof item.payload?.gift_id==="string"?item.payload.gift_id:item.entity_id;
    if(!giftId)return;
    setBusy(true);setError("");setNotice("");
    const {error:err}=await getSupabase().rpc("claim_store_item_gift",{_gift_id:giftId});
    if(err)setError(err.message);
    else{setNotifications(rows=>rows.map(row=>row.id===item.id?{...row,read_at:new Date().toISOString(),payload:{...row.payload,claimed:true}}:row));setNotice("تم جمع الهدية مجاناً وإضافتها إلى مقتنياتك في المتجر.");}
    setBusy(false);
  }

  async function deleteNotification(id:string){
    const {error:err}=await getSupabase().from("notifications").delete().eq("id",id);
    if(err)setError(err.message);else setNotifications(items=>items.filter(item=>item.id!==id));
  }

  async function logout(){
    const {error:err}=await getSupabase().auth.signOut();
    if(err)setError(err.message);else navigate("/login",{replace:true});
  }

  return <main className="forum-shell">
    <header className="topbar">
      <button className="menu-toggle" type="button" aria-label="فتح قائمة أقسام المنتدى" aria-expanded={showSectionsMenu} onClick={()=>{setShowSectionsMenu(v=>!v);setShowAccountMenu(false);setShowNotifications(false);}}><Menu size={21} strokeWidth={1.9}/></button>
      <a className="brand" href="/home">ZERO DAY</a>
      <div className="top-actions"><button className="primary-btn small publish-top-button" type="button" onClick={()=>{setShowComposer(v=>!v);setShowAccountMenu(false);setShowNotifications(false);setShowSectionsMenu(false);}} aria-expanded={showComposer}><Plus size={17} strokeWidth={2}/> نشر</button><button className="icon-btn notification-bell" aria-label="الإشعارات" title="الإشعارات" aria-expanded={showNotifications} onClick={()=>{setShowNotifications(v=>!v);setShowAccountMenu(false);setShowSectionsMenu(false);}}><Bell size={19} strokeWidth={1.9}/>{notifications.filter(n=>!n.read_at).length>0&&<span>{notifications.filter(n=>!n.read_at).length}</span>}</button><button className="icon-btn account-avatar-button" aria-label="الحساب والملف الشخصي" aria-expanded={showAccountMenu} onClick={()=>{setShowAccountMenu(v=>!v);setShowNotifications(false);setShowSectionsMenu(false);}}><CosmeticAvatar src={profile?.avatar_url} fallback={profile?.display_name||profile?.username||"Z"} cosmetics={profile?.member_cosmetics}/></button></div>
    </header>
    {showSectionsMenu&&<><button className="section-menu-backdrop" aria-label="إغلاق القائمة" onClick={()=>setShowSectionsMenu(false)}></button><nav className="section-menu panel" aria-label="أقسام المنتدى"><div className="section-menu-title"><strong>أقسام ZERO DAY</strong><button className="icon-btn" onClick={()=>setShowSectionsMenu(false)} aria-label="إغلاق"><X size={16}/></button></div><a href="#feed" onClick={()=>setShowSectionsMenu(false)}><Newspaper size={19}/> المنشورات</a><Link to="/store" onClick={()=>setShowSectionsMenu(false)}><Gem size={19}/> متجر النقاط</Link><Link to="/academy" onClick={()=>setShowSectionsMenu(false)}><GraduationCap size={19}/> أكاديمية Zero Day</Link><Link to="/zero-day-courses" onClick={()=>setShowSectionsMenu(false)}><GraduationCap size={19}/> دورات ZERO DAY</Link><Link to="/challenges" onClick={()=>setShowSectionsMenu(false)}><Trophy size={19}/> ساحة التحديات</Link><Link to="/cyber-hub" onClick={()=>setShowSectionsMenu(false)}><BrainCircuit size={19}/> مركز Cyber Hub</Link><Link to="/tools" onClick={()=>setShowSectionsMenu(false)}><Wrench size={19}/> قسم الأدوات</Link><Link to="/cases" onClick={()=>setShowSectionsMenu(false)}><Scale size={19}/> غرفة حلّ القضايا</Link><Link to="/news" onClick={()=>setShowSectionsMenu(false)}><Megaphone size={19}/> الأخبار</Link><Link to="/reels" onClick={()=>setShowSectionsMenu(false)}><Clapperboard size={19}/> ZERO DAY REELS</Link><Link to="/zero-app" onClick={()=>setShowSectionsMenu(false)}><Send size={19}/> Zero App — الرسائل</Link><Link to="/members" onClick={()=>setShowSectionsMenu(false)}><Users size={19}/> الأعضاء</Link><Link to="/chat/group" onClick={()=>setShowSectionsMenu(false)}><Globe size={19}/> الدردشة العامة</Link><Link to="/chat" onClick={()=>setShowSectionsMenu(false)}><Lock size={19}/> الدردشة الخاصة</Link><a href="#lab" onClick={()=>setShowSectionsMenu(false)}><Terminal size={19}/> مختبر المطورين</a><a href="#security" onClick={()=>setShowSectionsMenu(false)}><ShieldCheck size={19}/> الأمن الدفاعي</a></nav></>}
    {showAccountMenu&&<section className="account-menu panel">
      <div className="account-menu-head" style={currentBackground?{backgroundImage:`linear-gradient(90deg,rgba(3,8,17,.92),rgba(3,8,17,.68)),url("${currentBackground.image_url}")`}:undefined}><CosmeticAvatar size={54} src={profile?.avatar_url} fallback={profile?.display_name||profile?.username||"Z"} cosmetics={profile?.member_cosmetics}/><div><strong style={{color:getMemberNameColor(profile?.member_cosmetics)}}>{profile?.display_name||profile?.username||"حساب ZERO DAY"}</strong><p className="muted tiny">@{profile?.username||"member"}</p><RankBadge rank={profile?.ranks}/></div><button className="icon-btn" onClick={()=>setShowAccountMenu(false)} aria-label="إغلاق"><X size={17}/></button></div>
      {editingProfile?<form className="profile-edit" onSubmit={saveProfile}><label>الاسم الظاهر<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60}/></label><label>النبذة<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={500} rows={2}/></label><label>الصورة الشخصية<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setAvatarFile(e.currentTarget.files?.[0]??null)}/><small className="muted">JPG / PNG / WebP · حتى 5MB</small></label><div className="account-menu-actions"><button className="primary-btn small" disabled={busy}>حفظ التعديلات</button><button className="ghost-btn small" type="button" onClick={()=>setEditingProfile(false)}>إلغاء</button></div></form>:<><p className="muted tiny">{profile?.bio||"أضف نبذة تعريفية قصيرة عنك."}</p><div className="account-menu-actions"><button className="ghost-btn small" onClick={()=>setEditingProfile(true)}>تعديل الملف الشخصي</button><Link className="ghost-btn small" to={"/profile/"+encodeURIComponent(profile?.username||"")}>ملفي العام</Link><Link className="ghost-btn small" to="/members">الأعضاء</Link><Link className="ghost-btn small" to="/store">متجر النقاط</Link><Link className="ghost-btn small" to="/academy">أكاديمية Zero Day</Link><Link className="ghost-btn small" to="/zero-day-courses">دورات ZERO DAY</Link><Link className="ghost-btn small" to="/challenges">ساحة التحديات</Link><Link className="ghost-btn small" to="/cyber-hub">Cyber Hub</Link><Link className="ghost-btn small" to="/chat/group">Zero Day Chat</Link><Link className="ghost-btn small" to="/chat">الدردشة الخاصة</Link>{isAdmin&&<Link className="ghost-btn small" to="/admin">لوحة الإدارة</Link>}</div></>}
      <div className="background-actions"><button className="ghost-btn small" type="button" onClick={()=>setShowBackgrounds(v=>!v)}>خلفية الملف الشخصي</button>{currentBackground&&<button className="link-button" type="button" disabled={busy} onClick={()=>void chooseBackground(null)}>إعادة الافتراضية</button>}</div>
      {showBackgrounds&&<div className="background-picker"><h4>مكتبة الخلفيات</h4><div className="background-grid">{backgrounds.map(bg=><button type="button" className={bg.id===profile?.profile_background_id?"background-option selected":"background-option"} key={bg.id} onClick={()=>void chooseBackground(bg.id)} disabled={busy} style={{backgroundImage:`linear-gradient(0deg,#020812dd,#02081222),url("${bg.image_url}")`}}><span>{bg.name_ar}</span></button>)}</div></div>}
      <button className="link-button account-logout" onClick={logout}>تسجيل الخروج</button>
    </section>}
    {showNotifications&&<section className="notification-drawer panel"><div className="notification-head"><strong>الإشعارات</strong><button className="link-button" disabled={busy||!notifications.some(n=>!n.read_at)} onClick={()=>void markNotificationsRead()}>تحديد الكل كمقروء</button></div>{notifications.length?notifications.map(item=><div className={item.read_at?"notification-item":"notification-item unread"} key={item.id}><span className="notification-kind-icon" aria-hidden="true">{notificationIcon(item.kind)}</span>{item.kind==="store_gift"?<div className="store-gift-notification"><strong><Gift size={16}/> الإدارة منحتك {String(item.payload?.item_name||"عنصراً من المتجر")}</strong><p className="muted tiny">السبب: {String(item.payload?.reason||"هدية من الإدارة")}</p>{item.payload?.claimed===true?<span className="store-active-state">تم جمع الهدية — موجودة في مقتنياتك</span>:<button className="primary-btn small" disabled={busy} onClick={()=>void claimStoreGift(item)}>جمع مجاناً</button>}</div>:item.kind==="zero_app_number_request"&&isAdmin?<div className="zero-app-admin-request"><strong>طلب رقم جديد في Zero App</strong><p>الرقم: <b dir="ltr">{String(item.payload?.number||"—")}</b></p><p>العضو: <b>{String(item.payload?.member_name||"عضو")}</b></p><p>{item.payload?.request_type==="purchase"?"طلب شراء":"طلب تفعيل"}{item.payload?.request_type==="purchase"?" · "+Number(item.payload?.price_points||0).toLocaleString("ar")+" نقطة":""}</p><div><button className="primary-btn small" disabled={busy} onClick={()=>void reviewZeroAppNumberRequest(item,"approve")}>تفعيل</button><button className="danger-btn small" disabled={busy} onClick={()=>void reviewZeroAppNumberRequest(item,"reject")}>رفض</button></div></div>:<button type="button" className="notification-open-target" onClick={()=>void openNotification(item)}><strong>{notificationTitle(item)}</strong><p className="muted tiny">{notificationDescription(item)}</p></button>}<button className="icon-btn" title="حذف الإشعار" onClick={()=>void deleteNotification(item.id)} aria-label="حذف الإشعار"><Trash2 size={15}/></button></div>):<p className="muted">لا توجد إشعارات حالياً.</p>}</section>}
    <div className="forum-layout">
      <aside className="sidebar panel"><h3>مساحة المجتمع</h3><a href="#feed"><Newspaper size={17}/> آخر المنشورات</a><a href="#news"><Megaphone size={17}/> الأخبار التقنية</a><a href="#lab"><Terminal size={17}/> مختبر المطورين</a><a href="#security"><ShieldCheck size={17}/> الأمن الدفاعي</a><p className="muted tiny">ZERO DAY · الإصدار 2.0</p></aside>
      <section className="feed-column" id="feed">
        <div className="welcome panel welcome-image"><img src="/images/welcome-zero-day.png" alt="ZERO DAY" /></div>
        {showComposer&&<form className="composer panel" onSubmit={publish}><div className="composer-head"><strong>إنشاء منشور جديد</strong><button className="icon-btn" type="button" aria-label="إغلاق نافذة النشر" onClick={()=>setShowComposer(false)}><X size={16}/></button></div><div className="composer-category"><span>تصنيف المنشور</span><div className="zd-category-picker"><button type="button" className="zd-category-trigger" aria-haspopup="listbox" aria-expanded={categoryMenuOpen} onClick={()=>setCategoryMenuOpen(open=>!open)}><span>{categories.find(category=>category.id===selectedCategory)?.name_ar||"بدون تصنيف"}</span><span className={"zd-category-chevron"+(categoryMenuOpen?" open":"")}><ChevronDown size={16}/></span></button>{categoryMenuOpen&&<div className="zd-category-options" role="listbox" aria-label="تصنيف المنشور"><button type="button" role="option" aria-selected={!selectedCategory} className={!selectedCategory?"selected":""} onClick={()=>{setSelectedCategory("");setCategoryMenuOpen(false);}}>بدون تصنيف</button>{categories.map(category=><button key={category.id} type="button" role="option" aria-selected={selectedCategory===category.id} className={selectedCategory===category.id?"selected":""} onClick={()=>{setSelectedCategory(category.id);setCategoryMenuOpen(false);}}><span><Tag size={15}/></span>{category.name_ar}{selectedCategory===category.id&&<span className="zd-category-check"><Check size={14}/></span>}</button>)}</div>}</div></div><div className="composer-tools"><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","bold")}><Bold size={16}/> عريض</button><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","italic")}><Italic size={16}/> مائل</button><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","heading")}><Heading2 size={16}/> عنوان</button><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","list")}><List size={16}/> قائمة</button><button type="button" title="قائمة مرقمة تلقائياً" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","ordered-list")}><ListOrdered size={16}/> ترقيم</button><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","link")}><Link2 size={16}/> رابط</button><label>لون النص <input onPointerDown={()=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};}} type="color" value={editorColor} onChange={e=>setEditorColor(e.target.value)}/></label><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","color")}><Palette size={16}/> تطبيق اللون</button><label>حجم الخط <select onPointerDown={()=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};}} value={editorFontSize} onChange={e=>setEditorFontSize(e.target.value)}><option value="14">صغير</option><option value="16">عادي</option><option value="18">كبير</option><option value="22">كبير جداً</option><option value="26">عنوان</option></select></label><button type="button" onPointerDown={e=>{const f=bodyEditorRef.current;if(f)bodySelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("new","size")}>تطبيق الحجم</button></div><textarea ref={bodyEditorRef} onSelect={e=>{bodySelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onKeyDown={e=>handleEditorKeyDown("new",e)} onKeyUp={e=>{bodySelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onMouseUp={e=>{bodySelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onBlur={e=>{bodySelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} value={body} onChange={e=>setBody(e.target.value)} maxLength={20000} placeholder="ما الذي تعمل عليه اليوم؟ شارك معرفة أو سؤالاً تقنياً…" rows={4}/><div className="composer-attachments"><label>مكان عرض الصورة داخل بطاقة المنشور<select value={mediaPlacement} onChange={e=>setMediaPlacement(e.target.value as "left"|"center"|"right"|"full")}><option value="right">يمين</option><option value="center">وسط</option><option value="left">يسار</option><option value="full">بعرض البطاقة</option></select></label><div className="post-media-picker"><span><Plus size={16}/> إرفاق صور أو فيديو أو PDF</span><input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.avif,video/mp4,video/quicktime,.mp4,.mov,application/pdf,.pdf" multiple onChange={e=>{const input=e.currentTarget;const files=Array.from(input.files||[]).slice(0,4);input.value="";if(!files.length){setMediaUploadStatus("لم يتم اختيار ملف.");return;}void (async()=>{try{const inspected=await Promise.all(files.map(file=>inspectImageFile(file)));setSelectedMedia(inspected);setError("");setMediaUploadStatus(`تم استلام ${inspected.length} ملف: ${inspected.map(file=>file.name).join("، ")} — جاهز للنشر`);}catch(validationError){setSelectedMedia([]);setError(validationError instanceof Error?validationError.message:"تعذر قراءة الملفات المحددة.");setMediaUploadStatus("");}})();}}/></div><span className="muted tiny">{selectedMedia.length}/4 ملفات · 15MB لكل ملف</span>{mediaUploadStatus&&<span className="upload-status" role="status">{mediaUploadStatus}</span>}{selectedMedia.map((file,i)=><span className="attachment-chip" key={file.name+"-"+i}>{file.name}</span>)}{selectedMedia.map((file,i)=>selectedMediaPreviews[i]?<div className="attachment-preview" key={file.name+"-preview-"+i}><img src={selectedMediaPreviews[i]} alt={file.name} style={{maxWidth:"120px",maxHeight:"120px",objectFit:"cover",borderRadius:"10px"}}/><span>{file.name}</span><button type="button" className="link-button" onClick={()=>setSelectedMedia(items=>items.filter((_,index)=>index!==i))}>إزالة</button></div>:null)}</div><div className="composer-foot"><span className="muted tiny">{body.length}/20000</span><button className="primary-btn small" disabled={busy||!body.trim()}>{busy?"جارٍ النشر…":<><Send size={16}/> نشر المنشور</>}</button></div></form>}
        <div className="category-filter panel"><button className={!selectedCategory?"category-chip active":"category-chip"} onClick={()=>setSelectedCategory("")} type="button">الكل</button>{categories.map(category=><button key={category.id} type="button" className={selectedCategory===category.id?"category-chip active":"category-chip"} onClick={()=>setSelectedCategory(category.id)}>{category.name_ar}</button>)}</div>
        <div className="search-bar panel"><input aria-label="البحث في المنشورات" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في المنشورات والأعضاء…"/><button className={showSavedOnly?"category-chip active":"category-chip"} type="button" onClick={()=>setShowSavedOnly(v=>!v)}>المحفوظات ({savedPostIds.length})</button></div>
        {error&&<p className="notice" role="alert">{error}</p>}{notice&&<p className="success-note" role="status">{notice}</p>}
        {loading?<div className="panel empty">جارٍ تحميل المنشورات…</div>:filteredPosts.length===0?<div className="panel empty"><h3>لا توجد منشورات مطابقة</h3><p className="muted">كن أول من يشارك في المجتمع.</p></div>:filteredPosts.map(post=>{
          const postComments=comments.filter(c=>c.post_id===post.id);
          const postReactions=reactions.filter(r=>r.post_id===post.id);
          const postBackground=post.profiles?.member_cosmetics?.equipped_post_background||"none";
          return <article id={"post-"+post.id} className={"post panel"+(postBackground!=="none"?" has-post-background post-bg-"+postBackground:"")} key={post.id}>
            <div className="post-author"><CosmeticAvatar src={post.profiles?.avatar_url} fallback={post.profiles?.display_name||post.profiles?.username||"Z"} cosmetics={post.profiles?.member_cosmetics}/><div className="author-meta"><Link to={post.profiles?.username?"/profile/"+encodeURIComponent(post.profiles.username):"/members"}><strong className={getMemberNameFrameClass(post.profiles?.member_cosmetics)} style={{color:getMemberNameColor(post.profiles?.member_cosmetics)}}>{post.profiles?.display_name||post.profiles?.username||"عضو"}</strong></Link><p className="muted tiny">@{post.profiles?.username||"member"} · {new Date(post.created_at).toLocaleString()}</p><RankBadge rank={post.profiles?.ranks}/></div>
              {user&&post.author_id!==user.id&&<button className="ghost-btn small" disabled={busy} onClick={()=>void toggleFollow(post.author_id)}>{followed.includes(post.author_id)?"إلغاء المتابعة":"متابعة"}</button>}
              <button className="icon-btn" title={savedPostIds.includes(post.id)?"إزالة من المحفوظات":"حفظ المنشور"} aria-label={savedPostIds.includes(post.id)?"إزالة من المحفوظات":"حفظ المنشور"} onClick={()=>void savePost(post.id)}>{savedPostIds.includes(post.id)?<BookmarkCheck size={18}/>:<Bookmark size={18}/>}</button>
              {(isAdmin||post.author_id===user?.id)&&<><button className="link-button" type="button" onClick={()=>{setEditingPostId(post.id);setEditingPostBody(post.body);setEditingPostMedia([]);setDeletingPostMediaPostId(null);}}><Pencil size={15}/> تعديل المنشور</button>{postMedia.some(media=>media.post_id===post.id&&media.media_type==="image")&&<button className="link-button" type="button" disabled={busy} onClick={()=>setDeletingPostMediaPostId(current=>current===post.id?null:post.id)}><Trash2 size={15}/> {deletingPostMediaPostId===post.id?"إلغاء حذف الصورة":"حذف الصورة"}</button>}</>}{(isAdmin||post.author_id===user?.id)&&<button className="link-button" type="button" disabled={busy} onClick={()=>void deletePost(post.id)}><Trash2 size={15}/> حذف المنشور</button>}
              {post.author_id!==user?.id&&!isAdmin&&<button className="link-button" type="button" onClick={()=>{setReportingPost(reportingPost===post.id?null:post.id);setReportDetails("");}}><Flag size={15}/> إبلاغ</button>}
            </div>
            {post.category_id&&<span className="post-category">{categories.find(category=>category.id===post.category_id)?.name_ar||"تصنيف"}</span>}
            {editingPostId===post.id&&(isAdmin||post.author_id===user?.id)?<div className="admin-content-edit"><div className="composer-tools"><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","bold")}><Bold size={16}/> عريض</button><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","italic")}><Italic size={16}/> مائل</button><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","heading")}><Heading2 size={16}/> عنوان</button><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","list")}><List size={16}/> قائمة</button><button type="button" title="قائمة مرقمة تلقائياً" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","ordered-list")}><ListOrdered size={16}/> ترقيم</button><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","link")}><Link2 size={16}/> رابط</button><label>لون النص <input onPointerDown={()=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};}} type="color" value={editorColor} onChange={e=>setEditorColor(e.target.value)}/></label><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","color")}><Palette size={16}/> تطبيق اللون</button><label>حجم الخط <select onPointerDown={()=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};}} value={editorFontSize} onChange={e=>setEditorFontSize(e.target.value)}><option value="14">صغير</option><option value="16">عادي</option><option value="18">كبير</option><option value="22">كبير جداً</option><option value="26">عنوان</option></select></label><button type="button" onPointerDown={e=>{const f=editEditorRef.current;if(f)editSelection.current={start:f.selectionStart,end:f.selectionEnd};e.preventDefault();}} onClick={()=>formatSelectedText("edit","size")}>تطبيق الحجم</button></div><textarea ref={editEditorRef} onSelect={e=>{editSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onKeyDown={e=>handleEditorKeyDown("edit",e)} onKeyUp={e=>{editSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onMouseUp={e=>{editSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onBlur={e=>{editSelection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} value={editingPostBody} onChange={e=>setEditingPostBody(e.target.value)} rows={4} maxLength={20000}/><div className="composer-attachments"><div className="post-media-picker"><label><Plus size={16}/> إضافة صورة للمنشور<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.avif" multiple onChange={e=>{const input=e.currentTarget;const files=Array.from(input.files||[]);input.value="";if(!files.length)return;void (async()=>{try{const currentCount=postMedia.filter(item=>item.post_id===post.id).length;if(currentCount+editingPostMedia.length+files.length>4)throw new Error("الحد الأقصى 4 صور أو مرفقات للمنشور.");const inspected=await Promise.all(files.map(inspectImageFile));if(inspected.some(file=>!file.type.startsWith("image/")))throw new Error("يمكن إضافة الصور فقط هنا.");if(inspected.some(file=>file.type==="image/heic"||file.type==="image/avif"))throw new Error("اختر JPG أو PNG أو WebP بدلاً من HEIC/AVIF.");if(inspected.some(file=>file.size>15*1024*1024))throw new Error("حجم كل صورة يجب ألا يتجاوز 15MB.");setEditingPostMedia(items=>[...items,...inspected].slice(0,4-currentCount));setError("");}catch(fileError){setError(fileError instanceof Error?fileError.message:"تعذر قراءة الصور المحددة.");}})();}}/></label></div><span className="muted tiny">{postMedia.filter(item=>item.post_id===post.id).length+editingPostMedia.length}/4 صور</span>{editingPostMedia.map((file,index)=><div className="attachment-preview" key={file.name+"-"+index}><img src={editingPostMediaPreviews[index]} alt={file.name} style={{maxWidth:"100px",maxHeight:"100px",objectFit:"cover",borderRadius:"10px"}}/><span>{file.name}</span><button type="button" className="link-button" onClick={()=>setEditingPostMedia(items=>items.filter((_,i)=>i!==index))}>إزالة</button></div>)}</div><div><button className="primary-btn small" type="button" disabled={busy||!editingPostBody.trim()} onClick={()=>void savePostEdit(post.id)}>حفظ التعديل</button><button className="ghost-btn small" type="button" onClick={()=>{setEditingPostId(null);setEditingPostBody("");setEditingPostMedia([]);}}>إلغاء</button></div></div>:<LongText text={post.body}/>}
            {!!postMedia.filter(media=>media.post_id===post.id).length&&<div className="post-media-grid">{postMedia.filter(media=>media.post_id===post.id).map(media=>{const url=getSupabase().storage.from("post-media").getPublicUrl(media.storage_path).data.publicUrl;return media.media_type==="image"?<div className="post-media-item" key={media.id}><a className={"post-media-placement-"+(media.placement||"center")} href={url} target="_blank" rel="noreferrer"><img src={url} alt="مرفق المنشور" loading="lazy"/></a>{deletingPostMediaPostId===post.id&&(isAdmin||post.author_id===user?.id)&&<button className="link-button" type="button" disabled={busy} onClick={()=>void deletePostImage(post.id,media)}><Trash2 size={14}/> حذف هذه الصورة</button>}</div>:media.media_type==="video"?<video key={media.id} src={url} controls preload="metadata"/>:<a key={media.id} className="file-attachment" href={url} target="_blank" rel="noreferrer">فتح ملف PDF</a>;})}</div>}
            <div className="reaction-row">{EMOJIS.map(emoji=>{const count=postReactions.filter(r=>r.reaction===emoji).length;const mine=postReactions.some(r=>r.user_id===user?.id&&r.reaction===emoji);return <button key={emoji} className={mine?"reaction active":"reaction"} disabled={busy} onClick={()=>void toggleReaction(post.id,emoji)}><ReactionIcon emoji={emoji}/> <span>{count}</span></button>;})}</div>
            {reportingPost===post.id&&<form className="report-form" onSubmit={e=>{e.preventDefault();void submitReport(post.id);}}><label>سبب البلاغ<select value={reportReason} onChange={e=>setReportReason(e.target.value)}><option>محتوى غير مناسب</option><option>تحرش أو إساءة</option><option>معلومات مضللة</option><option>انتهاك خصوصية</option><option>رسائل مزعجة أو احتيال</option><option>محتوى ضار أو مخالف</option></select></label><label>تفاصيل إضافية<textarea value={reportDetails} onChange={e=>setReportDetails(e.target.value)} rows={2} maxLength={4000} placeholder="اشرح سبب البلاغ (اختياري)…"/></label><div><button className="primary-btn small" disabled={busy}>إرسال البلاغ</button><button className="ghost-btn small" type="button" onClick={()=>setReportingPost(null)}>إلغاء</button></div></form>}
            <div className="comment-list">{postComments.map(c=><div id={"comment-"+c.id} className="comment" key={c.id}><strong className={getMemberNameFrameClass(c.profiles?.member_cosmetics)}>{c.profiles?.display_name||c.profiles?.username||"عضو"}</strong><RankBadge rank={c.profiles?.ranks}/>{editingCommentId===c.id&&isAdmin?<div className="admin-content-edit"><textarea value={editingCommentBody} onChange={e=>setEditingCommentBody(e.target.value)} rows={2} maxLength={8000}/><button className="primary-btn small" type="button" disabled={busy||!editingCommentBody.trim()} onClick={()=>void saveCommentEdit(c.id)}>حفظ</button><button className="ghost-btn small" type="button" onClick={()=>{setEditingCommentId(null);setEditingCommentBody("");}}>إلغاء</button></div>:<span>{c.body}</span>}<time>{new Date(c.created_at).toLocaleTimeString()}</time>{isAdmin&&<span className="admin-comment-actions"><button className="link-button" type="button" onClick={()=>{setEditingCommentId(c.id);setEditingCommentBody(c.body);}}>تعديل</button><button className="link-button" type="button" onClick={()=>void deleteComment(c.id)}>حذف</button></span>}</div>)}</div>
            <form className="comment-form" onSubmit={e=>{e.preventDefault();void addComment(post.id);}}><input value={commentDrafts[post.id]||""} onChange={e=>setCommentDrafts(v=>({...v,[post.id]:e.target.value}))} maxLength={8000} placeholder="اكتب تعليقاً…" /><button className="ghost-btn small" disabled={busy||!(commentDrafts[post.id]||"").trim()}>تعليق</button></form>
          </article>;
        })}
        <section className="panel feature-grid" id="news"><div><h3>الأخبار التقنية</h3>{news.length?news.map(item=><article className="news-item" key={item.id}>{item.image_url&&<img src={item.image_url} alt="" loading="lazy"/>}<div><a href={item.original_url} target="_blank" rel="noreferrer">{item.title}</a><p className="muted tiny">{item.source_name} · {item.published_at?new Date(item.published_at).toLocaleDateString():""}</p><p className="muted">{item.summary}</p></div></article>):<p className="muted">لا توجد أخبار منشورة حالياً. يستطيع المدير نشر خبر أو تشغيل مزامنة المصادر من لوحة الإدارة.</p>}</div><div id="lab"><h3>مختبر المطورين</h3><p className="muted">أدوات البرمجة والتحليل والتوثيق قيد ربط الخدمات.</p></div><div id="security"><h3>الأمن الدفاعي</h3><p className="muted">مراجعات أمنية للأنظمة المملوكة أو المصرح بها.</p></div></section>
      </section>
      <aside className="right-rail"><div className="panel"><h3>ملفك الشخصي</h3><p>{profile?.display_name||profile?.username||"عضو جديد"}</p><RankBadge rank={profile?.ranks}/><p className="muted tiny">{profile?.bio||"أضف نبذة عنك."}</p><p className="muted tiny">تتابع {followed.length} عضواً</p></div><div className="panel"><h3>حالة المنصة</h3><p className="status-dot">متصل بقاعدة البيانات</p><p className="muted tiny">منشورات حقيقية · تحديثات Realtime</p></div></aside>
    </div>
  </main>;
}