import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { bookImage, studioBookFile } from "../src/server/studio-book-file.ts";
import { escapeMailHtml, prepareEmailImage, prepareStudioResultEmail, studioResultEmail } from "../src/server/studio-result-email.ts";

test("private result mail includes an embedded bounded marked preview and only marked native attachments", async () => {
  const original = sharp({ create:{width:1400,height:950,channels:3,background:"#535e45"} });
  const marked = await original.composite([{input:Buffer.from('<svg width="1400" height="950"><rect x="330" y="405" width="740" height="140" fill="#e2dcc8"/></svg>')}]).webp().toBuffer();
  const image = { index:0,renderId:'<selected & "quoted">',expiresAt:new Date("2026-12-03T12:00:00Z"),managementToken:"m_"+"h".repeat(43),marked };
  const viewer = "s_"+"v".repeat(43);
  async function* images() { yield image; }
  const mail = await prepareStudioResultEmail("en",viewer,images());
  assert.match(mail.html,/&lt;selected &amp; &quot;quoted&quot;&gt;/);
  assert.match(mail.html,/href="https:\/\/vastunord-web\.vercel\.app\/en\/guest-result\?image=0&amp;lang=en#s_/);
  assert.match(mail.html,/href="https:\/\/vastunord-web\.vercel\.app\/guest-result\/manage\?lang=en#m_/);
  assert.match(mail.html,/src="cid:render-1@vastunord"/);
  assert(mail.html.indexOf("View your render") < mail.html.indexOf('src="cid:'));
  assert.match(mail.html,/href="mailto:contact@vastu\.no"/);
  assert.doesNotMatch(mail.html,/img src="https:/);
  assert.match(mail.text,/Available until 3 December 2026 at 13:00 \(Oslo\)/);
  assert.match(mail.text,/Withdrawing access cannot erase downloads/);
  const [inline,native] = mail.attachments;
  assert.equal(inline.content_id,"render-1@vastunord");
  assert.equal(inline.content_type,"image/jpeg");
  const thumbnail = sharp(Buffer.from(inline.content,"base64"));
  assert.equal((await thumbnail.metadata()).width,560);
  const center = await thumbnail.extract({left:280,top:192,width:1,height:1}).raw().toBuffer();
  assert(center[0]>190,"The resized preview retains the distinctive mark on the supplied output");
  assert.equal(native.content_type,"image/webp");
  assert.deepEqual(Buffer.from(native.content,"base64"),marked);
  assert.match(escapeMailHtml("a'><"),/&#39;&gt;&lt;/);
});

test("a bounded digest omits oversized native attachments while keeping each secure viewer link and CID", async () => {
  const marked = await sharp({create:{width:200,height:320,channels:3,background:"#aaa78d"}}).webp().toBuffer();
  const images = await Promise.all([0,1].map(async index=>{
    const item = {index,renderId:`render-${index+1}`,expiresAt:new Date("2026-12-03T21:00:00Z"),managementToken:"m_"+String(index).repeat(43)};
    return {...item,...await prepareEmailImage({...item,marked},0)};
  }));
  const mail = studioResultEmail("nb-NO","s_"+"v".repeat(43),images);
  assert.equal(mail.subject,"VastuNord-bildene dine er klare");
  const legacyMail = studioResultEmail("nb-NO","s_"+"v".repeat(43),images,1);
  assert.equal(legacyMail.subject,"VastuNord-bildet ditt er klart");
  assert(legacyMail.html.indexOf('src="cid:') < legacyMail.html.indexOf("Se bildet ditt"));
  assert.match(mail.text,/Last ned den vannmerkede filen i full oppløsning/);
  assert.match(mail.text,/guest-result\?image=0&lang=nb#/);
  assert.match(mail.text,/guest-result\?image=1&lang=nb#/);
  assert.deepEqual(mail.attachments.map(file=>file.content_id),["render-1@vastunord","render-2@vastunord"]);
});

test("catalogue delivery embeds its overview and every marked page with no native attachments", async () => {
  const marked=await sharp({create:{width:480,height:380,channels:3,background:"#4d6347"}}).webp().toBuffer();
  const viewer="s_"+"v".repeat(43);
  const expiry=new Date("2026-12-23T12:00:00Z");
  async function* images() {
    for (const index of [0,2]) yield {renderId:"fixture-"+index,index,expiresAt:expiry,managementToken:"m_"+"a".repeat(43),marked};
  }
  const mail=await prepareStudioResultEmail("en",viewer,images(),3);
  assert.match(mail.text,/book=1&lang=en#s_/);
  assert.match(mail.text,/download=book#s_/);
  assert.match(mail.html,/Design concept 3/);
  assert.doesNotMatch(mail.html,/<script|<iframe/);
  assert.deepEqual(mail.attachments.map(item=>item.content_id),[
    "catalogue-overview@vastunord","catalogue-page-1@vastunord","catalogue-page-3@vastunord",
  ]);
  assert(mail.attachments.every(item=>item.content_type==="image/jpeg"));
  assert.equal((await sharp(Buffer.from(mail.attachments[0].content,"base64")).metadata()).width,570);
  assert.deepEqual(await prepareStudioResultEmail("en",viewer,images(),3),mail);
  const html=studioBookFile(true,[{number:0,width:480,height:380,image:await bookImage(marked)}]);
  assert.match(html,/data:image\/jpeg;base64,/);
  assert.match(html,/<section id="contents"/);
  assert.match(html,/<select id="page-selection"/);
  assert.equal([...html.matchAll(/\sid="contents"/g)].length,1);
  assert.doesNotMatch(html,/s_v{43}|\/api\/studio\/|<script src=/);
});
