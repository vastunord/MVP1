import Image from "next/image";
import { connection } from "next/server";
import { readServerConfig } from "@/server/config";
import { createDatabase } from "@/server/db";
import { publishedCards } from "@/server/published-renders";

export async function PublishedRenders({en}:{en:boolean}){
  await connection();
  let db:ReturnType<typeof createDatabase>|undefined;
  let cards:Awaited<ReturnType<typeof publishedCards>>|null;
  try{
    if(!readServerConfig().uploadsEnabled)return null;
    db=createDatabase();
    cards=await publishedCards(db,en);
  }catch{cards=null;}
  finally{await db?.$disconnect();}
  if(cards===null)return <p role="status">{en?"Community images are temporarily unavailable.":"Brukernes bilder er midlertidig utilgjengelige."}</p>;
  if(!cards.length)return null;
  return <section className="vn-published-renders"><h2>{en?"Shared by the community":"Delt av brukerne"}</h2>
      <div>{cards.map(({id,caption})=><figure key={id}>
        <Image unoptimized src={"/api/gallery/published/"+encodeURIComponent(id)} alt={caption || (en?"Published room visualization":"Publisert romvisualisering")} width={540} height={420}/>
        {caption && <figcaption>{caption}</figcaption>}
      </figure>)}</div></section>;
}
