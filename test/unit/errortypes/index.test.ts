import {
  Severity,
  ErrorCode,
  WarningCode,
  Timeout,
  TmaxTimeout,
  BadInput,
  BlockedApp,
  AccountDisabled,
  AcctRequired,
  BadServerResponse,
  FailedToRequestBids,
  BidderTemporarilyDisabled,
  BidderThrottled,
  MalformedAcct,
  Warning,
  FailedToUnmarshal,
  FailedToMarshal,
  DebugWarning,
  InvalidImpFirstPartyData,
  AggregateError,
  isWarning,
  containsFatalError,
  fatalOnly,
  warningOnly,
  readCode,
} from '../../../src/errortypes/index';

describe('errortypes', () => {
  describe('Timeout', () => {
    it('has fatal severity and correct code', () => {
      const err = new Timeout('timed out');
      expect(err.message).toBe('timed out');
      expect(err.code()).toBe(ErrorCode.Timeout);
      expect(err.severity()).toBe(Severity.Fatal);
    });
  });

  describe('TmaxTimeout', () => {
    it('has fatal severity and TmaxTimeout code', () => {
      const err = new TmaxTimeout('tmax exceeded');
      expect(err.code()).toBe(ErrorCode.TmaxTimeout);
      expect(err.severity()).toBe(Severity.Fatal);
    });
  });

  describe('BadInput', () => {
    it('has fatal severity and BadInput code', () => {
      const err = new BadInput('bad input');
      expect(err.code()).toBe(ErrorCode.BadInput);
      expect(err.severity()).toBe(Severity.Fatal);
    });
  });

  describe('BidderTemporarilyDisabled', () => {
    it('has warning severity', () => {
      const err = new BidderTemporarilyDisabled('deprecated');
      expect(err.severity()).toBe(Severity.Warning);
    });
  });

  describe('Warning', () => {
    it('carries a custom warning code', () => {
      const err = new Warning('msg', WarningCode.InvalidPrivacyConsent);
      expect(err.code()).toBe(WarningCode.InvalidPrivacyConsent);
      expect(err.severity()).toBe(Severity.Warning);
    });
  });

  describe('AggregateError', () => {
    it('formats message with error count', () => {
      const agg = new AggregateError('batch', [new BadInput('e1'), new BadInput('e2')]);
      expect(agg.message).toContain('2 errors');
      expect(agg.message).toContain('e1');
      expect(agg.message).toContain('e2');
    });

    it('returns empty string for no errors', () => {
      const agg = new AggregateError('empty', []);
      expect(agg.message).toBe('');
    });
  });

  describe('isWarning', () => {
    it('returns true for Warning instances', () => {
      expect(isWarning(new Warning('w', WarningCode.InvalidPrivacyConsent))).toBe(true);
    });

    it('returns false for fatal errors', () => {
      expect(isWarning(new BadInput('e'))).toBe(false);
    });

    it('returns false for plain Error', () => {
      expect(isWarning(new Error('plain'))).toBe(false);
    });
  });

  describe('containsFatalError', () => {
    it('returns true when list contains a fatal error', () => {
      expect(containsFatalError([new Warning('w', 10001), new BadInput('e')])).toBe(true);
    });

    it('returns false for only warnings', () => {
      expect(containsFatalError([new Warning('w', 10001)])).toBe(false);
    });
  });

  describe('fatalOnly', () => {
    it('filters out warnings', () => {
      const errs = [new BadInput('fatal'), new Warning('w', 10001)];
      expect(fatalOnly(errs)).toHaveLength(1);
      expect(fatalOnly(errs)[0]).toBeInstanceOf(BadInput);
    });
  });

  describe('warningOnly', () => {
    it('filters out fatals', () => {
      const errs = [new BadInput('fatal'), new Warning('w', 10001)];
      expect(warningOnly(errs)).toHaveLength(1);
      expect(warningOnly(errs)[0]).toBeInstanceOf(Warning);
    });
  });

  describe('readCode', () => {
    it('returns the error code for typed errors', () => {
      expect(readCode(new Timeout('t'))).toBe(ErrorCode.Timeout);
    });

    it('returns UnknownErrorCode for plain errors', () => {
      expect(readCode(new Error('plain'))).toBe(ErrorCode.Unknown);
    });
  });

  it('exports all error classes without throwing', () => {
    expect(new BlockedApp('b')).toBeInstanceOf(Error);
    expect(new AccountDisabled('a')).toBeInstanceOf(Error);
    expect(new AcctRequired('a')).toBeInstanceOf(Error);
    expect(new BadServerResponse('b')).toBeInstanceOf(Error);
    expect(new FailedToRequestBids('f')).toBeInstanceOf(Error);
    expect(new BidderThrottled('t')).toBeInstanceOf(Error);
    expect(new MalformedAcct('m')).toBeInstanceOf(Error);
    expect(new FailedToUnmarshal('f')).toBeInstanceOf(Error);
    expect(new FailedToMarshal('f')).toBeInstanceOf(Error);
    expect(new DebugWarning('d', 10001)).toBeInstanceOf(Error);
    expect(new InvalidImpFirstPartyData('i')).toBeInstanceOf(Error);
  });
});
