import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createRequire } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { parseSupport, contactPolicy } from "../src/lib/support.ts";
import { saveEnquiry, saveChoiceReceipt } from "../src/server/support-store.ts";

const require = createRequire(import.meta.url);
const development = createRequire(createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"));
const { PGlite } = development("@electric-sql/pglite");
const { PGLiteSocketServer } = development("@electric-sql/pglite-socket");

test("support and purpose receipts persist once with the reviewed runtime grants and preserve conflicting originals", async () => {
  const memory = await PGlite.create(), socket = new PGLiteSocketServer({ db:memory, host:"127.0.0.1",port:0 });
  let db;
  try {
    const dir = new URL("../prisma/migrations/", import.meta.url);
    for (const folder of (await readdir(dir,{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name).sort())
      await memory.exec(await readFile(new URL(folder+"/migration.sql",dir),"utf8"));
    await memory.exec("CREATE ROLE vastunord_prod_runtime LOGIN");
    await memory.exec(await readFile(new URL("../scripts/production-runtime-grants.sql",import.meta.url),"utf8"));
    await socket.start();
    db = new PrismaClient({adapter:new PrismaPg({host:"127.0.0.1",port:Number(socket.getServerConn().split(":").at(-1)),max:1,user:"vastunord_prod_runtime",database:"postgres",ssl:false})});
    // The embedded socket shares one backend identity. Exercise the actual restricted role in every transaction.
    const runtime = work => db.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE vastunord_prod_runtime');
      assert.equal((await tx.$queryRaw`SELECT current_user AS role`)[0].role,"vastunord_prod_runtime");
      return work(tx);
    });
    const id = randomUUID();
    const enquiry = parseSupport({id,name:"Test",email:"test@example.invalid",topic:"partnership",locale:"en",message:"An authorised local fixture.",permission:true,policy:contactPolicy});
    const save = data => runtime(tx=>saveEnquiry(tx,data));
    assert.equal(await save(enquiry),"created");
    assert.equal(await save(enquiry),"duplicate");
    assert.equal(await save({...enquiry, message:"A different message."}),"conflict");
    const row = await runtime(tx => tx.supportRequest.findUniqueOrThrow({where:{id}}));
    assert.equal(row.message,enquiry.message);
    assert.ok(row.createdAt instanceof Date);
    assert.equal(row.notifiedAt,null);
    const receipt = {id:randomUUID(),policyVersion:1,statistics:false,marketing:true,recordedAt:new Date()};
    const record = data => runtime(tx=>saveChoiceReceipt(tx,data));
    assert.equal(await record(receipt),201);
    assert.equal(await record(receipt),200);
    assert.equal(await record({...receipt,marketing:false}),409);
    const changed = { ...receipt, id:randomUUID(),marketing:false };
    assert.equal(await record(changed),201);
    assert.equal(await db.privacyReceipt.count(),2);
    assert.equal(await db.supportRequest.count(),1);
    const privileges = await runtime(tx=>tx.$queryRaw`SELECT has_table_privilege(current_user,'"PrivacyReceipt"','UPDATE') OR has_column_privilege(current_user,'"SupportRequest"','message','UPDATE') AS allowed`);
    assert.equal(privileges[0].allowed,false);
  } finally { await db?.$disconnect(); await socket.stop(); await memory.close(); }
});
