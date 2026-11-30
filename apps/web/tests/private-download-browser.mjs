// Loopback-only transport fixture. The production handler supplies the authenticated
// actor and Blob stream; this test verifies what the browser actually saves.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {Readable} from "node:stream";
import {once} from "node:events";
import {test} from "node:test";
import {chromium} from "@playwright/test";
import sharp from "sharp";
import {privateAttachment} from "../src/server/private-attachment.ts";

test("Edge and Chrome download the selected image with its native format and filename",async () => {
  const bytes = await sharp({create:{width:23,height:17,channels:3,background:"#477477"}}).webp().toBuffer();
  const asset = {id:"example1234",state:"VALIDATED",origin:"USER",ownerId:"actor",workspaceId:"space",
    projectName:"Reading nook",createdAt:new Date("2026-11-30"),byteSize:bytes.length,mimeType:"image/webp",objectKey:"private/fixture"};
  const server = createServer(async (req,res) => {
    if(req.url !== "/download"){
      res.writeHead(200,{"Content-Type":"text/html"});
      return res.end('<main><a href="/download">Download result</a></main>');
    }
    const attachment = await privateAttachment({userId:"actor",workspaceId:"space"},asset,async () => ({
      stream:new Blob([bytes]).stream(),blob:{size:bytes.length,contentType:"image/webp"},
    }));
    res.writeHead(attachment.status,Object.fromEntries(attachment.headers));
    Readable.fromWeb(attachment.body).pipe(res);
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  try {
    for (const channel of ["msedge","chrome"]) {
      const browser = await chromium.launch({channel});
      try {
        const page = await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
        await page.goto("http://127.0.0.1:"+server.address().port);
        const [download] = await Promise.all([page.waitForEvent("download"),page.getByRole("link",{name:"Download result"}).click()]);
        assert.equal(await download.failure(),null);
        assert.equal(download.suggestedFilename(),"VastuNord_Reading-nook_2026-11-30_mple1234.webp");
        const data = await download.createReadStream();
        const chunks = [];
        for await (const chunk of data) chunks.push(chunk);
        const actual = Buffer.concat(chunks);
        assert.deepEqual(actual,bytes);
        const {format, width, height} = await sharp(actual).metadata();
        assert.deepEqual({format,width,height},{format:"webp",width:23,height:17});
      } finally {await browser.close();}
    }
  } finally {server.close();}
});
