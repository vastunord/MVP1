import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { tokenHash } from "../src/server/guest-studio.ts";
import { expireStagedSource,intakeSelection,prepareSourceBatch,receiveSource } from "../src/server/studio-source-intake.ts";

export async function checkStudioSources(db) {
  const bytes=await sharp({create:{width:16,height:12,channels:3,background:"tan"}})
    .withExif({IFD0:{Artist:"Private fixture"}}).png().toBuffer();
  const digest=createHash("sha256").update(bytes).digest("hex");
  const item={digest,size:bytes.length,type:"image/png",basis:"owned"};
  for (const input of [[],Array(6).fill(item),[{...item,basis:"unknown"}],[{...item,basis:"licensed"}]])
    assert.throws(()=>intakeSelection(input));
  const selection=intakeSelection([item]);
  const owner="fixture-principal";
  const batch=await db.$transaction(tx=>prepareSourceBatch(tx,owner,selection));
  const id=batch.ids[0],session=tokenHash(batch.token);
  const photo={bytes,contentType:item.type,size:item.size};
  let writes=0;
  async function store(key,data) {
    assert.match(key,/\.webp$/);
    assert.equal((await sharp(data).metadata()).exif,undefined);
    writes++;
  }
  const finalize=(principal,scope,p)=>receiveSource(db,scope,principal,id,p,store);
  await assert.rejects(finalize(owner,session,{...photo,bytes:Buffer.from("other")}),/capability/);
  await assert.rejects(finalize("other",session,photo),/capability/);
  await assert.rejects(finalize(owner,"other",photo),/capability/);
  assert.equal(writes,0);
  await finalize(owner,session,photo);
  await finalize(owner,session,photo);
  assert.equal(writes,1);
  const declaration=await db.auditEvent.findUniqueOrThrow({where:{id:"studio-declaration:"+id}});
  assert.equal(declaration.metadata.receivedHash,digest);
  assert.notEqual(declaration.metadata.workingHash,digest);
  assert.deepEqual(declaration.metadata.scope,["private-storage","technical-validation"]);
  await db.auditEvent.update({where:{id:"studio-upload:"+id},data:{occurredAt:new Date(Date.now()-25*3600000)}});
  await assert.rejects(finalize(owner,session,photo),/capability/);
  let deletes=0;
  assert.equal(await expireStagedSource(db,async()=>{deletes++;}),true);
  assert.equal(await expireStagedSource(db,async()=>{deletes++;}),false);
  assert.equal(deletes,1);
}
