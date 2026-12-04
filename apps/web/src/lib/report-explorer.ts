import {csvCell} from "./support.ts";

export const reportTabs=["activity","allowance","prana","enquiries","newsletter"] as const;
export type ReportTab=typeof reportTabs[number];
export const reportStates:Record<ReportTab,readonly string[]>={
  newsletter:["confirmed","pending","withdrawn"],enquiries:["open","resolved"],prana:["recorded","open","resolved"],allowance:["open","approved","resolved"],
  activity:["QUEUED","RUNNING","SUCCEEDED","FAILED","CANCELLED","UNCERTAIN"],
};
export const renderReportFilters={
  delivery:["failed","accepted","pending"],
  files:["missing-export","missing-master"],
  expiry:["available","expired"],
  publication:["requested","published","withdrawn","restricted"],
} as const;
export type RenderReportFilterName=keyof typeof renderReportFilters;
export type ReportFilter={
  tab:ReportTab;search:string;state:string;from:string;to:string;ascending:boolean;page:number;
  batch:string;parent:string;delivery:string;files:string;expiry:string;publication:string;
};
export const defaultFilters:ReportFilter={
  tab:"newsletter",search:"",state:"",from:"",to:"",ascending:false,page:1,
  batch:"",parent:"",delivery:"",files:"",expiry:"",publication:"",
};
export type ReportRow={id:string;name:string;email:string;status:string;locale:string;detail:string;at:string;customerId?:string;turns?:number};
type ReportPage={total:number;filtered:number;weekly:number;page:number;pages:number};
type Nullable<T>=T|null;

export type RenderReportSource={
  assetId:string;versionId:Nullable<string>;sha256:Nullable<string>;role:string;rights:Nullable<string>;
};
export type RenderReportRow={
  renderId:string;
  status:string;createdAt:string;
  batchAnchor:Nullable<string>;requestId:Nullable<string>;parentRenderId:Nullable<string>;
  parentAssetId:Nullable<string>;parentVersionId:Nullable<string>;parentSha256:Nullable<string>;email:Nullable<string>;scope:Nullable<string>;customerId:Nullable<string>;networkCustomers:Nullable<number>;constructionContactId:Nullable<string>;
  dispatchedAt:Nullable<string>;providerCompletedAt:Nullable<string>;exportReadyAt:Nullable<string>;
  expiresAt:Nullable<string>;durationSeconds:Nullable<number>;failure:Nullable<string>;
  sourceCount:Nullable<number>;originalPrompt:Nullable<string>;refinedPrompt:Nullable<string>;
  effectivePrompt:Nullable<string>;promptVersion:Nullable<string>;
  tool:string;model:Nullable<string>;providerModel:Nullable<string>;provider:Nullable<string>;
  operation:Nullable<string>;ratio:Nullable<string>;resolution:Nullable<string>;outputIndex:Nullable<number>;
  providerJobId:Nullable<string>;units:Nullable<number>;reservationReference:Nullable<string>;reservationState:Nullable<string>;
  reservedMicroUsd:Nullable<number>;settledMicroUsd:Nullable<number>;releasedMicroUsd:Nullable<number>;
  providerChargedUsd:Nullable<string>;providerRefundedUsd:Nullable<string>;currency:Nullable<string>;
  outputAssetId:Nullable<string>;
  masterVersionId:Nullable<string>;masterStatus:string;masterMime:Nullable<string>;masterWidth:Nullable<number>;
  masterHeight:Nullable<number>;masterBytes:Nullable<string>;masterSha256:Nullable<string>;
  masterReadyAt:Nullable<string>;masterTransform:Nullable<string>;providerSha256:Nullable<string>;
  exportVersionId:Nullable<string>;exportStatus:string;exportMime:Nullable<string>;exportWidth:Nullable<number>;
  exportHeight:Nullable<number>;exportBytes:Nullable<string>;exportSha256:Nullable<string>;watermark:Nullable<string>;
  qrVerified:Nullable<string>;qrDestination:Nullable<string>;
  consentReceipt:Nullable<string>;consentVersion:Nullable<string>;consentHash:Nullable<string>;
  consentLocale:Nullable<string>;consentAt:Nullable<string>;briefRevision:Nullable<string>;
  sourceRevision:Nullable<string>;lineageRevision:Nullable<string>;processingScope:Nullable<string>;
  restriction:Nullable<string>;caseId:Nullable<string>;publicationState:Nullable<string>;
  galleryConsentState:Nullable<string>;reviewState:Nullable<string>;removedAt:Nullable<string>;
  linkRevokedAt:Nullable<string>;retentionHoldUntil:Nullable<string>;
  deliveryId:Nullable<string>;deliveryStatus:Nullable<string>;providerMessageId:Nullable<string>;
  deliveryProviderStatus:Nullable<string>;deliveryAttempts:Nullable<number>;deliveryAcceptedAt:Nullable<string>;
  deliveryFirstAttemptAt:Nullable<string>;deliveryLastAttemptAt:Nullable<string>;deliveryRetryAt:Nullable<string>;
  deliveryProviderCheckedAt:Nullable<string>;deliveryError:Nullable<string>;
  browser:Nullable<string>;device:Nullable<string>;network:Nullable<string>;
  sources:RenderReportSource[];
};
export type ReportResult=ReportPage&({kind:"general";rows:ReportRow[]}|{kind:"renders";rows:RenderReportRow[]});
type RenderField=Exclude<keyof RenderReportRow,"renderId"|"sources"|"constructionContactId">;
type DisplayMode="date"|"micros"|"long";
type RenderFieldDefinition=[RenderField,string,string,DisplayMode?];
type RenderGroup=[string,string,RenderFieldDefinition[]];

