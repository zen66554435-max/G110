import { useCallback,useEffect,useMemo,useRef,useState,type FormEvent } from "react";
import { Link,useNavigate,useSearchParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import { decryptDirectMessage,encryptDirectMessage,getOrCreateIdentity,getProtocolVersion } from "../lib/chat-crypto";

type Person={id:string;username:string;display_name:string;avatar_url:string|null;status:string};
type Conversation={id:string;kind:string;title:string|null;updated_at:string;other:Person|null};
type StoredMessage={id:string;conversation_id:string;sender_id:string;ciphertext:string;nonce:string;algorithm:string;protocol_version:string;metadata:Record<string,string>;created_at:string;deleted_at:string|null};
type VisibleMessage=StoredMessage & {plain:string;mediaUrl?:string;mediaType?:string;fileName?:string};
const MEDIA_PREFIX="ZD_MEDIA:";
const MAX_MEDIA_BYTES=1_200_000;

async function decryptStoredMessage(item:StoredMessage,currentId:string,privateKey:CryptoKey):Promise<VisibleMessage>{
 const otherPublicKey=item.sender_id===currentId?item.metadata?.recipient_public_key:item.metadata?.sender_public_key;
 try{
  if(item.algorithm!=="ECDH-P256/HKDF-SHA256/AES-256-GCM"||item.protocol_version!==getProtocolVersion()||!otherPublicKey)throw new Error("unsupported envelope");
  const plain=await decryptDirectMessage(item.ciphertext,item.nonce,privateKey,otherPublicKey);
  if(plain.startsWith(MEDIA_PREFIX)){
   const media=JSON.parse(plain.slice(MEDIA_PREFIX.length)) as {dataUrl:string;type:string;name:string};
   return {...item,plain:"",mediaUrl:media.dataUrl,mediaType:media.type,fileName:media.name};
  }
  return {...item,plain};
 }catch{return {...item,plain:"تعذر فك هذه الرسالة على هذا الجهاز."};}
}
function readAsDataUrl(file:File):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("تعذر قراءة الملف."));reader.readAsDataURL(file);});}

