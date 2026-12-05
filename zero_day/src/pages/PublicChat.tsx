import { useCallback,useEffect,useState,type FormEvent } from "react";
import { Link,useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";

type Message={id:string;sender_id:string;body:string;created_at:string;deleted_at:string|null};
type Person={id:string;username:string;display_name:string;avatar_url:string|null;ranks:{slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean}|{name_ar:string;color:string;frame_style:string;icon:string;animated:boolean}[]|null};
type Visible=Message&{person:Person|null};

export default function PublicChat(){
 const navigate=useNavigate();const [userId,setUserId]=useState("");const [draft,setDraft]=useState("");const [messages,setMessages]=useState<Visible[]>([]);
 const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [isAdmin,setIsAdmin]=useState(false);
 const load=useCallback(async()=>{const db=getSupabase();const {data,error:err}=await db.from("community_chat_messages").select("id,sender_id,body,created_at,deleted_at").is("deleted_at",null).order("created_at",{ascending:false}).limit(80);if(err){setError(err.message);return;}const rows=(data??[]) as Message[];const ids=[...new Set(rows.map(m=>m.sender_id))];const {data:people}=ids.length?await db.from("profiles").select("id,username,display_name,avatar_url,ranks(slug,name_ar,color,frame_style,icon,animated)").in("id",ids):{data:[] as Person[]};const map=new Map((people??[]).map(p=>[p.id,p as Person]));setMessages(rows.reverse().map(m=>({...m,person:map.get(m.sender_id)||null})));},[]);
 useEffect(()=>{let alive=true;(async()=>{const db=getSupabase();const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user){navigate("/login",{replace:true});return;}if(!alive)return;setUserId(user.id);const {data:role}=await db.rpc("has_role",{_user_id:user.id,_role:"admin"});if(role===true)setIsAdmin(true);
  const {error:joinError}=await db.from("community_chat_members").insert({room_slug:"zero-day-chat",user_id:user.id});if(joinError&&joinError.code!=="23505"){setError(joinError.message);setLoading(false);return;}
  await load();if(alive)setLoading(false);
 })();
 const channel=getSupabase().channel("zd-public-room")
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"community_chat_messages"},async payload=>{
   const row=payload.new as unknown as Message;if(!row?.id||row.deleted_at)return;
   const {data:person}=await getSupabase().from("profiles").select("id,username,display_name,avatar_url,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("id",row.sender_id).maybeSingle();
   setMessages(current=>current.some(item=>item.id===row.id)?current:[...current,{...row,person:person as Person|null}].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-80));
  })
  .on("postgres_changes",{event:"DELETE",schema:"public",table:"community_chat_messages"},payload=>{
   const id=(payload.old as {id?:string}).id;if(id)setMessages(current=>current.filter(item=>item.id!==id));
  })
  .on("postgres_changes",{event:"UPDATE",schema:"public",table:"community_chat_messages"},payload=>{
   const row=payload.new as unknown as Message;if(row?.deleted_at)setMessages(current=>current.filter(item=>item.id!==row.id));
  })
  .subscribe();
 return()=>{alive=false;void getSupabase().removeChannel(channel);};},[navigate,load]);
 async function send(e:FormEvent){e.preventDefault();const body=draft.trim();if(!body||!userId)return;setBusy(true);setError("");const db=getSupabase();const {data:created,error:err}=await db.from("community_chat_messages").insert({sender_id:userId,body}).select("id,sender_id,body,created_at,deleted_at").single();if(err)setError(err.message);else if(created){const {data:person}=await db.from("profiles").select("id,username,display_name,avatar_url,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("id",userId).maybeSingle();setMessages(current=>current.some(item=>item.id===created.id)?current:[...current,{...(created as Message),person:person as Person|null}].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-80));setDraft("");}setBusy(false);}
 async function removeMessage(id:string){if(!window.confirm("حذف هذه الرسالة؟"))return;const {error:err}=await getSupabase().from("community_chat_messages").delete().eq("id",id);if(err)setError(err.message);else setMessages(current=>current.filter(item=>item.id!==id));}
 return <main className="chat-shell public-chat-shell"><header className="chat-header"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">COMMUNITY ROOM</span><h1>Zero Day Chat</h1></div><div className="chat-header-links"><Link className="ghost-btn small" to="/chat">الخاص</Link><Link className="ghost-btn small" to="/home">المنتدى</Link></div></header>
 <div className="public-room-banner"><span className="room-pulse"/> <strong>غرفة المجتمع العامة</strong><span>رسائلها مرئية لجميع الأعضاء؛ ليست محادثة خاصة أو مشفرة من طرف إلى طرف.</span></div>
 {error&&<p className="notice chat-notice">{error}</p>}{notice&&<p className="success-note">{notice}</p>}
 <section className="panel public-room"><div className="public-room-head"><div><h2>Zero Day Chat</h2><p className="muted tiny">دردشة جماعية مباشرة لكل أعضاء المنتدى</p></div><span className="room-tag">مفتوحة للأعضاء</span></div>
 <div className="public-room-messages">{loading?<div className="empty">جارٍ الاتصال بالغرفة…</div>:messages.length?messages.map(m=><article className={m.sender_id===userId?"public-message mine":"public-message"} key={m.id}><div className="public-message-meta"><Link to={m.person?"/u/"+encodeURIComponent(m.person.username):"/members"}>{m.person?.display_name||m.person?.username||"عضو"}</Link>{m.person?.username&&<span>@{m.person.username}</span>}<RankBadge rank={m.person?.ranks}/><time>{new Date(m.created_at).toLocaleTimeString()}</time>{(m.sender_id===userId||isAdmin)&&<button className="link-button" onClick={()=>void removeMessage(m.id)}>حذف</button>}</div><p>{m.body}</p></article>):<div className="empty">ابدأ أول رسالة في غرفة ZERO DAY.</div>}</div>
 <form className="public-room-compose" onSubmit={send}><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={2} maxLength={2000} placeholder="اكتب رسالة للمجتمع…"/><button className="primary-btn" disabled={busy||!draft.trim()}>{busy?"إرسال…":"إرسال"}</button></form></section></main>;
}
