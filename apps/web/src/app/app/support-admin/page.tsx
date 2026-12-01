import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export default async function SupportAdmin({searchParams}:{searchParams:Promise<{closed?:string}>}){
  const {closed}=await searchParams;
  redirect("/admin/contacts?tab=enquiries"+(closed==="1"?"&state=resolved":""));
}
