import { useEffect,useState } from "react";
import { Navigate,Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";

export default function ProtectedRoute(){
 const [state,setState]=useState<"loading"|"ok"|"no">("loading");
 useEffect(()=>{
  const client=getSupabase();let alive=true;
  const verify=async(session:{user:{id:string}}|null)=>{
   if(!session){if(alive)setState("no");return;}
   const {data,error}=await client.from("profiles").select("status").eq("id",session.user.id).maybeSingle();
   if(error||!data||data.status!=="active"){
    if(alive)setState("no");
    if(session)await client.auth.signOut();
    return;
   }
   if(alive)setState("ok");
  };
  client.auth.getSession().then(({data,error})=>{if(error){if(alive)setState("no");}else void verify(data.session);});
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
   void Promise.resolve().then(()=>verify(session));
  });
  return ()=>{alive=false;subscription.unsubscribe();};
 },[]);
 if(state==="loading")return <div className="loading-screen">ZERO DAY · جارٍ التحقق من الجلسة والصلاحيات</div>;
 return state==="ok"?<Outlet/>:<Navigate to="/login?blocked=1" replace/>;
}
