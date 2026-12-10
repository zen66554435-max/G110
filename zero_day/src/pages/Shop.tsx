import { useCallback,useEffect,useMemo,useState,type FormEvent } from "react";
import { Link,useNavigate } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
import CosmeticAvatar from "../components/CosmeticAvatar";
import { Gem, CheckCheck } from "lucide-react";

type Item={id:string;slug:string;name_ar:string;description:string;kind:"color"|"frame"|"effect"|"post_background"|"chat_frame"|"animated_cover"|"private_chat_bubble"|"name_badge";rarity:"common"|"rare"|"epic"|"legendary"|"exclusive";price_points:number;config:Record<string,string>;active:boolean;sort_order:number};
type Member={id:string;username:string;display_name:string;status:string;rank_id:string|null;rank_name_ar:string|null;created_at:string;role:"admin"|"moderator"|"member"};
type Purchase={id:string;item_id:string;price_paid:number;purchased_at:string};
type Cosmetics={equipped_name_color:string;equipped_avatar_frame:string;equipped_profile_effect:string;equipped_profile_background:string;equipped_post_background:string;equipped_chat_frame:string;equipped_animated_cover:string;equipped_private_chat_bubble:string;equipped_name_badge:string;equipped_name_badge_color?:string;equipped_name_badge_glow?:string;equipped_name_badge_size?:number};

const kindNames={all:"الكل",color:"ألوان الاسم",frame:"إطارات الصور",effect:"إطارات الأسماء",post_background:"خلفيات بطاقة المنشور",chat_frame:"تصاميم فقاعات الدردشة العامة",animated_cover:"أغلفة الفيديو الشخصية",private_chat_bubble:"فقاعات المحادثات الخاصة",name_badge:"الشارات المتحركة بجانب الاسم"} as const;
const rarityNames={common:"عادي",rare:"نادر",epic:"ملحمي",legendary:"أسطوري",exclusive:"حصري"};
const frameClass=(slug:string)=>"cosmetic-frame-"+slug.replace(/^frame-/,"");

