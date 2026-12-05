import sharp from "sharp";
import { bookCopy } from "../lib/studio-book.ts";
import { productionAuthOrigin } from "./auth-readiness.ts";

export async function bookImage(marked: Uint8Array, width = 960, height = 960, quality = 72) {
  return sharp(marked, { limitInputPixels: 64 * 1024 * 1024, failOn: "error" })
    .resize(width, height, {fit:"inside",withoutEnlargement:true})
    .jpeg({quality}).toBuffer();
}

function escape(value: string) {
  return value.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
}

type BookConcept = { number: number; image: Buffer; width?: number|null; height?: number|null };

export function studioBookFile(en: boolean, items: BookConcept[]) {
  if (!items.length || items.length>5) throw new Error("Invalid catalogue");
  const copy=bookCopy(en);
  const photocode=(img: Buffer,title:string)=>`<img alt="${escape(title)}" src="data:image/jpeg;base64,${img.toString("base64")}">`;
  const article=(id:string,title:string,html:string) => `<section id="${id}" class="leaf" aria-labelledby="heading-${id}"><p class="brand">VastuNord Studio</p><h2 id="heading-${id}">${escape(title)}</h2>${html}</section>`;
  const contents=[["cover",copy.title],["contents",copy.contents],...items.map((item,i)=>["design-"+i,copy.concept(item.number)]),["next-steps",copy.nextSteps]];
  const pages=[
    article("cover",copy.title,`<p>${copy.intro}</p>${photocode(items[0].image,copy.concept(items[0].number))}`),
    article("contents",copy.contents,`<ol>${contents.slice(2).map(([id,title])=>`<li><a href="#${id}">${escape(title)}</a></li>`).join("")}</ol>`),
    ...items.map((item,i)=>article("design-"+i,copy.concept(item.number),
      `${photocode(item.image,copy.concept(item.number))}<p>${copy.disclosure}</p>${item.width&&item.height ? `<p>${Number(item.width)} × ${Number(item.height)} px</p>` : ""}`)),
    article("next-steps",copy.nextSteps,`<p>${copy.nextStepsBody}</p><p><a href="${productionAuthOrigin}${en?"/en":""}/contact?topic=sales">contact@vastu.no</a></p>`),
  ];
  return `<!doctype html><html lang="${en?"en":"nb-NO"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${copy.title} · VastuNord</title>
<style>
:root{color-scheme:light;background:#e2e3d8;color:#24291f;font:16px/1.5 system-ui,sans-serif}body{margin:0}header,main,footer{max-width:65rem;margin:auto;padding:1rem}header{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}h1{margin:0;font-size:1.2rem}nav{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}nav[hidden]{display:none}.reader-step{min-width:44px}.reader-index{display:grid;min-width:0}.reader-index select{width:100%;min-width:0}.reader-index span{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}#position{font-size:.85rem;white-space:nowrap}@media(max-width:600px){nav{display:grid;grid-template-columns:44px minmax(0,1fr) 44px auto;width:100%;gap:.4rem}}button,select{font:inherit;min-height:44px;border:1px solid #697961;background:#f9f5eb;color:#21291e;border-radius:.45rem;padding:.3rem .7rem}.leaf{padding:clamp(1rem,5vw,3rem);background:#fbf8ef;border-radius:.7rem;box-shadow:0 .5rem 1.8rem #26301f2e;margin-bottom:1rem;min-height:min(76vh,42rem);transform-origin:left center}.leaf[hidden]{display:none}.leaf h2{font:500 clamp(2rem,6vw,4.4rem)/1.04 Georgia,serif;margin:.35rem 0 1.4rem}.brand{color:#46563d;font-weight:700}img{width:100%;max-height:58vh;object-fit:contain;border-radius:.25rem;margin:1rem auto;display:block}ol{padding-left:1.35rem}a{color:#364830}footer{font-size:.85rem}@media(prefers-reduced-motion:no-preference){.leaf:not([hidden]){animation:page-in .28s ease-out both}@keyframes page-in{from{opacity:.5;transform:perspective(1500px) rotateY(-7deg) translateX(8px)}to{opacity:1;transform:none}}}@media print{header,footer{display:none}.leaf[hidden]{display:block}.leaf{box-shadow:none;break-after:page;min-height:0}}
</style><body><header><h1>VastuNord · ${copy.title}</h1><nav id="navigation" hidden aria-label="${copy.contents}"><button id="previous" class="reader-step" type="button" aria-label="${copy.previous}">←</button><label class="reader-index"><span>${copy.contents}</span><select id="page-selection">${contents.map(([id,title],i)=>`<option value="${id}">${i+1}. ${escape(title)}</option>`).join("")}</select></label><button id="next" class="reader-step" type="button" aria-label="${copy.next}">→</button><span role="status" id="position"></span></nav></header>
<main>${pages.join("")}</main><footer>VastuNord · Shenoy Gruppen · contact@vastu.no</footer>
<script>(function(){const by=id=>document.getElementById(id),leaves=[...document.querySelectorAll(".leaf")],select=by("page-selection"),prev=by("previous"),next=by("next");let index=0;function show(i){if(i<0||i>=leaves.length)return;index=i;leaves.forEach((leaf,n)=>leaf.hidden=n!==i);select.selectedIndex=i;prev.disabled=i===0;next.disabled=i===leaves.length-1;by("position").textContent=${JSON.stringify(en?"Page ":"Side ")}+(i+1)+"/"+leaves.length;}function fromHash(){const n=leaves.findIndex(leaf=>"#"+leaf.id===location.hash);show(n<0?0:n);}function go(i){if(leaves[i])location.hash=leaves[i].id;}select.onchange=()=>go(select.selectedIndex);prev.onclick=()=>go(index-1);next.onclick=()=>go(index+1);addEventListener("hashchange",fromHash);document.addEventListener("keydown",event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest("select,input,textarea,button,a"))return;if(event.key==="ArrowLeft")go(index-1);if(event.key==="ArrowRight")go(index+1);});by("navigation").hidden=false;fromHash();})();</script></body></html>`;
}
