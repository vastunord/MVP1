export type ReportDashboardData = {
  asOf: string;
  openEnquiries: number;
  activeRenders: number;
  newEnquiries: number;
  newRenders: number;
  newSubscribers: number;
  completedRenders: number;
  stoppedRenders: number;
  days: {day:string;enquiries:number;renders:number}[];
};
