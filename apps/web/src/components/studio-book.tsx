"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { bookCopy } from "@/lib/studio-book";
import "./studio-book.css";

export function StudioBook({ en, concepts, cover, download }: {
  en: boolean;
  concepts: {index:number; content:ReactNode; thumbnail:string}[];
  cover: string;
  download: string;
}) {
  const [page,setPage]=useState(0);
  const [downloading,setDownloading]=useState(false);
  const [error,setError]=useState(false);
  const swipe=useRef<{x:number;y:number}|null>(null);
  const copy=bookCopy(en);
  const pages=[copy.title,copy.contents,...concepts.map(item=>copy.concept(item.index)),copy.nextSteps];
  const current=concepts[page-2];
  const move=(n:number)=>setPage(Math.max(0,Math.min(n,pages.length-1)));
  async function save() {
    setDownloading(true);setError(false);
    try {
      const response=await fetch(download,{cache:"no-store",referrerPolicy:"no-referrer"});
      if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) throw Error();
      const url=URL.createObjectURL(await response.blob());
      const link=document.createElement("a");
      link.href=url;link.download="VastuNord-Catalogue.html";link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),5000);
    } catch {setError(true);}
    finally {setDownloading(false);}
  }
  return <section className="vn-book" aria-label={copy.title}
    onKeyDown={event=>{
      if (event.altKey||event.ctrlKey||event.metaKey||event.target!==event.currentTarget) return;
      if (event.key==="ArrowLeft" || event.key==="ArrowRight") {
        event.preventDefault();move(page+(event.key==="ArrowLeft"?-1:1));
      }
    }} tabIndex={0}>
    <div className="vn-book-tools">
      <nav aria-label={copy.contents}>
        <button type="button" onClick={()=>move(page-1)} disabled={page===0} aria-label={copy.previous}>←</button>
        <label><span className="sr-only">{copy.contents}</span><select value={page} onChange={e=>move(Number(e.target.value))}>
          {pages.map((title,i)=><option key={i} value={i}>{i+1}. {title}</option>)}
        </select></label>
        <button type="button" onClick={()=>move(page+1)} disabled={page===pages.length-1} aria-label={copy.next}>→</button>
      </nav>
      <button type="button" onClick={()=>void save()} disabled={downloading}>{downloading?(en?"Preparing catalogue…":"Klargjør katalogen …"):(en?"Download HTML catalogue":"Last ned HTML-katalogen")}</button>
    </div>
    {error && <p role="alert">{en?"The catalogue could not be downloaded. Check that the link is still active and try again.":"Katalogen kunne ikke lastes ned. Kontroller at lenken fremdeles er aktiv og prøv igjen."}</p>}
    <article className="vn-book-page" key={page}
      onTouchStart={({touches})=>{swipe.current=touches.length===1 ? {x:touches[0].clientX,y:touches[0].clientY}:null;}}
      onTouchEnd={({changedTouches})=>{
        if (!swipe.current || !changedTouches.length) return;
        const dx=changedTouches[0].clientX-swipe.current.x, dy=changedTouches[0].clientY-swipe.current.y;
        if (Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.5) move(page+(dx<0?1:-1));
        swipe.current=null;
      }}>
      <p className="vn-book-brand">{copy.imprint}</p>
      <h2>{pages[page]}</h2>
      {page===0 && <>
        <p>{copy.intro}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- The private, already resized image uses the same origin session. */}
        <img className="vn-book-cover" src={cover} alt={copy.concept(concepts[0].index)} referrerPolicy="no-referrer"/>
        <button type="button" onClick={()=>move(1)}>{en?"Open catalogue":"Åpne katalogen"} →</button>
      </>}
      {page===1 && <ol className="vn-book-contents">
        {concepts.map((item,i)=><li key={item.index}><button type="button" onClick={()=>move(i+2)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Private thumbnails are served through the scoped reader. */}
          <img src={item.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer"/>
          <span>{copy.concept(item.index)}</span></button></li>)}
        <li><button type="button" onClick={()=>move(pages.length-1)}>{copy.nextSteps}</button></li>
      </ol>}
      {current && <>{current.content}<p>{copy.disclosure}</p></>}
      {page===pages.length-1 && <><p>{copy.nextStepsBody}</p><Link href={(en?"/en":"")+"/contact?topic=sales"}>{en?"Discuss your project":"Snakk om prosjektet ditt"}</Link>
        <p><a href="mailto:contact@vastu.no">contact@vastu.no</a></p></>}
      <p className="vn-book-folio" role="status">{copy.page(page,pages.length)}</p>
    </article>
  </section>;
}
