import sharp from "sharp";
import { bookCopy } from "../lib/studio-book.ts";
import { productionAuthOrigin } from "./auth-readiness.ts";
import { bookImage } from "./studio-book-file.ts";
import { escapeMailHtml, type MailAttachment } from "./studio-result-email.ts";

type Image = { index:number; renderId:string; expiresAt:Date; managementToken:string; marked:Uint8Array };

export async function studioBookEmail(en:boolean, viewerToken:string, images:AsyncIterable<Image>) {
  const copy=bookCopy(en);
  const chapters: {index:number;id:string;expiry:Date;token:string;preview:Buffer}[]=[];
  for await (const image of images) {
    if (chapters.length>=5) throw Error("Invalid catalogue");
    chapters.push({index:image.index,id:image.renderId,expiry:image.expiresAt,token:image.managementToken,
      preview:await bookImage(image.marked,560,380,76)});
  }
  if (!chapters.length) throw Error("Empty catalogue");
  const reader=new URL(en?"/en/guest-result":"/guest-result",productionAuthOrigin);
  reader.searchParams.set("book","1");
  reader.searchParams.set("lang",en?"en":"nb");
  reader.hash=viewerToken;
  const download=new URL(reader);
  download.searchParams.set("download","book");
  const manage=(token:string)=>{
    const url=new URL("/guest-result/manage",productionAuthOrigin);
    url.searchParams.set("lang",en?"en":"nb");
    url.hash=token;
    return url.href;
  };
  const date=(value:Date)=>new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{dateStyle:"long",timeZone:"Europe/Oslo"}).format(value);
  const width=570;
  const tiles=await Promise.all(chapters.map(c=>sharp(c.preview).resize(104,82,{fit:"contain",background:"#f8f4e9"}).jpeg().toBuffer()));
  const cover=await sharp({create:{width,height:126,channels:3,background:"#3a4330"}}).composite(
    tiles.map((input,i)=>({input,top:22,left:Math.floor((width-tiles.length*112+8)/2)+i*112}))).jpeg({quality:80}).toBuffer();
  const inline=(buffer:Buffer,cid:string):MailAttachment=>({filename:cid+".jpg",content:buffer.toString("base64"),content_type:"image/jpeg",content_id:cid+"@vastunord"});
  const attachments=[inline(cover,"catalogue-overview"),...chapters.map(c=>inline(c.preview,"catalogue-page-"+(c.index+1)))];
  const e=escapeMailHtml, read=en?"Open the flipbook":"Åpne blaeboken", save=en?"Download HTML catalogue":"Last ned HTML-katalogen";
  const subject=en?"Your private VastuNord catalogue is ready":"Din private VastuNord-katalog er klar";
  const privacy=en?"Links expire as shown below. Forwarding or downloading copies can keep them available outside VastuNord. Keep this email private.":"Lenkene utløper som vist nedenfor. Videresendte eller nedlastede kopier kan fortsatt finnes utenfor VastuNord. Hold e-posten privat.";
  const availability=(chapter:typeof chapters[number])=>(en?"Available until ":"Tilgjengelig til ")+date(chapter.expiry);
  const permission=en?"Manage access":"Administrer tilgang";
  const chapter=(c:typeof chapters[number])=>`<tr><td style="padding:24px 0;border-top:1px solid #d9ded0"><h2 style="margin:0 0 10px;font:normal 23px Georgia,serif">${copy.concept(c.index)}</h2><img width="560" style="display:block;width:100%;height:auto" src="cid:catalogue-page-${c.index+1}@vastunord" alt="${copy.concept(c.index)}"><p>${copy.disclosure}</p><p>${e(availability(c))} · <a style="color:#3a4330" href="${e(manage(c.token))}">${permission}</a></p></td></tr>`;
  const html=`<!doctype html><html lang="${en?"en":"nb"}"><body style="margin:0;background:#edf0e8;color:#30392b"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:610px"><tr><td style="background:#fffdf6;padding:22px;font:16px/1.55 Arial,sans-serif"><p style="margin:0;font-weight:bold">VastuNord Studio</p><h1 style="margin:12px 0;font:normal 38px/1.1 Georgia,serif">${copy.title}</h1><p>${copy.intro}</p><a href="${e(reader.href)}"><img width="570" style="display:block;width:100%;height:auto" src="cid:catalogue-overview@vastunord" alt="${en?"Thumbnail of every rendered page in your catalogue":"Miniatyrer av alle bildeflater i katalogen"}"></a>
<p><a href="${e(reader.href)}" style="display:inline-block;background:#3a4330;color:white;padding:10px 16px;text-decoration:none">${read}</a> &nbsp; <a href="${e(download.href)}" style="color:#3a4330">${save}</a></p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${chapters.map(chapter).join("")}</table><h2>${copy.nextSteps}</h2><p>${copy.nextStepsBody}</p><p><a style="color:#3a4330" href="mailto:contact@vastu.no">contact@vastu.no</a></p><p>${privacy}</p></td></tr></table></td></tr></table></body></html>`;
  const text=[subject,copy.intro,`${read}: ${reader.href}`,`${save}: ${download.href}`,
    ...chapters.map(c=>`${copy.concept(c.index)} · ${c.id}\n${availability(c)}\n${permission}: ${manage(c.token)}`),copy.disclosure,privacy,"contact@vastu.no"].join("\n\n");
  return {subject,html,text,attachments};
}
