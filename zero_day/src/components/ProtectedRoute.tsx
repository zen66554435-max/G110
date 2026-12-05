import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getSupabase } from "../lib/supabase";
export default function ProtectedRoute() {
  const [state,setState] = useState<"loading"|"ok"|"no">("loading");
  useEffect(() => {
    const client=getSupabase();
    client.auth.getSession().then(({data,error})=>setState(!error && data.session ? "ok" : "no"));
    const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>setState(session?"ok":"no"));
    return ()=>subscription.unsubscribe();
  },[]);
  if(state==="loading") return <div className="loading-screen">ZERO DAY · جارٍ التحقق من الجلسة</div>;
  return state==="ok" ? <Outlet/> : <Navigate to="/login" replace/>;
}