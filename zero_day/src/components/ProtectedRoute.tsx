import { useCallback,useEffect,useRef,useState } from "react";
import { Navigate,Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

type GuardState = "loading" | "ok" | "no" | "retry";

export default function ProtectedRoute(){
 const [state,setState]=useState<GuardState>("loading");
 const [retryKey,setRetryKey]=useState(0);
 const requestId=useRef(0);

 const verify=useCallback(async()=>{
  const client=getSupabase();
  const current=++requestId.current;
  setState("loading");
  try{
   const {data:sessionData,error:sessionError}=await client.auth.getSession();
   if(sessionError)throw sessionError;
   const session=sessionData.session;
   if(!session){if(current===requestId.current)setState("no");return;}
   const {data,error}=await client.from("profiles").select("status").eq("id",session.user.id).maybeSingle();
   if(error)throw error;
   if(!data){
    if(current===requestId.current)setState("retry");
    return;
   }
   if(data.status!=="active"){
    if(current===requestId.current)setState("no");
    await client.auth.signOut();
    return;
   }
   if(current===requestId.current)setState("ok");
  }catch(error){
   console.error("ZERO DAY session/profile verification failed:",error);
   // A temporary profile/network error must never erase a valid login session.
   if(current===requestId.current)setState("retry");
  }
 },[]);

 useEffect(()=>{
  let alive=true;
  const client=getSupabase();
  void verify();
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
   if(!alive)return;
   if(event==="SIGNED_OUT"||!session){setState("no");return;}
   if(event==="INITIAL_SESSION"||event==="SIGNED_IN"||event==="TOKEN_REFRESHED"||event==="USER_UPDATED"){
    // Defer work outside the auth callback to avoid blocking Supabase's auth lock.
    Promise.resolve().then(()=>{if(alive)void verify();});
   }
  });
  return ()=>{alive=false;requestId.current++;subscription.unsubscribe();};
 },[verify,retryKey]);

 if(state==="loading")return <div className="loading-screen">ZERO DAY · جارٍ استعادة جلسة الدخول والتحقق من الصلاحيات</div>;
 if(state==="retry")return <main className="auth-page"><section className="auth-card"><h2>تعذر التحقق مؤقتاً</h2><p className="muted">جلسة دخولك محفوظة. تعذر الاتصال ببيانات الحساب الآن، ولن نخرجك من حسابك بسبب هذا الخطأ.</p><button className="primary-btn" onClick={()=>setRetryKey(v=>v+1)}>إعادة المحاولة</button></section></main>;
 return state==="ok"?<Outlet/>:<Navigate to="/login?blocked=1" replace/>;
}