// The same explicit field order defines the detail panel and the protected CSV.
export const renderReportGroups:RenderGroup[]=[
  ["Identity and lineage","Identitet og opphav",[
    ["batchAnchor","Batch anchor Render ID","Anker-ID for bildegruppen"],["requestId","Request ID","Forespørsels-ID"],
    ["parentRenderId","Parent Render ID","Opphavets bilde-ID"],["parentAssetId","Parent asset","Opphavets fil-ID"],
    ["parentVersionId","Parent version","Opphavets versjon"],["parentSha256","Parent SHA-256","Opphavets SHA-256"],
    ["email","Verified email","Bekreftet e-post"],["customerId","Customer ID","Kunde-ID"],
    ["scope","Admission mode","Tilgangsmodus"],
  ]],
  ["Lifecycle","Livsløp",[
    ["status","Render status","Bildestatus"],["createdAt","Created, Oslo","Opprettet, Oslo","date"],
    ["dispatchedAt","Sent to provider, Oslo","Sendt til leverandør, Oslo","date"],
    ["providerCompletedAt","Provider completion observed, Oslo","Leverandørfullføring observert, Oslo","date"],
    ["exportReadyAt","Export ready, Oslo","Eksport klar, Oslo","date"],["expiresAt","Expires, Oslo","Utløper, Oslo","date"],
    ["durationSeconds","Time to export (seconds)","Tid til eksport (sekunder)"],["failure","Failure or reconciliation","Feil eller avklaring"],
  ]],
  ["Inputs and prompts","Inndata og instruksjoner",[
    ["sourceCount","Source count","Antall kildefiler"],["originalPrompt","Original brief","Opprinnelig beskrivelse","long"],
    ["refinedPrompt","Prāṇa-refined brief","Beskrivelse bearbeidet av Prāṇa","long"],
    ["effectivePrompt","Effective provider prompt","Instruksjon til leverandøren","long"],["promptVersion","Prompt version","Versjon av instruksjonen"],
    ["tool","Tool","Verktøy"],["model","Studio model","Studio-modell"],["providerModel","Provider model","Leverandørmodell"],
    ["provider","Provider","Leverandør"],["operation","Operation","Operasjon"],["ratio","Aspect ratio","Bildeformat"],
    ["resolution","Resolution setting","Oppløsningsvalg"],["outputIndex","Output position","Bilde i gruppen"],
  ]],
  ["Provider and accounting","Leverandør og avregning",[
    ["providerJobId","Provider job ID","Leverandørens jobb-ID"],["units","Output units","Bildeenheter"],
    ["reservationReference","Reservation reference","Reservasjonsreferanse"],["reservationState","Reservation state","Reservasjonsstatus"],
    ["reservedMicroUsd","Reserved","Reservert","micros"],["settledMicroUsd","Settled","Avregnet","micros"],
    ["releasedMicroUsd","Released reservation","Frigitt reservasjon","micros"],
    ["providerChargedUsd","Provider charge (USD)","Leverandørbelastning (USD)"],
    ["providerRefundedUsd","Provider refund (USD)","Leverandørrefusjon (USD)"],["currency","Currency","Valuta"],
  ]],
  ["Private files","Private filer",[
    ["outputAssetId","Output asset","Utdatafil-ID"],["masterVersionId","Clean master version","Ren originalversjon"],
    ["masterStatus","Master status","Originalstatus"],["masterMime","Master MIME","Originalens MIME-type"],
    ["masterWidth","Master width (px)","Originalens bredde (px)"],["masterHeight","Master height (px)","Originalens høyde (px)"],
    ["masterBytes","Master bytes","Originalens byte"],["masterSha256","Master SHA-256","Originalens SHA-256"],
    ["masterReadyAt","Master saved, Oslo","Original lagret, Oslo","date"],
    ["masterTransform","Master transform","Originalens filbehandling"],["providerSha256","Provider image SHA-256","Leverandørbildets SHA-256"],
    ["exportVersionId","Marked export version","Vannmerket eksportversjon"],["exportStatus","Marked export status","Vannmerket eksportstatus"],
    ["exportMime","Export MIME","Eksportens MIME-type"],["exportWidth","Export width (px)","Eksportens bredde (px)"],
    ["exportHeight","Export height (px)","Eksportens høyde (px)"],["exportBytes","Export bytes","Eksportens byte"],
    ["exportSha256","Export SHA-256","Eksportens SHA-256"],["watermark","Watermark transform","Vannmerkeversjon"],
    ["qrVerified","QR verified","QR verifisert"],["qrDestination","QR destination","QR-mål"],
  ]],
  ["Permission and retention","Tillatelse og oppbevaring",[
    ["consentReceipt","Consent receipt","Samtykkekvittering"],["consentVersion","Consent version","Samtykkeversjon"],
    ["consentHash","Declaration SHA-256","Erklæringens SHA-256"],["consentLocale","Consent language","Samtykkespråk"],
    ["consentAt","Consent recorded, Oslo","Samtykke registrert, Oslo","date"],["briefRevision","Brief revision","Beskrivelsesversjon"],
    ["sourceRevision","Source revision","Kildefilversjon"],["lineageRevision","Lineage revision","Opphavsversjon"],
    ["processingScope","Processing scope","Behandlingsomfang"],["restriction","Restriction","Begrensning"],["caseId","Review case ID","Saksreferanse"],
    ["publicationState","Publication state","Publiseringsstatus"],["galleryConsentState","Gallery consent","Gallerisamtykke"],
    ["reviewState","Editorial review","Redaksjonell vurdering"],["removedAt","Storage removed, Oslo","Fjernet fra lager, Oslo","date"],
    ["linkRevokedAt","Links revoked, Oslo","Lenker tilbakekalt, Oslo","date"],
    ["retentionHoldUntil","Storage hold until, Oslo","Bevaringshold til, Oslo","date"],
  ]],
  ["Delivery and session","Levering og økt",[
    ["deliveryId","Delivery ID","Leverings-ID"],["deliveryStatus","Email status","E-poststatus"],
    ["providerMessageId","Mail provider message ID","E-postleverandørens meldings-ID"],
    ["deliveryProviderStatus","Mail provider status","E-postleverandørens status"],
    ["deliveryAttempts","Email attempts","E-postforsøk"],["deliveryAcceptedAt","Provider accepted, Oslo","Akseptert av leverandør, Oslo","date"],
    ["deliveryFirstAttemptAt","First attempt, Oslo","Første forsøk, Oslo","date"],
    ["deliveryLastAttemptAt","Last attempt, Oslo","Siste forsøk, Oslo","date"],["deliveryRetryAt","Next retry, Oslo","Neste forsøk, Oslo","date"],
    ["deliveryProviderCheckedAt","Provider checked, Oslo","Leverandørstatus sjekket, Oslo","date"],
    ["deliveryError","Email failure","E-postfeil"],["browser","Browser family","Nettlesertype"],
    ["device","Device category","Enhetstype"],["network","Masked IP network","Maskert IP-nettverk"],
    ["networkCustomers","Verified addresses on network in last 24h","Bekreftede adresser på nettverket siste døgn"],
  ]],
];
export const renderReportFields=renderReportGroups.flatMap(group=>group[2]);
export const visibleRenderFields:RenderField[]=["status","email","createdAt","tool","deliveryStatus","exportStatus"];
export const selectableRenderFields:RenderField[]=[
  ...visibleRenderFields,"customerId","network","networkCustomers","batchAnchor","requestId","parentRenderId","scope","providerJobId",
  "reservationState","masterStatus","expiresAt","publicationState","restriction",
];

