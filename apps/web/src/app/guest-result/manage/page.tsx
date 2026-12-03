import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ResultManagement } from "@/components/result-management";
import "./result-management.css";

export const metadata:Metadata = {title:"Private image management",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function ResultManagementPage({searchParams}:{searchParams:Promise<{lang?:string}>}) {
  const language = (await searchParams).lang || (await cookies()).get("vn-locale")?.value;
  const en = language==="en";
  return <main className="section vn-result-management" lang={en ? "en" : "nb-NO"}>
    <section className="ac-card" aria-labelledby="result-management-heading">
      <Link href={en ? "/en" : "/"} className="vn-result-management-brand">
        <Image src="/brand/vastunord-primary-olive.svg" className="vg-brand-teal" alt="VastuNord" width={148} height={33} unoptimized />
        <Image src="/brand/vastunord-primary-ivory.svg" className="vg-brand-ivory" alt="VastuNord" width={148} height={33} unoptimized />
      </Link>
      <h1 id="result-management-heading">{en ? "Manage your private render" : "Administrer det private bildet ditt"}</h1>
      <ResultManagement en={en}/>
      <p><Link className="vn-management-support" href={en ? "/en/contact" : "/contact"}>{en ? "Contact VastuNord about privacy or deletion" : "Kontakt VastuNord om personvern eller sletting"}</Link></p>
    </section>
  </main>;
}
