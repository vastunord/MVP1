export const reportTabs=["newsletter","enquiries","prana","activity","transactions"] as const;
export type ReportTab=typeof reportTabs[number];
export const reportStates:Record<ReportTab,readonly string[]>={
  newsletter:["confirmed","pending","withdrawn"],enquiries:["open","resolved"],prana:["open","resolved"],
  activity:["QUEUED","RUNNING","SUCCEEDED","FAILED","CANCELLED"],transactions:["PAID","PENDING","FAILED","REFUNDED","PARTIAL_REFUND"],
};
export type ReportFilter={tab:ReportTab;search:string;state:string;from:string;to:string;ascending:boolean;page:number};
export const defaultFilters:ReportFilter={tab:"newsletter",search:"",state:"",from:"",to:"",ascending:false,page:1};
export type ReportRow={id:string;name:string;email:string;status:string;locale:string;detail:string;at:string};
export type ReportResult={total:number;filtered:number;weekly:number;page:number;pages:number;rows:ReportRow[]};
export function parseReportFilter(body:Record<string,unknown>):ReportFilter|null {
  if(typeof body.tab!=="string" || !reportTabs.includes(body.tab as ReportTab))return null;
  const tab=body.tab as ReportTab;
  const {search="",state="",from="",to="",ascending=false,page=1}=body;
  const date=(s:unknown):s is string=>typeof s==="string" && (!s || (/^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s+"T")));
  if(typeof search!=="string" || search.length>120 || Array.from(search).some(c=>c.charCodeAt(0)<32) || typeof state!=="string" ||
    (state && !reportStates[tab].includes(state)) || !date(from) || !date(to) || (from && to && from>to) ||
    typeof ascending!=="boolean" || typeof page!=="number" || !Number.isSafeInteger(page) || page<1 || page>100000) return null;
  return {tab,search:search.trim(),state,from,to,ascending,page};
}