export function parseReportFilter(body:Record<string,unknown>):ReportFilter|null {
  if(typeof body.tab!=="string" || !reportTabs.includes(body.tab as ReportTab))return null;
  const tab=body.tab as ReportTab;
  const {search="",state="",from="",to="",ascending=false,page=1,batch="",parent="",
    delivery="",files="",expiry="",publication=""}=body;
  const date=(s:unknown):s is string=>typeof s==="string" && (!s || (/^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s+"T")));
  const lookup=(v:unknown):v is string=>typeof v==="string" && /^[a-z0-9-]{0,100}$/i.test(v);
  const option=(v:unknown,key:RenderReportFilterName):v is string=>typeof v==="string" && (!v || (renderReportFilters[key] as readonly string[]).includes(v));
  if(typeof search!=="string" || search.length>(tab==="activity"?254:120) || Array.from(search).some(c=>c.charCodeAt(0)<32) || typeof state!=="string" ||
    (state && !reportStates[tab].includes(state)) || !date(from) || !date(to) || (from && to && from>to) ||
    typeof ascending!=="boolean" || typeof page!=="number" || !Number.isSafeInteger(page) || page<1 || page>100000 ||
    !lookup(batch) || !lookup(parent) || !option(delivery,"delivery") || !option(files,"files") || !option(expiry,"expiry") ||
    !option(publication,"publication") || (tab!=="activity" && Boolean(batch||parent||delivery||files||expiry||publication))) return null;
  return {tab,search:search.trim(),state,from,to,ascending,page,batch,parent,delivery,files,expiry,publication};
}

export function reportCsv(report:ReportResult) {
  if(report.kind==="general")return ["reference,name,email,status,language,date,detail,customer_id,turns",
    ...report.rows.map(r=>[r.id,r.name,r.email,r.status,r.locale,r.at,r.detail,r.customerId??"",String(r.turns??"")].map(csvCell).join(","))].join("\r\n");
  const sources=["assetId","versionId","sha256","role","rights"] as const;
  const numbered=["asset_id","version_id","sha256","role","rights_decision"];
  const indexes=[0,1,2];
  const columns=["render_id",...renderReportFields.map(([field])=>field),
    ...indexes.flatMap(i=>numbered.map(key=>"source_"+(i+1)+"_"+key))];
  const lines=report.rows.map(row=>[row.renderId,...renderReportFields.map(([field])=>row[field]),
    ...indexes.flatMap(i=>sources.map(key=>row.sources[i]?.[key]))].map(value=>csvCell(String(value??""))).join(","));
  return [columns.join(","),...lines].join("\r\n");
}
