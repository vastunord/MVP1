import { GuestDownload } from "@/components/guest-download";
import { cookies } from "next/headers";
export const metadata={robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function GuestResult(){
  const en=(await cookies()).get("vn-locale")?.value==="en";
  return <main className="section"><section className="ac-card"><h1>{en?"Your private Studio results":"Dine private Studio-resultater"}</h1><GuestDownload en={en}/></section></main>;
}
