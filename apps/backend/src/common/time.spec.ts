import { isLastDayOfMonth, isVotingOpen, monthRange, zonedParts } from './time';

describe('time helpers', () => {
  it('converts UTC instants to IST date and hour', () => {
    // 2026-12-31 20:00 UTC is 2027-01-01 01:30 IST
    expect(zonedParts(new Date('2026-12-31T20:00:00Z'))).toEqual({
      date: '2027-01-01',
      month: '2027-01',
      hour: 1,
    });
  });

  it('detects the last day of a month, including leap years', () => {
    expect(isLastDayOfMonth('2028-02-29')).toBe(true);
    expect(isLastDayOfMonth('2027-02-28')).toBe(true);
    expect(isLastDayOfMonth('2026-12-30')).toBe(false);
  });

  it('builds month ranges', () => {
    expect(monthRange('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });

  it('closes voting at the cutoff hour in IST', () => {
    // 04:00 UTC = 09:30 IST, 05:00 UTC = 10:30 IST
    expect(isVotingOpen('2026-12-06', 10, new Date('2026-12-06T04:00:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-06', 10, new Date('2026-12-06T05:00:00Z'))).toBe(false);
    expect(isVotingOpen('2026-12-07', 10, new Date('2026-12-06T05:00:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-05', 10, new Date('2026-12-06T04:00:00Z'))).toBe(false);
  });
});
