export type ReportDashboardData = {
  asOf: string;
  openEnquiries: number;
  activeRenders: number;
  newEnquiries: number;
  newAllowanceRequests: number;
  pranaConversations: number;
  newRenders: number;
  newSubscribers: number;
  completedRenders: number;
  stoppedRenders: number;
  days: {day:string;enquiries:number;renders:number}[];
};
