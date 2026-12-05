import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { Link,useNavigate } from "react-router-dom";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "../lib/supabase";
import LongText from "../components/LongText";
import RankBadge from "../components/RankBadge";

type Message={id:string;sender_id:string;body:string;created_at:string;deleted_at:string|null};
type Person={id:string;username:string;display_name:string;avatar_url:string|null;ranks:{id:string;slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number;html_template?:string}|{id:string;slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean;priority:number;html_template?:string}[]|null};
export default function CommunityChat(){
 const navigate=useNavigate();const bottom=useRef<HTMLDivElement|null>(null);
 const [userId,setUserId]=useState("");const [messages,setMessages]=useState<Message[]>([]);const [people,setPeople]=useState<Record<string,Person>>({});const peopleRef=useRef<Record<string,Person>>({});
 const [draft,setDraft]=useState("");const [loading,setLoading]=useState(true);const [sending,setSending]=useState(false);const [isAdmin,setIsAdmin]=useState(false);const [editingId,setEditingId]=useState<string|null>(null);const [editingBody,setEditingBody]=useState("");const [error,setError]=useState("");const [fullScreen,setFullScreen]=useState(false);
 const load=useCallback(async()=>{
  const db=getSupabase();const {data,error:err}=await db.from("community_chat_messages").select("id,sender_id,body,created_at,deleted_at").is("deleted_at",null).order("created_at",{ascending:false}).limit(120);
  if(err){setError(err.message);return;}const rows=((data??[]) as Message[]).reverse();setMessages(rows);
  const ids=[...new Set(rows.map(m=>m.sender_id))];if(ids.length){const {data:profiles}=await db.from("profiles").select("id,username,display_name,avatar_url,ranks(id,slug,name_ar,color,frame_style,icon,animated,priority,html_template)").in("id",ids);const map=Object.fromEntries((profiles??[]).map(p=>[p.id,p as unknown as Person]));peopleRef.current=map;setPeople(map);}
 },[]);
 useEffect(()=>{let alive=true;let channel:RealtimeChannel|null=null;(async()=>{
  const db=getSupabase();const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user){navigate("/login",{replace:true});return;}if(!alive)return;setUserId(user.id);
  const [join,admin]=await Promise.all([
   db.from("community_chat_members").insert({room_slug:"zero-day-chat",user_id:user.id}),
   db.rpc("has_role",{_user_id:user.id,_role:"admin"})
  ]);
  if(join.error&&join.error.code!=="23505")setError(join.error.message);
  setIsAdmin(admin.data===true);
  channel=db.channel("zero-day-community-chat")
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"community_chat_messages"},payload=>{
    const row=payload.new as Message;
    setMessages(old=>old.some(item=>item.id===row.id)?old:[...old,row].slice(-120));
    if(!peopleRef.current[row.sender_id])void db.from("profiles").select("id,username,display_name,avatar_url").eq("id",row.sender_id).maybeSingle().then(({data})=>{if(data){const person=data as unknown as Person;peopleRef.current={...peopleRef.current,[person.id]:person};setPeople(old=>({...old,[person.id]:person}));}});
   })
   .on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_chat_messages"},payload=>{const updated=payload.new as Message;setMessages(old=>old.map(item=>item.id===updated.id?updated:item));})
   .on("postgres_changes",{event:"DELETE",schema:"public",table:"community_chat_messages"},payload=>{
    const removed=(payload.old as {id?:string}).id;if(removed)setMessages(old=>old.filter(item=>item.id!==removed));
   }).subscribe(status=>{if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")setError("انقطع الاتصال اللحظي بالغرفة؛ جارٍ إعادة الاتصال.");});
  await load();if(!alive)return;
  setLoading(false);
 })();return()=>{alive=false;if(channel)void getSupabase().removeChannel(channel);};},[navigate,load]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth",block:"end"});},[messages]);
 useEffect(()=>{function onKeyDown(e:KeyboardEvent){if(e.key==="Escape")setFullScreen(false);}window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[]);
 async function send(e:FormEvent){e.preventDefault();const body=draft.trim();if(!body||!userId||sending)return;setSending(true);setError("");try{const {data,error:err}=await getSupabase().from("community_chat_messages").insert({sender_id:userId,body}).select("id,sender_id,body,created_at,deleted_at").single();if(err)throw err;if(data){const row=data as Message;setMessages(old=>old.some(item=>item.id===row.id)?old:[...old,row].slice(-120));}setDraft("");}catch(err){setError(err instanceof Error?err.message:"تعذر إرسال الرسالة.");}finally{setSending(false);}}
 async function remove(id:string){if(!isAdmin||!window.confirm("تأكيد حذف الرسالة نهائياً؟"))return;const {error:err}=await getSupabase().from("community_chat_messages").delete().eq("id",id);if(err)setError(err.message);else setMessages(rows=>rows.filter(m=>m.id!==id));}
 async function saveEdit(id:string){const body=editingBody.trim();if(!isAdmin||!body)return;const {data,error:err}=await getSupabase().from("community_chat_messages").update({body}).eq("id",id).select("id,sender_id,body,created_at,deleted_at").single();if(err){setError(err.message);return;}setMessages(rows=>rows.map(m=>m.id===id?data as Message:m));setEditingId(null);setEditingBody("");}
 return <main className={fullScreen?"community-chat-shell is-fullscreen":"community-chat-shell"}>
  <header className="chat-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">PUBLIC COMMUNITY ROOM</span><h1>Zero Day Chat</h1></div><div className="community-chat-header-actions"><Link className="ghost-btn small" to="/chat">الخاص المشفّر</Link><Link className="ghost-btn small" to="/members">الأعضاء</Link><Link className="primary-btn small chat-back-forum" to="/home">← الرجوع للمنتدى</Link></div></header>
  <section className="panel community-chat-info"><span className="community-chat-pulse"/><div><strong>غرفة عامة مفتوحة للأعضاء</strong><p className="muted tiny">دخول تلقائي عند فتح الغرفة · رسائل فورية · المدير والمشرفون يديرون الإساءة</p></div><span className="community-chat-room-name">ZERO DAY</span></section>
  {error&&<p className="notice" role="alert">{error}</p>}
  <section className="panel community-chat-window">
   <button type="button" className="community-room-expand" onClick={()=>setFullScreen(value=>!value)} aria-label={fullScreen?"إنهاء ملء الشاشة":"تكبير المحادثات إلى ملء الشاشة"} title={fullScreen?"تصغير":"ملء الشاشة"}>{fullScreen?"⤡":"⛶"}</button>
   <div className="community-chat-messages">{loading?<div className="empty">جارٍ الاتصال بالغرفة…</div>:messages.length?messages.map(m=>{const p=people[m.sender_id];return <article className={m.sender_id===userId?"community-message mine":"community-message"} key={m.id}><div className="community-message-avatar">{p?.avatar_url?<img src={p.avatar_url} alt=""/>:(p?.display_name||p?.username||"Z").slice(0,1).toUpperCase()}</div><div className="community-message-content"><div className="community-message-meta"><strong>{m.sender_id===userId?"أنت":p?.display_name||p?.username||"عضو"}</strong><RankBadge rank={Array.isArray(p?.ranks)?p.ranks[0]:p?.ranks}/><time>{new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time>{isAdmin&&<><button type="button" className="community-delete" onClick={()=>{setEditingId(m.id);setEditingBody(m.body);}} aria-label="تعديل الرسالة">تعديل</button><button type="button" className="community-delete" onClick={()=>void remove(m.id)} aria-label="حذف الرسالة">حذف</button></>}</div>{editingId===m.id&&isAdmin?<div className="community-message-edit"><textarea value={editingBody} onChange={e=>setEditingBody(e.target.value)} rows={3} maxLength={2000}/><button type="button" className="primary-btn small" onClick={()=>void saveEdit(m.id)} disabled={!editingBody.trim()}>حفظ</button><button type="button" className="ghost-btn small" onClick={()=>{setEditingId(null);setEditingBody("");}}>إلغاء</button></div>:<LongText text={m.body}/>}</div></article>;}):<div className="empty"><h3>مرحباً بك في Zero Day Chat</h3><p>ابدأ أول محادثة في غرفة المجتمع.</p></div>}<div ref={bottom}/></div>
   <form className="community-chat-compose" onSubmit={send}><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={2} maxLength={2000} placeholder="اكتب رسالة للمجتمع…"/><div><small className="muted">حتى 2000 حرف · حد إرسال تلقائي لمنع الإزعاج</small><button className="primary-btn" disabled={sending||!draft.trim()}>{sending?"إرسال…":"إرسال"}</button></div></form>
  </section>
  <p className="community-chat-disclaimer">تنبيه: هذه غرفة عامة؛ الرسائل ليست مشفّرة من طرف إلى طرف ويمكن للمشرفين مراجعتها وإزالة المحتوى المخالف. المحادثات الخاصة المشفّرة تبقى في صفحة الدردشة الخاصة.</p>
 </main>;
}
