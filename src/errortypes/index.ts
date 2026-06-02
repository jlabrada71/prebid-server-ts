export const Severity = {
  Unknown: 0,
  Fatal: 1,
  Warning: 2,
} as const;
export type Severity = (typeof Severity)[keyof typeof Severity];

export const ErrorCode = {
  Unknown: 999,
  Timeout: 1,
  BadInput: 2,
  BlockedApp: 3,
  BadServerResponse: 4,
  FailedToRequestBids: 5,
  BidderTemporarilyDisabled: 6,
  AccountDisabled: 7,
  AcctRequired: 8,
  NoConversionRate: 9,
  MalformedAcct: 10,
  ModuleRejection: 11,
  TmaxTimeout: 12,
  FailedToMarshal: 13,
  FailedToUnmarshal: 14,
  InvalidImpFirstPartyData: 15,
  BidderTemporarilyThrottled: 16,
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const WarningCode = {
  Unknown: 10999,
  InvalidPrivacyConsent: 10001,
  AccountLevelDebugDisabled: 10002,
  BidderLevelDebugDisabled: 10003,
  DisabledCurrencyConversion: 10004,
  AlternateBidderCode: 10005,
  MultiBid: 10006,
  AdServerTargeting: 10007,
  BidAdjustment: 10008,
  FloorBidRejection: 10009,
  InvalidBidResponseDSA: 10010,
  SecCookieDeprecationLen: 10011,
  SecBrowsingTopics: 10012,
  InvalidUserEIDs: 10013,
  InvalidUserUIDs: 10014,
  TooLongTargetingPrefix: 10015,
  TooShortTargetingPrefix: 10016,
  BidderBlockedByPrivacySettings: 10017,
} as const;
export type WarningCode = (typeof WarningCode)[keyof typeof WarningCode];

interface PbsErrorMethods {
  code(): number;
  severity(): Severity;
}

export class Timeout extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'Timeout'; }
  code() { return ErrorCode.Timeout; }
  severity() { return Severity.Fatal; }
}

export class TmaxTimeout extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'TmaxTimeout'; }
  code() { return ErrorCode.TmaxTimeout; }
  severity() { return Severity.Fatal; }
}

export class BadInput extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'BadInput'; }
  code() { return ErrorCode.BadInput; }
  severity() { return Severity.Fatal; }
}

export class BlockedApp extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'BlockedApp'; }
  code() { return ErrorCode.BlockedApp; }
  severity() { return Severity.Fatal; }
}

export class AccountDisabled extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'AccountDisabled'; }
  code() { return ErrorCode.AccountDisabled; }
  severity() { return Severity.Fatal; }
}

export class AcctRequired extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'AcctRequired'; }
  code() { return ErrorCode.AcctRequired; }
  severity() { return Severity.Fatal; }
}

export class BadServerResponse extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'BadServerResponse'; }
  code() { return ErrorCode.BadServerResponse; }
  severity() { return Severity.Fatal; }
}

export class FailedToRequestBids extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'FailedToRequestBids'; }
  code() { return ErrorCode.FailedToRequestBids; }
  severity() { return Severity.Fatal; }
}

export class BidderTemporarilyDisabled extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'BidderTemporarilyDisabled'; }
  code() { return ErrorCode.BidderTemporarilyDisabled; }
  severity() { return Severity.Warning; }
}

export class BidderThrottled extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'BidderThrottled'; }
  code() { return ErrorCode.BidderTemporarilyThrottled; }
  severity() { return Severity.Warning; }
}

export class MalformedAcct extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'MalformedAcct'; }
  code() { return ErrorCode.MalformedAcct; }
  severity() { return Severity.Fatal; }
}

export class Warning extends Error implements PbsErrorMethods {
  readonly warningCode: number;
  constructor(message: string, warningCode: number) {
    super(message);
    this.name = 'Warning';
    this.warningCode = warningCode;
  }
  code() { return this.warningCode; }
  severity() { return Severity.Warning; }
}

export class FailedToUnmarshal extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'FailedToUnmarshal'; }
  code() { return ErrorCode.FailedToUnmarshal; }
  severity() { return Severity.Fatal; }
}

export class FailedToMarshal extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'FailedToMarshal'; }
  code() { return ErrorCode.FailedToMarshal; }
  severity() { return Severity.Fatal; }
}

export class DebugWarning extends Error implements PbsErrorMethods {
  readonly warningCode: number;
  constructor(message: string, warningCode: number) {
    super(message);
    this.name = 'DebugWarning';
    this.warningCode = warningCode;
  }
  code() { return this.warningCode; }
  severity() { return Severity.Warning; }
}

export class InvalidImpFirstPartyData extends Error implements PbsErrorMethods {
  constructor(message: string) { super(message); this.name = 'InvalidImpFirstPartyData'; }
  code() { return ErrorCode.InvalidImpFirstPartyData; }
  severity() { return Severity.Fatal; }
}

export class AggregateError extends Error {
  readonly errors: Error[];
  constructor(label: string, errors: Error[]) {
    if (errors.length === 0) {
      super('');
    } else {
      const count = errors.length === 1 ? '1 error' : `${errors.length} errors`;
      const lines = errors.map((e, i) => `  ${i + 1}: ${e.message}`).join('\n');
      super(`${label} (${count}):\n${lines}\n`);
    }
    this.name = 'AggregateError';
    this.errors = errors;
  }
}

function hasPbsMethods(err: unknown): err is PbsErrorMethods {
  return typeof err === 'object' && err !== null && 'code' in err && 'severity' in err;
}

export function isWarning(err: unknown): boolean {
  return hasPbsMethods(err) && err.severity() === Severity.Warning;
}

export function containsFatalError(errs: Error[]): boolean {
  return errs.some((e) => !isWarning(e));
}

export function fatalOnly(errs: Error[]): Error[] {
  return errs.filter((e) => !isWarning(e));
}

export function warningOnly(errs: Error[]): Error[] {
  return errs.filter((e) => isWarning(e));
}

export function readCode(err: unknown): number {
  if (hasPbsMethods(err)) return err.code();
  return ErrorCode.Unknown;
}
