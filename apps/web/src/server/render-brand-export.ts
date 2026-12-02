import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import qrcode from "qrcode";
import sharp from "sharp";

export const renderContactUrl = "https://vastunord-web.vercel.app/en/contact";

export async function brandGalleryRender(master:Buffer,width:number,height:number,assetId:string,transformed:boolean) {
  const brandDir=path.join(process.cwd(),"public/brand");
  const [ivory,teal]=await Promise.all(["ivory","teal"].map(tone=>readFile(path.join(brandDir,`vastunord-primary-${tone}.svg`),"utf8")));
  const side=Math.min(width,height);
  const margin=Math.max(2,Math.floor(side*.025));
  const qr=qrcode.create(renderContactUrl,{errorCorrectionLevel:"M"});
  const qrModules=qr.modules.size+8;
  const moduleSize=Math.max(1,Math.floor(side*.17/qrModules));
  const qrSize=qrModules*moduleSize;
  const qrPixels=await qrcode.toBuffer(renderContactUrl,{errorCorrectionLevel:"M",margin:4,scale:moduleSize,color:{dark:"#111510",light:"#FFFFFF"}});
  const centreWidth=Math.floor(width*.48);
  const bottomWidth=Math.floor(width*.25);
  const logoHeight=(size:number)=>Math.max(1,Math.floor(size*62.4401/677.211));
  const centreHeight=logoHeight(centreWidth), bottomHeight=logoHeight(bottomWidth);
  const pad=Math.max(2,Math.floor(side*.014));
  const insert=(svg:string,x:number,y:number,w:number,h:number)=>svg.replace("<svg ",`<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  const x=Math.floor((width-centreWidth)/2), y=Math.floor((height-centreHeight)/2);
  const bottomX=width-margin-pad-bottomWidth, bottomY=height-margin-pad-bottomHeight;
  const ref=createHash("sha256").update(assetId).digest("hex").slice(0,12);
  const label=transformed?"AI-modified design concept":"AI-generated design concept";
  const font=Math.max(1,Math.min(24,Math.floor(width/38)));
  const textHeight=2*font+pad*2;
  const marks=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="glass" x2="0" y2="1"><stop stop-color="#f7f3e9" stop-opacity=".26"/>
      <stop offset="1" stop-color="#3a4330" stop-opacity=".24"/></linearGradient></defs>
    <rect x="${x-pad}" y="${y-pad}" width="${centreWidth+2*pad}" height="${centreHeight+2*pad}" rx="${pad}" fill="url(#glass)" stroke="#f7f3e9" stroke-opacity=".36"/>
    <g opacity=".62">${insert(ivory,x,y,centreWidth,centreHeight)}</g>
    <rect x="${bottomX-pad}" y="${bottomY-pad}" width="${bottomWidth+2*pad}" height="${bottomHeight+2*pad}" rx="${pad}" fill="#f7f3e9" fill-opacity=".9"/>
    ${insert(teal,bottomX,bottomY,bottomWidth,bottomHeight)}
    <rect x="${margin}" y="${margin}" width="${Math.min(width-margin*2,Math.ceil(font*(label.length+2)*.62)+2*pad)}" height="${textHeight}" rx="${pad}" fill="#232820" fill-opacity=".91"/>
    <text x="${margin+pad}" y="${margin+pad+font}" font-family="sans-serif" font-size="${font}" fill="#fff">${label}</text>
    <text x="${margin+pad}" y="${margin+pad+font*2}" font-family="sans-serif" font-size="${font}" fill="#fff">Ref ${ref}</text>
    </svg>`);
  if (qrSize+2*margin > side) throw new Error("Provider image too small for the required export marks");
  return sharp(master).composite([{input:marks},{input:qrPixels,left:margin,top:height-margin-qrSize}])
    .webp({quality:91}).toBuffer();
}