export default function Shop(){
 const navigate=useNavigate();
 const [userId,setUserId]=useState("");
 const [isAdmin,setIsAdmin]=useState(false);
 const [balance,setBalance]=useState(0);
 const [items,setItems]=useState<Item[]>([]);
 const [purchases,setPurchases]=useState<Purchase[]>([]);
 const [cosmetics,setCosmetics]=useState<Cosmetics|null>(null);
 const [avatar,setAvatar]=useState<string|null>(null);
 const [displayName,setDisplayName]=useState("ZERO DAY");
 const [members,setMembers]=useState<Member[]>([]);
 const [tab,setTab]=useState<keyof typeof kindNames>("all");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [draft,setDraft]=useState({slug:"",name_ar:"",description:"",kind:"color" as Item["kind"],rarity:"common" as Item["rarity"],price_points:300,color:"#20BFFF",logo_url:""});
 const [editingId,setEditingId]=useState<string|null>(null);
 const [logoFile,setLogoFile]=useState<File|null>(null);
 const [grant,setGrant]=useState({userId:"",amount:500,reason:"مكافأة من الإدارة"});
 const [gift,setGift]=useState({userId:"",itemId:"",reason:"هدية تقديراً لمشاركتك في المجتمع"});

 const load=useCallback(async(showLoading=true)=>{
  if(showLoading)setLoading(true);setError("");
  const db=getSupabase();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){navigate("/login",{replace:true});return;}
  setUserId(user.id);
  const [admin,wallet,products,owned,style,profile]=await Promise.all([
   db.rpc("has_role",{_user_id:user.id,_role:"admin"}),
   db.rpc("get_store_wallet"),
   db.from("store_items").select("id,slug,name_ar,description,kind,rarity,price_points,config,active,sort_order").order("sort_order"),
   db.from("store_purchases").select("id,item_id,price_paid,purchased_at").eq("user_id",user.id).order("purchased_at",{ascending:false}),
   db.from("member_cosmetics").select("equipped_name_color,equipped_avatar_frame,equipped_profile_effect,equipped_profile_background,equipped_post_background,equipped_chat_frame,equipped_animated_cover,equipped_private_chat_bubble,equipped_name_badge,equipped_name_badge_color,equipped_name_badge_glow,equipped_name_badge_size").eq("user_id",user.id).maybeSingle(),
   db.from("profiles").select("avatar_url,display_name,username").eq("id",user.id).maybeSingle()
  ]);
  if(admin.error)setError(admin.error.message);
  const adminUser=admin.data===true;setIsAdmin(adminUser);
  if(wallet.error)setError(wallet.error.message);else setBalance(Number(wallet.data)||0);
  if(products.error)setError(products.error.message);else setItems(((products.data??[]) as Item[]).filter(item=>!(item.kind==="animated_cover"&&item.slug.startsWith("animated-cover-"))));
  if(owned.error)setError(owned.error.message);else setPurchases((owned.data??[]) as Purchase[]);
  if(!style.error)setCosmetics(style.data as Cosmetics|null);
  if(!profile.error&&profile.data){setAvatar(profile.data.avatar_url);setDisplayName(profile.data.display_name||profile.data.username);}
  if(adminUser){
   const {data,error:memberError}=await db.rpc("admin_list_members");
   if(memberError)setError(memberError.message);else setMembers((data??[]) as Member[]);
  }
  setLoading(false);
 },[navigate]);

 useEffect(()=>{void load();},[load]);
 const ownedIds=useMemo(()=>new Set(purchases.map(p=>p.item_id)),[purchases]);
 const categoryOrder:Item["kind"][]=["animated_cover","private_chat_bubble","chat_frame","frame","color","effect","post_background"];
 const visibleItems=items.filter(item=>item.kind!=="name_badge"&&(tab==="all"||item.kind===tab)&&(isAdmin||item.active)).sort((a,b)=>tab==="all"?(categoryOrder.indexOf(a.kind)-categoryOrder.indexOf(b.kind)||a.sort_order-b.sort_order):a.sort_order-b.sort_order);
 const visibleGroups=tab==="all"?categoryOrder.map(kind=>({kind,items:visibleItems.filter(item=>item.kind===kind)})).filter(group=>group.items.length):[{kind:tab,items:visibleItems}];
 const currentFrame=cosmetics?.equipped_avatar_frame||"none";
 const currentEffect=cosmetics?.equipped_profile_effect||"none";
 const currentColor=cosmetics?.equipped_name_color||"#EAF4FF";
 const currentPostBackground=cosmetics?.equipped_post_background||"none";
 const currentChatFrame=cosmetics?.equipped_chat_frame||"none";
 const currentAnimatedCover=cosmetics?.equipped_animated_cover||"none";
 const currentPrivateBubble=cosmetics?.equipped_private_chat_bubble||"none";
 const ownedPostBgIds=useMemo(()=>new Set(purchases.filter(p=>items.find(i=>i.id===p.item_id)?.kind==="post_background").map(p=>p.item_id)),[purchases,items]);

 async function buy(item:Item){
  if(ownedIds.has(item.id)){setNotice("أنت تملك هذا المظهر بالفعل.");return;}
  if(balance<item.price_points){setError("رصيدك غير كافٍ. تحتاج إلى "+item.price_points.toLocaleString("ar")+" نقطة لشراء هذه الخلفية.");return;}
  setBusy(true);setError("");setNotice("");
  const db=getSupabase();
  const {error:err}=await db.rpc("purchase_store_item",{_item_id:item.id});
  if(err)setError(err.message);else{
   setNotice("تم شراء "+item.name_ar+" وإضافته إلى مقتنياتك.");
   await load(false);
  }
  setBusy(false);
 }
 async function equip(item:Item){
  setBusy(true);setError("");setNotice("");
  const {error:err}=await getSupabase().rpc("equip_store_item",{_item_id:item.id});
  if(err)setError(err.message);else{setNotice(item.kind==="post_background"?"تم تركيب خلفية بطاقة المنشور على منشوراتك.":item.kind==="chat_frame"?"تم تفعيل الإطار في الدردشة العامة.":item.kind==="animated_cover"?"تم تفعيل الغلاف المتحرك على ملفك وسيظهر للزوار.":item.kind==="private_chat_bubble"?"تم تفعيل تصميم فقاعاتك الخاصة وسيظهر للطرف الآخر أيضاً.":item.kind==="name_badge"?"تم تفعيل الشارة المتحركة بجانب اسمك.":"تم تفعيل "+item.name_ar+" على ملفك الشخصي.");await load(false);}
  setBusy(false);
 }
 async function createItem(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const slug=draft.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"");
  let logoUrl=draft.logo_url.trim();
  if(logoFile){const allowed=["image/jpeg","image/png","image/webp","image/gif","image/svg+xml"];if(!allowed.includes(logoFile.type)||logoFile.size>8*1024*1024){setError("الشعار يجب أن يكون JPG/PNG/WebP/GIF/SVG وبحد أقصى 8MB.");setBusy(false);return;}const ext=logoFile.name.split(".").pop()?.toLowerCase()||"png";const storagePath="store-items/"+crypto.randomUUID()+"."+ext;const db=getSupabase();const {error:uploadError}=await db.storage.from("profile-backgrounds").upload(storagePath,logoFile,{contentType:logoFile.type,cacheControl:"3600",upsert:false});if(uploadError){setError("تعذر رفع شعار المنتج: "+uploadError.message);setBusy(false);return;}logoUrl=db.storage.from("profile-backgrounds").getPublicUrl(storagePath).data.publicUrl;}
  const config={...(draft.kind==="color"?{value:draft.color}:{style:slug}),...(logoUrl?{logo_url:logoUrl}:{})};
  const price=(draft.kind==="animated_cover"||draft.kind==="private_chat_bubble")?5000:draft.kind==="name_badge"?8000:draft.kind==="chat_frame"?10000:draft.price_points;
  const db=getSupabase();const existing=editingId?items.find(item=>item.id===editingId):null;const payload={slug,name_ar:draft.name_ar.trim(),description:draft.description.trim(),kind:draft.kind,rarity:draft.rarity,price_points:price,config,active:existing?.active??true,sort_order:existing?.sort_order??items.length*10+10};
  const {error:err}=editingId?await db.from("store_items").update(payload).eq("id",editingId):await db.from("store_items").insert(payload);
  if(err)setError(err.message);else{setNotice(editingId?"تم حفظ تعديلات المنتج.":"تمت إضافة المنتج للمتجر.");setEditingId(null);setDraft({slug:"",name_ar:"",description:"",kind:"color",rarity:"common",price_points:300,color:"#20BFFF",logo_url:""});setLogoFile(null);await load();}
  setBusy(false);
 }
 function editItem(item:Item){setEditingId(item.id);setDraft({slug:item.slug,name_ar:item.name_ar,description:item.description||"",kind:item.kind,rarity:item.rarity,price_points:item.price_points,color:item.config.value||"#20BFFF",logo_url:item.config.logo_url||""});setNotice("تم تحميل المنتج في نموذج الإدارة للتعديل.");setError("");}
 async function deleteItem(item:Item){if(!window.confirm("إزالة المنتج «"+item.name_ar+"» من المتجر؟"))return;setBusy(true);setError("");setNotice("");const db=getSupabase();const {data:purchase,error:checkError}=await db.from("store_purchases").select("id").eq("item_id",item.id).limit(1).maybeSingle();if(checkError){setError("تعذر التحقق من مشتريات المنتج: "+checkError.message);setBusy(false);return;}if(purchase){const {error:archiveError}=await db.from("store_items").update({active:false}).eq("id",item.id);if(archiveError)setError("تعذر إخفاء المنتج: "+archiveError.message);else setNotice("تم إخفاء المنتج من المتجر مع الاحتفاظ بمشتريات الأعضاء وسجلاتهم.");}else{const {error:deleteError}=await db.from("store_items").delete().eq("id",item.id);if(deleteError)setError("تعذر حذف المنتج: "+deleteError.message);else setNotice("تم حذف المنتج نهائياً.");}if(!error&&!checkError&&editingId===item.id)setEditingId(null);await load(false);setBusy(false);}
 async function toggleItem(item:Item){
  setBusy(true);const {error:err}=await getSupabase().from("store_items").update({active:!item.active}).eq("id",item.id);
  if(err)setError(err.message);else{setNotice("تم تحديث توفر المنتج.");await load(false);}setBusy(false);
 }
 async function resetCosmetic(kind:Item["kind"]){
  setBusy(true);setError("");setNotice("");
  const {error:err}=await getSupabase().rpc("reset_store_cosmetic",{_kind:kind});
  if(err)setError(err.message);else{setNotice("تم إلغاء تفعيل هذا النوع من المظهر.");await load();}
  setBusy(false);
 }
 async function grantPoints(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  const {error:err}=await getSupabase().rpc("admin_grant_store_points",{_target_user:grant.userId,_amount:grant.amount,_reason:grant.reason});
  if(err)setError(err.message);else{setNotice("تمت إضافة النقاط إلى رصيد العضو.");setGrant(v=>({...v,userId:""}));if(grant.userId===userId)await load();}
  setBusy(false);
 }

 if(loading)return <main className="store-shell"><section className="panel empty">جارٍ تجهيز المتجر…</section></main>;
 return <main className="store-shell">
  <header className="store-header"><div><span className="eyebrow">ZERO DAY REWARDS</span><h1><Gem size={23} strokeWidth={1.9}/> متجر النقاط</h1><p className="muted">خصص هويتك، واقتنِ إطارات وألواناً وخلفيات لبطاقات منشوراتك.</p></div><Link className="ghost-btn small" to="/home">العودة للمنتدى</Link></header>
  {error&&<p className="notice" role="alert">{error}</p>}{notice&&<p className="success-note" role="status">{notice}</p>}
  <section className="store-hero panel">
   <div><span className="eyebrow">رصيدك الحالي</span><strong className="store-balance">{balance.toLocaleString("ar")} <small>نقطة</small></strong><p className="muted tiny">تظهر مشترياتك في مقتنياتي ويمكنك تفعيلها في أي وقت.</p></div>
   <div className="store-preview"><CosmeticAvatar src={avatar} fallback={displayName} cosmetics={cosmetics} size={76}/><strong className={currentEffect==="none"?"":"zd-name-frame zd-name-frame-"+currentEffect.replace(/^name-frame-/,"")} style={{color:currentColor}}>{displayName}</strong><span className="muted tiny">معاينة ملفك</span></div>
  </section>

  <section className="panel store-earn-note"><strong>كيف تجمع النقاط؟</strong><p className="muted tiny">+10 نقاط لكل منشور عام منشور، حتى 3 منشورات يومياً. +2 نقطة لكل تعليق، حتى 5 تعليقات يومياً.</p></section>
  <nav className="store-tabs" aria-label="تصنيفات المتجر">{(Object.keys(kindNames).filter(key=>key!=="name_badge") as Array<keyof typeof kindNames>).map(key=><button type="button" key={key} className={tab===key?"category-chip active":"category-chip"} onClick={()=>setTab(key)}>{kindNames[key]}</button>)}</nav>
  {tab==="chat_frame"&&<section className="panel post-background-shop-intro chat-frame-shop-intro"><h2>تصاميم فقاعات الدردشة العامة</h2><p className="muted tiny">تخصيص مستقل للدردشة العامة.</p></section>}
  {tab==="animated_cover"&&<section className="panel post-background-shop-intro"><h2>أغلفة الفيديو الشخصية</h2><p className="muted tiny">اختر أحد الفيديوهات ليظهر كغلاف لملفك الشخصي. يعمل تلقائياً بشكل متكرر وبدون صوت. السعر 5,000 نقطة لكل غلاف.</p></section>}
  {tab==="private_chat_bubble"&&<section className="panel post-background-shop-intro"><h2>فقاعات المحادثات الخاصة</h2><p className="muted tiny">يظهر تصميم كل فقاعة عندك وعند الطرف الآخر بحسب تصميم مرسل الرسالة. السعر 5,000 نقطة لكل تصميم.</p></section>}
  {tab==="post_background"&&<section className="panel post-background-shop-intro"><h2>خلفيات بطاقة المنشور</h2><p className="muted tiny">اشترِ الخلفية مرة واحدة، ثم ركّبها على جميع بطاقات منشوراتك. السعر ثابت: 3,000 نقطة لكل خلفية.</p></section>}
  {visibleGroups.map(group=><section className="store-category-group" key={group.kind}>
   {tab==="all"&&<div className="store-category-heading"><h2>{kindNames[group.kind]}</h2><span>{group.items.length} منتجات</span></div>}
   <section className="store-grid">
   {group.items.map(item=>{
    const owned=ownedIds.has(item.id);
    const isEquipped=item.kind==="color"?currentColor===item.config.value:item.kind==="frame"?currentFrame===item.slug:item.kind==="post_background"?currentPostBackground===item.slug:item.kind==="chat_frame"?currentChatFrame===item.slug:item.kind==="animated_cover"?currentAnimatedCover===item.slug:item.kind==="private_chat_bubble"?currentPrivateBubble===item.slug:currentEffect===item.slug;
    return <article className="panel store-item" key={item.id}>
     <div className={"store-item-visual"+(item.kind==="post_background"?" post-bg-preview post-bg-"+item.slug:"")+(item.kind==="animated_cover"?" profile-video-cover-preview "+item.slug:"")}>
      {item.config.logo_url?<img className="store-product-logo" src={item.config.logo_url} alt={item.name_ar}/>:item.kind==="animated_cover"?<video className="store-video-cover-preview" src={item.config.video_url} muted autoPlay loop playsInline preload="metadata" aria-label={item.name_ar}/>:item.kind==="private_chat_bubble"?<div className={"private-bubble-store-preview "+item.slug}><span>هذه معاينة لفقاعة خاصة</span><small>12:30 ✓✓</small></div>:item.kind==="post_background"?<div className="post-bg-preview-card"><strong>خلية النشر</strong><span>ZERO DAY · @thegeneral</span><small>معاينة الخلفية</small></div>:item.kind==="chat_frame"?<div className={"chat-frame-store-preview chat-frame-preview-"+item.slug.replace("chat-frame-","")}><strong>ZERO DAY</strong><span>هذه معاينة لمربع الرسالة بالكامل</span><small>12:30 <CheckCheck size={13}/></small></div>:item.kind==="color"?<strong style={{color:item.config.value||"#20BFFF"}}>ZERO DAY</strong>:item.kind==="frame"?<span className={"store-frame-preview "+frameClass(item.slug)}><span>ZD</span></span>:<strong className={"store-name-frame-preview zd-name-frame zd-name-frame-"+item.slug.replace(/^name-frame-/,"")}>ZERO DAY</strong>}
     </div>
     <div className="store-item-meta"><span className={"rarity rarity-"+item.rarity}>{rarityNames[item.rarity]}</span><span className="muted tiny">{kindNames[item.kind]}</span></div>
     <h3>{item.name_ar}</h3><p className="muted tiny">{item.description}</p>
     <div className="store-item-foot"><strong>{item.price_points.toLocaleString("ar")} نقطة</strong>
      {owned?<button className={isEquipped?"ghost-btn small":"primary-btn small"} disabled={busy||isEquipped} onClick={()=>void equip(item)}>{isEquipped?(item.kind==="post_background"?"مركّبة حالياً":"مفعّل حالياً"):(item.kind==="post_background"?"تركيب":item.kind==="chat_frame"?"تفعيل بالدردشة":"تفعيل")}</button>:<button className="primary-btn small" disabled={busy||!item.active} onClick={()=>void buy(item)}>{balance<item.price_points?"نقاط غير كافية":"شراء"}</button>}
     </div>
     {isAdmin&&<div className="store-admin-product-actions"><button className="ghost-btn small" disabled={busy} onClick={()=>editItem(item)}>تعديل</button><button className="link-button store-admin-toggle" disabled={busy} onClick={()=>void toggleItem(item)}>{item.active?"إيقاف المنتج":"تفعيل المنتج"}</button><button className="link-button store-admin-delete" disabled={busy} onClick={()=>void deleteItem(item)}>حذف المنتج</button></div>}
    </article>;
   })}
   </section>
  </section>)}
  {!visibleItems.length&&<div className="panel empty">لا توجد منتجات في هذا القسم حالياً.</div>}
  <section className="panel store-inventory"><div className="admin-section-head"><div><h2>مقتنياتي</h2><p className="muted tiny">كل المنتجات التي اشتريتها محفوظة في حسابك. الخلفيات المملوكة: {ownedPostBgIds.size}/3</p></div><strong>{purchases.length}</strong></div>
   {purchases.length?<div className="store-owned-list">{purchases.filter(purchase=>items.find(x=>x.id===purchase.item_id)?.kind!=="name_badge").map(purchase=>{const item=items.find(x=>x.id===purchase.item_id);if(!item)return null;const active=item.kind==="color"?currentColor===item.config.value:item.kind==="frame"?currentFrame===item.slug:item.kind==="post_background"?currentPostBackground===item.slug:item.kind==="chat_frame"?currentChatFrame===item.slug:item.kind==="animated_cover"?currentAnimatedCover===item.slug:item.kind==="private_chat_bubble"?currentPrivateBubble===item.slug:currentEffect===item.slug;return <div className="store-owned-row" key={purchase.id}><div><strong>{item.name_ar}</strong><small>{kindNames[item.kind]} · {purchase.price_paid.toLocaleString("ar")} نقطة</small></div><span className={active?"store-active-state":"muted tiny"}>{active?"مفعّل":"في المقتنيات"}</span><button className="ghost-btn small" disabled={busy||active} onClick={()=>void equip(item)}>{item.kind==="post_background"?"تركيب":item.kind==="chat_frame"?"تفعيل بالدردشة":item.kind==="animated_cover"?"تفعيل الغلاف":item.kind==="private_chat_bubble"?"تفعيل الفقاعة":item.kind==="name_badge"?"تفعيل الشارة":"تفعيل"}</button>{active&&<button className="link-button" disabled={busy} onClick={()=>void resetCosmetic(item.kind)}>{item.kind==="post_background"?"إزالة التركيب":item.kind==="chat_frame"?"إزالة من الدردشة":"إلغاء التفعيل"}</button>}</div>;})}</div>:<p className="muted">لم تشترِ أي منتجات بعد.</p>}
  </section>
  {isAdmin&&<section className="panel store-admin">
   <div className="admin-section-head"><div><h2>إدارة المتجر</h2><p className="muted tiny">إضافة المنتجات وتعديلها وحذفها وإضافة شعار أو صورة لكل منتج والتحكم في ظهوره.</p></div><span className="admin-count">ADMIN</span></div>
   <form className="admin-form" onSubmit={createItem}>
    <div className="admin-form-row"><label>المعرّف التقني<input required value={draft.slug} onChange={e=>setDraft(v=>({...v,slug:e.target.value}))} placeholder="color-cyan"/></label><label>اسم المنتج<input required value={draft.name_ar} onChange={e=>setDraft(v=>({...v,name_ar:e.target.value}))}/></label></div>
    <label>الوصف<input value={draft.description} onChange={e=>setDraft(v=>({...v,description:e.target.value}))}/></label>
    <label>رفع شعار / صورة المنتج (اختياري)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={e=>setLogoFile(e.target.files?.[0]||null)}/></label><label>أو رابط صورة مباشر<input type="url" value={draft.logo_url} onChange={e=>setDraft(v=>({...v,logo_url:e.target.value}))} placeholder="https://example.com/product-logo.png"/></label><p className="muted tiny">{logoFile?"الملف المحدد: "+logoFile.name:"يدعم JPG وPNG وWebP وGIF وSVG حتى 8MB."}</p>
    {draft.logo_url&&<img className="store-admin-logo-preview" src={draft.logo_url} alt="معاينة شعار المنتج"/>}
    <div className="admin-form-row"><label>القسم<select value={draft.kind} onChange={e=>setDraft(v=>({...v,kind:e.target.value as Item["kind"]}))}><option value="color">لون الاسم</option><option value="frame">إطار صورة</option><option value="effect">إطار اسم متحرك</option><option value="animated_cover">غلاف فيديو للملف الشخصي</option><option value="private_chat_bubble">فقاعة محادثة خاصة</option></select></label><label>الندرة<select value={draft.rarity} onChange={e=>setDraft(v=>({...v,rarity:e.target.value as Item["rarity"]}))}><option value="common">عادي</option><option value="rare">نادر</option><option value="epic">ملحمي</option><option value="legendary">أسطوري</option><option value="exclusive">حصري</option></select></label></div>
    {draft.kind==="color"&&<label>لون الاسم<input type="color" value={draft.color} onChange={e=>setDraft(v=>({...v,color:e.target.value}))}/></label>}
    {draft.kind==="chat_frame"?<label>السعر بالنقاط<input type="number" value={10000} disabled readOnly/></label>:draft.kind==="animated_cover"||draft.kind==="private_chat_bubble"?<label>السعر بالنقاط<input type="number" value={5000} disabled readOnly/></label>:draft.kind==="name_badge"?<label>السعر بالنقاط<input type="number" value={8000} disabled readOnly/></label>:<label>السعر بالنقاط<input type="number" min="1" max="1000000" required value={draft.price_points} onChange={e=>setDraft(v=>({...v,price_points:Number(e.target.value)}))}/></label>}
    <div className="store-admin-product-actions"><button className="primary-btn small" disabled={busy}>{editingId?"حفظ التعديلات":"إضافة المنتج"}</button>{editingId&&<button type="button" className="ghost-btn small" disabled={busy} onClick={()=>{setEditingId(null);setDraft({slug:"",name_ar:"",description:"",kind:"color",rarity:"common",price_points:300,color:"#20BFFF",logo_url:""});setLogoFile(null);}}>إلغاء التعديل</button>}</div>
   </form>
   <form className="admin-form store-grant-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");setNotice("");const {error:err}=await getSupabase().rpc("admin_grant_store_item",{_target_user:gift.userId,_item_id:gift.itemId,_reason:gift.reason});if(err)setError(err.message);else{setNotice("تم إرسال الهدية للعضو. ستظهر له في الإشعارات ويمكنه جمعها مجاناً.");setGift(v=>({...v,userId:"",itemId:""}));}setBusy(false);}}><h3>منح منتج مجاني لعضو</h3><p className="muted tiny">اختر أي منتج متاح، وسيصل للعضو إشعار مع السبب وزر «جمع».</p><label>العضو<select required value={gift.userId} onChange={e=>setGift(v=>({...v,userId:e.target.value}))}><option value="">اختر عضواً</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name||m.username} (@{m.username})</option>)}</select></label><label>المنتج<select required value={gift.itemId} onChange={e=>setGift(v=>({...v,itemId:e.target.value}))}><option value="">اختر منتجاً من المتجر</option>{items.filter(i=>i.active).map(i=><option key={i.id} value={i.id}>{i.name_ar} · {i.price_points.toLocaleString("ar")} نقطة</option>)}</select></label><label>سبب المنح<input required minLength={3} maxLength={240} value={gift.reason} onChange={e=>setGift(v=>({...v,reason:e.target.value}))}/></label><button className="primary-btn small" disabled={busy||!gift.userId||!gift.itemId}>إرسال هدية مجانية</button></form>
   <form className="admin-form store-grant-form" onSubmit={grantPoints}><h3>إضافة نقاط لعضو</h3><label>العضو<select required value={grant.userId} onChange={e=>setGrant(v=>({...v,userId:e.target.value}))}><option value="">اختر عضواً</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name||m.username} (@{m.username})</option>)}</select></label><div className="admin-form-row"><label>عدد النقاط<input type="number" min="1" max="100000" value={grant.amount} onChange={e=>setGrant(v=>({...v,amount:Number(e.target.value)}))}/></label><label>السبب<input value={grant.reason} onChange={e=>setGrant(v=>({...v,reason:e.target.value}))} maxLength={120}/></label></div><button className="ghost-btn small" disabled={busy||!grant.userId}>إضافة النقاط</button></form>
  </section>}
 </main>;
}
