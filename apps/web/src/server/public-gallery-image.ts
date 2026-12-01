import sharp from "sharp";

type ApprovedImage={key:string;mime:string;size:number};
type BlobRead={statusCode:number;blob:{pathname:string;size:number;contentType:string};stream:ReadableStream<Uint8Array>|null};

export async function galleryDerivative(lookup:()=>Promise<ApprovedImage|null>, read:(key:string)=>Promise<BlobRead|null>) {
  const asset=await lookup();
  if(!asset || !Number.isSafeInteger(asset.size) || asset.size<1 || asset.size>15_000_000) return null;
  const file=await read(asset.key);
  if(!file?.stream || file.statusCode!==200 || file.blob.pathname!==asset.key || file.blob.size!==asset.size || file.blob.contentType!==asset.mime) return null;
  const chunks:Uint8Array[]=[];let size=0;
  const reader=file.stream.getReader();
  try{
    for(;;){
      const part=await reader.read();if(part.done)break;
      size+=part.value.length;
      if(size>asset.size){await reader.cancel();return null;}
      chunks.push(part.value);
    }
  } finally{reader.releaseLock();}
  if(size!==asset.size)return null;
  const picture=sharp(Buffer.concat(chunks),{limitInputPixels:40_000_000,failOn:"error"});
  const meta=await picture.metadata();
  if(asset.mime!=="image/"+meta.format || (meta.pages??1)>1) return null;
  // Public copies carry no EXIF/location/author metadata or original file URL.
  const bytes=await picture.rotate().resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).webp({quality:80}).toBuffer();
  const recheck=await lookup();
  return recheck && recheck.key===asset.key && recheck.size===asset.size && recheck.mime===asset.mime ? bytes : null;
}
