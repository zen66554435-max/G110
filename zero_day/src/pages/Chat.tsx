import { useCallback,useEffect,useMemo,useRef,useState,type FormEvent } from "react";
import { Link,useNavigate,useSearchParams } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import RankBadge from "../components/RankBadge";
import { decryptDirectMessage,encryptDirectMessage,getOrCreateIdentity,getProtocolVersion } from "../lib/chat-crypto";

type Person={id:string;username:string;display_name:string;avatar_url:string|null;status:string;ranks:{slug:string;name_ar:string;color:string;frame_style:string;icon:string;animated:boolean}|{name_ar:string;color:string;frame_style:string;icon:string;animated:boolean}[]|null};
type Conversation={id:string;kind:string;title:string|null;updated_at:string;other:Person|null};
type StoredMessage={id:string;conversation_id:string;sender_id:string;ciphertext:string;nonce:string;algorithm:string;protocol_version:string;metadata:Record<string,string>;created_at:string;deleted_at:string|null};
type VisibleMessage=StoredMessage & {plain:string};

async function decryptStoredMessage(item:StoredMessage,currentId:string,privateKey:CryptoKey):Promise<VisibleMessage>{
 const otherPublicKey=item.sender_id===currentId?item.metadata?.recipient_public_key:item.metadata?.sender_public_key;
 try{
  if(item.algorithm!=="ECDH-P256/HKDF-SHA256/AES-256-GCM"||item.protocol_version!==getProtocolVersion()||!otherPublicKey)throw new Error("unsupported envelope");
  const plain=await decryptDirectMessage(item.ciphertext,item.nonce,privateKey,otherPublicKey);
  return {...item,plain};
 }catch{return {...item,plain:"تعذر فك هذه الرسالة على هذا الجهاز."};}
}

