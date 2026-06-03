export const ActivityResult = {
  Abstain: 0,
  Allow: 1,
  Deny: 2,
} as const;
export type ActivityResult = (typeof ActivityResult)[keyof typeof ActivityResult];

export const Activity = {
  SyncUser: 'sync_user',
  FetchBids: 'fetch_bids',
  EnrichUserFPD: 'enrich_user_fpd',
  ReportAnalytics: 'report_analytics',
  AmplifyUserFPD: 'amplify_user_fpd',
  TransmitUserFPD: 'transmit_user_fpd',
  TransmitPreciseGeo: 'transmit_precise_geo',
  TransmitUniqueRequestIds: 'transmit_unique_request_ids',
  TransmitTids: 'transmit_tids',
} as const;
export type Activity = (typeof Activity)[keyof typeof Activity];

type ActivityConfig = Partial<Record<
  'syncUser' | 'fetchBids' | 'enrichUserFPD' | 'reportAnalytics' |
  'amplifyUserFPD' | 'transmitUserFPD' | 'transmitPreciseGeo' |
  'transmitUniqueRequestIds' | 'transmitTids',
  ActivityResult
>>;

const activityToConfigKey: Record<Activity, keyof ActivityConfig> = {
  [Activity.SyncUser]: 'syncUser',
  [Activity.FetchBids]: 'fetchBids',
  [Activity.EnrichUserFPD]: 'enrichUserFPD',
  [Activity.ReportAnalytics]: 'reportAnalytics',
  [Activity.AmplifyUserFPD]: 'amplifyUserFPD',
  [Activity.TransmitUserFPD]: 'transmitUserFPD',
  [Activity.TransmitPreciseGeo]: 'transmitPreciseGeo',
  [Activity.TransmitUniqueRequestIds]: 'transmitUniqueRequestIds',
  [Activity.TransmitTids]: 'transmitTids',
};

export class ActivityControl {
  private readonly config: ActivityConfig;

  constructor(config: ActivityConfig | null) {
    this.config = config ?? {};
  }

  isAllowed(activity: Activity): boolean {
    const key = activityToConfigKey[activity];
    const result = this.config[key];
    if (result === ActivityResult.Deny) return false;
    return true;
  }
}