export default function Chat(){
 const navigate=useNavigate();const [searchParams]=useSearchParams();
 const openedTarget=useRef("");const openedConversation=useRef("");const bottom=useRef<HTMLDivElement|null>(null);
 const fileInput=useRef<HTMLInputElement|null>(null);const recorder=useRef<MediaRecorder|null>(null);const chunks=useRef<BlobPart[]>([]);
 const [userId,setUserId]=useState("");const [identity,setIdentity]=useState<{privateKey:CryptoKey;publicKey:string;deviceId:string}|null>(null);
 const [people,setPeople]=useState<Person[]>([]);const [conversations,setConversations]=useState<Conversation[]>([]);
 const [active,setActive]=useState<Conversation|null>(null);const [messages,setMessages]=useState<VisibleMessage[]>([]);
 const [draft,setDraft]=useState("");const [search,setSearch]=useState("");const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [fullScreen,setFullScreen]=useState(false);const [recording,setRecording]=useState(false);

 const loadPeople=useCallback(async(currentId:string)=>{const {data,error:err}=await getSupabase().from("profiles").select("id,username,display_name,avatar_url,status").eq("status","active").neq("id",currentId).order("username").limit(500);if(err)setError(err.message);else setPeople((data??[]) as Person[]);},[]);
 const loadConversations=useCallback(async(currentId:string)=>{const db=getSupabase();const {data:mine,error:mineError}=await db.from("conversation_members").select("conversation_id").eq("user_id",currentId).is("left_at",null);if(mineError){setError(mineError.message);return;}const ids=(mine??[]).map(x=>x.conversation_id);if(!ids.length){setConversations([]);return;}const [{data:rows,error:convError},{data:members,error:membersError},{data:recentMessages,error:messagesError}]=await Promise.all([db.from("conversations").select("id,kind,title,updated_at").in("id",ids).eq("kind","direct"),db.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids).neq("user_id",currentId).is("left_at",null),db.from("messages").select("conversation_id,created_at").in("conversation_id",ids).is("deleted_at",null).order("created_at",{ascending:false}).limit(500)]);if(convError||membersError||messagesError){setError(convError?.message||membersError?.message||messagesError?.message||"تعذر تحميل المحادثات.");return;}const otherIds=[...new Set((members??[]).map(x=>x.user_id))];const {data:profiles}=otherIds.length?await db.from("profiles").select("id,username,display_name,avatar_url,status").in("id",otherIds):{data:[] as Person[]};const map=new Map((profiles??[]).map(p=>[p.id,p as Person]));const latest=new Map<string,string>();for(const message of recentMessages??[]){if(!latest.has(message.conversation_id))latest.set(message.conversation_id,message.created_at);}setConversations((rows??[]).map(row=>({...row,updated_at:latest.get(row.id)||row.updated_at,other:map.get((members??[]).find(m=>m.conversation_id===row.id)?.user_id)||null})) as Conversation[]);},[]);
 const loadMessages=useCallback(async(conversation:Conversation,currentId:string,privateKey:CryptoKey)=>{const {data,error:err}=await getSupabase().from("messages").select("id,conversation_id,sender_id,ciphertext,nonce,algorithm,protocol_version,metadata,created_at,deleted_at").eq("conversation_id",conversation.id).is("deleted_at",null).order("created_at",{ascending:false}).limit(150);if(err){setError(err.message);return;}const rows=((data??[]) as StoredMessage[]).reverse();const decrypted=await Promise.all(rows.map(item=>decryptStoredMessage(item,currentId,privateKey)));setMessages(current=>{const merged=new Map(current.map(item=>[item.id,item]));decrypted.forEach(item=>merged.set(item.id,item));return [...merged.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-150);});},[]);

 useEffect(()=>{let alive=true;(async()=>{const db=getSupabase();const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user){navigate("/login",{replace:true});return;}if(!alive)return;setUserId(user.id);try{const device=await getOrCreateIdentity(user.id,db);if(!alive)return;setIdentity(device);await Promise.all([loadPeople(user.id),loadConversations(user.id)]);}catch(e){setError(e instanceof Error?e.message:"تعذر تهيئة تشفير هذا الجهاز.");}if(alive)setLoading(false);})();return()=>{alive=false;};},[navigate,loadPeople,loadConversations]);
 useEffect(()=>{if(!userId)return;const db=getSupabase();const channel=db.channel("zd-chat-list-"+userId).on("postgres_changes",{event:"INSERT",schema:"public",table:"conversation_members",filter:"user_id=eq."+userId},()=>{void loadConversations(userId);}).on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},()=>{void loadConversations(userId);}).subscribe();const refresh=()=>{if(document.visibilityState==="visible")void loadConversations(userId);};window.addEventListener("focus",refresh);const timer=window.setInterval(refresh,15000);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);void db.removeChannel(channel);};},[userId,loadConversations]);
 useEffect(()=>{if(!active||!identity||!userId)return;setMessages([]);void loadMessages(active,userId,identity.privateKey);const channel=getSupabase().channel("zd-chat-"+active.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"conversation_id=eq."+active.id},payload=>{const row=payload.new as unknown as StoredMessage;if(!row?.id||row.deleted_at)return;void decryptStoredMessage(row,userId,identity.privateKey).then(message=>setMessages(current=>current.some(item=>item.id===message.id)?current:[...current,message].slice(-150)));}).subscribe();return()=>{void getSupabase().removeChannel(channel);};},[active,identity,userId,loadMessages]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:"auto",block:"end"});},[messages]);
 useEffect(()=>{function esc(e:KeyboardEvent){if(e.key==="Escape")setFullScreen(false);}window.addEventListener("keydown",esc);return()=>window.removeEventListener("keydown",esc);},[]);
 const filteredPeople=useMemo(()=>people.filter(p=>(p.display_name+" "+p.username).toLocaleLowerCase().includes(search.toLocaleLowerCase())).sort((a,b)=>{const aTime=conversations.find(c=>c.other?.id===a.id)?.updated_at||"";const bTime=conversations.find(c=>c.other?.id===b.id)?.updated_at||"";return bTime.localeCompare(aTime)||(a.display_name||a.username).localeCompare(b.display_name||b.username);}),[people,search,conversations]);
 async function openConversation(person:Person){
  if(!userId||person.id===userId)return;
  setError("");setNotice("");
  const db=getSupabase();
  const {data:sessionData,error:sessionError}=await db.auth.getSession();
  if(sessionError){setError(sessionError.message);return;}
  let session=sessionData.session;
  if(!session||(session.expires_at&&session.expires_at*1000<=Date.now()+60_000)){
   const {data:refreshed,error:refreshError}=await db.auth.refreshSession();
   if(refreshError||!refreshed.session){setError(refreshError?.message||"انتهت جلسة الدخول. سجّل الدخول مجدداً ثم حاول.");return;}
  }
  const {data:{user:verifiedUser},error:verifyError}=await db.auth.getUser();
  if(verifyError||!verifiedUser){setError(verifyError?.message||"تعذر التحقق من جلسة الدخول.");return;}
  if(verifiedUser.id!==userId){setUserId(verifiedUser.id);setError("تم تحديث جلسة الحساب. أعد اختيار العضو.");return;}
  const {data:deviceKeys,error:keyError}=await db.rpc("get_active_device_keys",{_user_id:person.id});
  if(keyError){setError(keyError.message);return;}
  if(!deviceKeys?.length){setError("هذا الحساب لم يُهيّئ مفتاح التشفير بعد. يكفي أن يسجّل دخوله للمنتدى مرة واحدة.");return;}
  const {data:conversationId,error:createError}=await db.rpc("create_direct_conversation",{_other_user_id:person.id});
  if(createError||!conversationId){setError(createError?.message||"تعذر إنشاء المحادثة.");return;}
  const {data:row,error:rowError}=await db.from("conversations").select("id,kind,title,updated_at").eq("id",conversationId).single();
  if(rowError||!row){setError(rowError?.message||"تم إنشاء المحادثة لكن تعذر فتحها.");return;}
  const item={...row,other:person} as Conversation;
  setActive(item);setSearch("");
  await loadConversations(userId);
 }
 useEffect(()=>{const target=searchParams.get("user");if(!target||!userId||openedTarget.current===target)return;const person=people.find(item=>item.username.toLocaleLowerCase()===target.toLocaleLowerCase());if(person){openedTarget.current=target;void openConversation(person);}},[searchParams,userId,people]);
 useEffect(()=>{const target=searchParams.get("conversation");if(!target||!userId||openedConversation.current===target)return;const conversation=conversations.find(item=>item.id===target);if(conversation){openedConversation.current=target;setActive(conversation);}},[searchParams,userId,conversations]);

 async function transmit(plain:string,media?:{type:string;name:string}):Promise<boolean>{if(!active||!identity||!userId||!active.other)return false;setSending(true);setError("");const db=getSupabase();const {data:keys,error:keyError}=await db.rpc("get_active_device_keys",{_user_id:active.other.id});const compatibleKey=(keys??[]).find((key:{protocol_version:string})=>key.protocol_version===getProtocolVersion());if(keyError||!compatibleKey){setError(keyError?.message||"لم يُسجّل هذا الحساب مفتاح التشفير بعد.");setSending(false);return false;}const recipientPublicKey=compatibleKey.identity_public_key as string;try{const encrypted=await encryptDirectMessage(plain,identity.privateKey,recipientPublicKey);const {data:inserted,error:insertError}=await db.from("messages").insert({conversation_id:active.id,sender_id:userId,sender_device_id:identity.deviceId,ciphertext:encrypted.ciphertext,nonce:encrypted.nonce,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM",protocol_version:getProtocolVersion(),message_kind:"text",metadata:{sender_public_key:identity.publicKey,recipient_public_key:recipientPublicKey,recipient_device_id:compatibleKey.id,...(media?{media_type:media.type,file_name:media.name}:{})}}).select("id,conversation_id,sender_id,ciphertext,nonce,algorithm,protocol_version,metadata,created_at,deleted_at").single();if(insertError||!inserted)throw insertError||new Error("تعذر حفظ الرسالة.");const saved=await decryptStoredMessage(inserted as StoredMessage,userId,identity.privateKey);setMessages(current=>current.some(item=>item.id===saved.id)?current:[...current,saved].slice(-150));const updatedAt=new Date().toISOString();setConversations(current=>current.map(item=>item.id===active.id?{...item,updated_at:updatedAt}:item).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));return true;}catch(e){setError(e instanceof Error?e.message:"تعذر إرسال الرسالة.");return false;}finally{setSending(false);}}
 async function sendMessage(e:FormEvent){e.preventDefault();if(!draft.trim())return;const text=draft.trim();if(await transmit(text))setDraft("");}
 async function sendFile(file:File){if(!file.type.startsWith("image/")&&!file.type.startsWith("audio/")){setError("يمكن إرسال الصور والملفات الصوتية فقط.");return;}if(file.size>MAX_MEDIA_BYTES){setError("حجم المرفق يتجاوز 1.2 ميغابايت حالياً. اختر ملفاً أصغر.");return;}try{setError("");const dataUrl=await readAsDataUrl(file);await transmit(MEDIA_PREFIX+JSON.stringify({dataUrl,type:file.type,name:file.name}),{type:file.type,name:file.name});}catch(e){setError(e instanceof Error?e.message:"تعذر تجهيز المرفق.");}}
 async function startRecording(){try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error("تسجيل الصوت غير مدعوم في هذا المتصفح.");const stream=await navigator.mediaDevices.getUserMedia({audio:true});const mime=MediaRecorder.isTypeSupported("audio/webm")?"audio/webm":"";const rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);recorder.current=rec;chunks.current=[];rec.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};rec.onstop=()=>{stream.getTracks().forEach(track=>track.stop());const blob=new Blob(chunks.current,{type:rec.mimeType||"audio/webm"});const file=new File([blob],"voice-message.webm",{type:blob.type});void sendFile(file);setRecording(false);};rec.start();setRecording(true);}catch(e){setError(e instanceof Error?e.message:"تعذر تشغيل الميكروفون.");}}
 function stopRecording(){if(recorder.current?.state==="recording")recorder.current.stop();}
 return <main className={fullScreen?"chat-shell chat-fullscreen":"chat-shell"}>
  <header className="chat-header"><div className="chat-brand-title"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">PRIVATE MESSAGES</span><h1>الدردشة الخاصة</h1></div></div><div className="community-chat-header-actions"><button type="button" className="ghost-btn small chat-expand-btn" onClick={()=>setFullScreen(v=>!v)} aria-label={fullScreen?"تصغير المحادثة":"تكبير المحادثة"} title={fullScreen?"تصغير":"ملء الشاشة"}>{fullScreen?"⤡ تصغير":"⛶ تكبير"}</button><Link className="ghost-btn small" to="/chat/group">الدردشة العامة</Link><Link className="primary-btn small chat-back-forum" to="/home">← الرجوع للمنتدى</Link></div></header>
  {error&&<p className="notice chat-notice" role="alert">{error}</p>}{notice&&<p className="success-note">{notice}</p>}
  {loading?<div className="panel empty">جارٍ تهيئة جهاز الدردشة…</div>:<section className="chat-layout">
   <aside className="panel chat-sidebar"><Link className="chat-person chat-pinned-group" to="/chat/group"><span className="avatar">🌐</span><span><strong>الدردشة العامة</strong><small>مثبّتة · جميع أعضاء المنتدى</small></span><b>📌</b></Link><div className="chat-encryption-note"><strong>🔒 تشفير على الجهاز</strong><small>تُشفّر الرسائل والمرفقات قبل الإرسال. الصور والصوت محفوظة داخل الرسالة المشفّرة.</small></div>
    <h3>أعضاء المنتدى</h3><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث عن عضو…"/>
    <div className="chat-people">{filteredPeople.map(person=><button key={person.id} className={active?.other?.id===person.id?"chat-person selected":"chat-person"} onClick={()=>void openConversation(person)}><span className="avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:(person.display_name||person.username).slice(0,1)}</span><span><strong>{person.display_name||person.username}</strong><small>@{person.username}{conversations.some(c=>c.other?.id===person.id)?" · محادثة":" · ابدأ محادثة"}</small></span></button>)}</div>
    {!filteredPeople.length&&<p className="muted tiny">لا يوجد أعضاء مطابقون للبحث.</p>}
   </aside>
   <section className="panel chat-window">{active?<><div className="chat-window-head"><div className="avatar">{active.other?.avatar_url?<img src={active.other.avatar_url} alt=""/>:(active.other?.display_name||"Z").slice(0,1)}</div><div><strong>{active.other?.display_name||active.other?.username}</strong><p className="muted tiny">محادثة خاصة مشفّرة على هذا الجهاز</p></div></div>
    <div className="chat-messages">{messages.map(message=><article key={message.id} className={message.sender_id===userId?"chat-bubble mine":"chat-bubble"}>{message.mediaUrl?(message.mediaType?.startsWith("image/")?<a href={message.mediaUrl} target="_blank" rel="noreferrer"><img className="chat-media-image" src={message.mediaUrl} alt={message.fileName||"صورة مرفقة"}/></a>:<div className="chat-audio"><span>🎙️ {message.fileName||"رسالة صوتية"}</span><audio controls preload="metadata" src={message.mediaUrl}/></div>):<p>{message.plain}</p>}<time>{new Date(message.created_at).toLocaleTimeString()}</time></article>)}<div ref={bottom}/></div>
    <form className="chat-compose" onSubmit={sendMessage}><div className="chat-compose-tools"><input ref={fileInput} type="file" accept="image/*,audio/*" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendFile(file);e.currentTarget.value="";}}/><button type="button" className="ghost-btn small" onClick={()=>fileInput.current?.click()} disabled={sending}>＋ صورة / صوت</button>{recording?<button type="button" className="ghost-btn small recording-btn" onClick={stopRecording}>■ إيقاف التسجيل</button>:<button type="button" className="ghost-btn small" onClick={()=>void startRecording()} disabled={sending}>🎙 تسجيل صوت</button>}</div><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={2} maxLength={8000} placeholder="اكتب رسالة خاصة…"/><button className="primary-btn" disabled={sending||!draft.trim()}>{sending?"إرسال…":"إرسال"}</button></form>
   </>:<div className="empty"><h3>اختر محادثة</h3><p className="muted">ابدأ محادثة خاصة مع أحد أعضاء ZERO DAY.</p></div>}</section>
  </section>}
 </main>;
}