export default function Chat(){
 const navigate=useNavigate();
 const [searchParams,setSearchParams]=useSearchParams();
 const [userId,setUserId]=useState("");
 const [identity,setIdentity]=useState<{privateKey:CryptoKey;publicKey:string;deviceId:string}|null>(null);
 const [people,setPeople]=useState<Person[]>([]);
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [active,setActive]=useState<Conversation|null>(null);
 const [messages,setMessages]=useState<VisibleMessage[]>([]);
 const [draft,setDraft]=useState("");
 const [search,setSearch]=useState("");
 const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const messagesEndRef=useRef<HTMLDivElement|null>(null);

 const loadPeople=useCallback(async(currentId:string)=>{
  const {data,error:err}=await getSupabase().from("profiles").select("id,username,display_name,avatar_url,status,ranks(slug,name_ar,color,frame_style,icon,animated)").eq("status","active").neq("id",currentId).order("username").limit(100);
  if(err)setError(err.message);else setPeople((data??[]) as Person[]);
 },[]);

 const loadConversations=useCallback(async(currentId:string)=>{
  const db=getSupabase();
  const {data:mine,error:mineError}=await db.from("conversation_members").select("conversation_id").eq("user_id",currentId).is("left_at",null);
  if(mineError){setError(mineError.message);return;}
  const ids=(mine??[]).map(x=>x.conversation_id);
  if(!ids.length){setConversations([]);return;}
  const [{data:rows,error:convError},{data:members,error:membersError}]=await Promise.all([
   db.from("conversations").select("id,kind,title,updated_at").in("id",ids).eq("kind","direct").order("updated_at",{ascending:false}),
   db.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids).neq("user_id",currentId).is("left_at",null)
  ]);
  if(convError||membersError){setError(convError?.message||membersError?.message||"تعذر تحميل المحادثات.");return;}
  const otherIds=[...new Set((members??[]).map(x=>x.user_id))];
  const {data:profiles}=otherIds.length?await db.from("profiles").select("id,username,display_name,avatar_url,status,ranks(name_ar,color,frame_style,icon,animated)").in("id",otherIds):{data:[] as Person[]};
  const map=new Map((profiles??[]).map(p=>[p.id,p as Person]));
  setConversations((rows??[]).map(row=>({ ...row, other:map.get((members??[]).find(m=>m.conversation_id===row.id)?.user_id)||null })) as Conversation[]);
 },[]);

 const loadMessages=useCallback(async(conversation:Conversation,currentId:string,privateKey:CryptoKey)=>{
  const {data,error:err}=await getSupabase().from("messages").select("id,conversation_id,sender_id,ciphertext,nonce,algorithm,protocol_version,metadata,created_at,deleted_at").eq("conversation_id",conversation.id).is("deleted_at",null).order("created_at",{ascending:false}).limit(150);
  if(err){setError(err.message);return;}
  const rows=((data??[]) as StoredMessage[]).reverse();
  const decrypted=await Promise.all(rows.map(item=>decryptStoredMessage(item,currentId,privateKey)));
  setMessages(current=>{const merged=new Map(current.map(item=>[item.id,item]));decrypted.forEach(item=>merged.set(item.id,item));return [...merged.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-150);});
 },[]);

 useEffect(()=>{
  let alive=true;
  (async()=>{
   const db=getSupabase();
   const {data:{user},error:authError}=await db.auth.getUser();
   if(authError||!user){navigate("/login",{replace:true});return;}
   if(!alive)return;
   setUserId(user.id);
   try{
    const device=await getOrCreateIdentity(user.id,db);
    if(!alive)return;
    setIdentity(device);
    await Promise.all([loadPeople(user.id),loadConversations(user.id)]);
   }catch(e){setError(e instanceof Error?e.message:"تعذر تهيئة تشفير هذا الجهاز.");}
   if(alive)setLoading(false);
  })();
  return ()=>{alive=false;};
 },[navigate,loadPeople,loadConversations]);

 useEffect(()=>{
  const target=searchParams.get("to");
  if(!target||!userId||!people.length)return;
  const person=people.find(p=>p.username===target);
  if(person){void openConversation(person);setSearchParams({}, {replace:true});}
 },[searchParams,userId,people,setSearchParams]);

 useEffect(()=>{
  const conversationId=searchParams.get("conversation");
  if(!conversationId||!conversations.length)return;
  const conversation=conversations.find(item=>item.id===conversationId);
  if(conversation){
   setActive(conversation);
   setSearchParams(current=>{const next=new URLSearchParams(current);next.delete("conversation");return next;},{replace:true});
  }
 },[searchParams,conversations,setSearchParams]);

 useEffect(()=>{
  if(!active||!identity||!userId)return;
  setMessages([]);
  void loadMessages(active,userId,identity.privateKey);
  const channel=getSupabase().channel("zd-chat-"+active.id)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"conversation_id=eq."+active.id},payload=>{
    const row=payload.new as unknown as StoredMessage;
    if(!row?.id||row.deleted_at)return;
    void decryptStoredMessage(row,userId,identity.privateKey).then(message=>{
     setMessages(current=>current.some(item=>item.id===message.id)?current:[...current,message].slice(-150));
    });
   })
   .subscribe();
  return ()=>{void getSupabase().removeChannel(channel);};
 },[active,identity,userId,loadMessages]);

 useEffect(()=>{messagesEndRef.current?.scrollIntoView({behavior:"auto",block:"end"});},[messages]);

 const filteredPeople=useMemo(()=>people.filter(p=>(p.display_name+" "+p.username).toLocaleLowerCase().includes(search.toLocaleLowerCase())),[people,search]);

 async function openConversation(person:Person){
  if(!userId)return;setError("");setNotice("");
  const db=getSupabase();
  const {data:mine,error:mineError}=await db.from("conversation_members").select("conversation_id").eq("user_id",userId).is("left_at",null);
  if(mineError){setError(mineError.message);return;}
  const ids=(mine??[]).map(x=>x.conversation_id);
  if(ids.length){
   const {data:shared}=await db.from("conversation_members").select("conversation_id").eq("user_id",person.id).in("conversation_id",ids).is("left_at",null);
   if(shared?.length){
    const {data:row}=await db.from("conversations").select("id,kind,title,updated_at").eq("id",shared[0].conversation_id).eq("kind","direct").maybeSingle();
    if(row){const item={...row,other:person} as Conversation;setActive(item);setSearch("");return;}
   }
  }
  const {data:deviceKeys,error:keyError}=await db.rpc("get_active_device_keys",{_user_id:person.id});
  if(keyError){setError(keyError.message);return;}
  if(!deviceKeys?.length){setError("هذا العضو لم يفعّل جهاز الدردشة بعد. اطلب منه فتح صفحة الدردشة مرة واحدة.");return;}
  const {data:created,error:createError}=await db.from("conversations").insert({kind:"direct",created_by:userId,title:null}).select("id,kind,title,updated_at").single();
  if(createError||!created){setError(createError?.message||"تعذر إنشاء المحادثة.");return;}
  const {error:ownerError}=await db.from("conversation_members").insert({conversation_id:created.id,user_id:userId,member_role:"owner"});
  if(ownerError){setError(ownerError.message);return;}
  const {error:memberError}=await db.from("conversation_members").insert({conversation_id:created.id,user_id:person.id,member_role:"member"});
  if(memberError){setError(memberError.message);return;}
  const item={...created,other:person} as Conversation;
  setActive(item);setConversations(rows=>[item,...rows]);setSearch("");
 }

 async function sendMessage(e:FormEvent){
  e.preventDefault();if(!active||!identity||!userId||!draft.trim()||!active.other)return;
  setSending(true);setError("");
  const db=getSupabase();
  const {data:keys,error:keyError}=await db.rpc("get_active_device_keys",{_user_id:active.other.id});
  const compatibleKey=(keys??[]).find((key:{protocol_version:string})=>key.protocol_version===getProtocolVersion());
  if(keyError||!compatibleKey){setError(keyError?.message||"لا يتوفر مفتاح تشفير لهذا الحساب بعد. يكفي أن يسجل العضو دخوله إلى المنتدى مرة واحدة؛ تهيئة جهازه تتم تلقائياً دون فتح الدردشة.");setSending(false);return;}
  const recipientPublicKey=compatibleKey.identity_public_key as string;
  try{
   const plainText=draft.trim();
   const encrypted=await encryptDirectMessage(plainText,identity.privateKey,recipientPublicKey);
   const {data:inserted,error:insertError}=await db.from("messages").insert({
    conversation_id:active.id,sender_id:userId,sender_device_id:identity.deviceId,
    ciphertext:encrypted.ciphertext,nonce:encrypted.nonce,
    algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM",protocol_version:getProtocolVersion(),
    message_kind:"text",metadata:{sender_public_key:identity.publicKey,recipient_public_key:recipientPublicKey,recipient_device_id:compatibleKey.id}
   }).select("id,conversation_id,sender_id,ciphertext,nonce,algorithm,protocol_version,metadata,created_at,deleted_at").single();
   if(insertError||!inserted)throw insertError||new Error("تعذر حفظ الرسالة.");
   const saved={...(inserted as StoredMessage),plain:plainText};
   setMessages(current=>current.some(item=>item.id===saved.id)?current:[...current,saved].slice(-150));
   setDraft("");
   const updatedAt=new Date().toISOString();
   setConversations(current=>current.map(item=>item.id===active.id?{...item,updated_at:updatedAt}:item).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
  }catch(e){setError(e instanceof Error?e.message:"تعذر إرسال الرسالة.");}
  setSending(false);
 }

 return <main className="chat-shell">
  <header className="chat-header"><div className="chat-brand-title"><Link className="brand" to="/home">ZERO DAY</Link><div><span className="eyebrow">PRIVATE MESSAGES</span><h1>الدردشة الخاصة</h1></div></div><div className="chat-header-links"><Link className="ghost-btn small" to="/chat/public">الدردشة العامة</Link><Link className="primary-btn small chat-back-forum" to="/home">← الرجوع للمنتدى</Link></div></header>
  {error&&<p className="notice chat-notice">{error}</p>}{notice&&<p className="success-note">{notice}</p>}
  {loading?<div className="panel empty">جارٍ تهيئة جهاز الدردشة…</div>:<section className="chat-layout">
   <aside className="panel chat-sidebar">
    <div className="chat-encryption-note"><strong>🔒 تشفير على الجهاز</strong><small>تُشفّر الرسائل قبل إرسالها باستخدام ECDH وAES‑GCM. لا يدعم هذا الإصدار Signal أو تعدد الأجهزة أو استعادة المفاتيح.</small></div>
    <h3>الأعضاء · ابدأ محادثة</h3>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="تصفية الأعضاء…"/>
    <div className="chat-people">{filteredPeople.map(person=><button key={person.id} className="chat-person" onClick={()=>void openConversation(person)}><span className="avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:(person.display_name||person.username).slice(0,1)}</span><span><strong>{person.display_name||person.username}</strong><RankBadge rank={person.ranks}/><small>@{person.username}</small></span></button>)}</div>
    <h3>محادثاتك</h3>
    {conversations.map(conversation=><button key={conversation.id} className={active?.id===conversation.id?"chat-person selected":"chat-person"} onClick={()=>setActive(conversation)}><span className="avatar">{conversation.other?.avatar_url?<img src={conversation.other.avatar_url} alt=""/>:(conversation.other?.display_name||conversation.other?.username||"Z").slice(0,1)}</span><span><strong>{conversation.other?.display_name||conversation.other?.username||"عضو"}</strong><RankBadge rank={conversation.other?.ranks}/><small>@{conversation.other?.username||"member"}</small></span></button>)}
    {!conversations.length&&<p className="muted tiny">لا توجد محادثات بعد. ابحث عن عضو لبدء محادثة.</p>}
   </aside>
   <section className="panel chat-window">
    {active?<><div className="chat-window-head"><div className="avatar">{active.other?.avatar_url?<img src={active.other.avatar_url} alt=""/>:(active.other?.display_name||"Z").slice(0,1)}</div><div><strong>{active.other?.display_name||active.other?.username}</strong><RankBadge rank={active.other?.ranks}/><p className="muted tiny">محادثة خاصة مشفّرة على هذا الجهاز</p></div></div>
     <div className="chat-messages">{messages.map(message=><article key={message.id} className={message.sender_id===userId?"chat-bubble mine":"chat-bubble"}><p>{message.plain}</p><time>{new Date(message.created_at).toLocaleTimeString()}</time></article>)}<div ref={messagesEndRef}/></div>
     <form className="chat-compose" onSubmit={sendMessage}><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={2} maxLength={8000} placeholder="اكتب رسالة خاصة…"/><button className="primary-btn" disabled={sending||!draft.trim()}>{sending?"إرسال…":"إرسال"}</button></form>
    </>:<div className="empty"><h3>اختر محادثة</h3><p className="muted">ابدأ محادثة خاصة مع أحد أعضاء ZERO DAY.</p></div>}
   </section>
  </section>}
 </main>;
}
