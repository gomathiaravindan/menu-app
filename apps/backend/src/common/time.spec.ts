import { MealType } from '../entities/menu.entity';
import { addDays, closingText, formatTime, isLastDayOfMonth, isWeekend, isVotingOpen, monthRange, parseTime, zonedParts } from './time';

describe('time helpers', () => {
  it('converts UTC instants to IST date and time', () => {
    // 2026-12-31 20:00 UTC is 2027-01-01 01:30 IST
    expect(zonedParts(new Date('2026-12-31T20:00:00Z'))).toEqual({
      date: '2027-01-01',
      month: '2027-01',
      time: '01:30',
    });
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('detects the last day of a month, including leap years', () => {
    expect(isLastDayOfMonth('2028-02-29')).toBe(true);
    expect(isLastDayOfMonth('2027-02-28')).toBe(true);
    expect(isLastDayOfMonth('2026-12-30')).toBe(false);
  });

  it('detects Saturdays and Sundays as weekends', () => {
    expect(isWeekend('2026-12-19')).toBe(true);
    expect(isWeekend('2026-12-20')).toBe(true);
    expect(isWeekend('2026-12-14')).toBe(false);
    expect(isWeekend('2026-12-18')).toBe(false);
  });

  it('builds month ranges', () => {
    expect(monthRange('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });

  it('parses and formats times', () => {
    expect(parseTime('18:05', '00:00')).toBe('18:05');
    expect(parseTime('9:00', '00:00')).toBe('09:00');
    expect(parseTime('25:00', '22:00')).toBe('22:00');
    expect(parseTime(undefined, '22:00')).toBe('22:00');
    expect(formatTime('22:00')).toBe('10:00 PM');
    expect(formatTime('18:05')).toBe('6:05 PM');
    expect(formatTime('00:30')).toBe('12:30 AM');
  });

  const cutoffs = { evening: '22:00', dinner: '18:00' };

  it("closes breakfast and lunch at 10 PM IST the night before the menu's day", () => {
    // 16:00 UTC = 21:30 IST on the 6th, 16:30 UTC = 22:00 IST
    expect(isVotingOpen('2026-12-07', MealType.Breakfast, cutoffs, new Date('2026-12-06T16:00:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-07', MealType.Breakfast, cutoffs, new Date('2026-12-06T16:30:00Z'))).toBe(false);
    expect(isVotingOpen('2026-12-08', MealType.Lunch, cutoffs, new Date('2026-12-06T16:30:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-06', MealType.Lunch, cutoffs, new Date('2026-12-06T04:00:00Z'))).toBe(false);
  });

  it('keeps dinner open until 6 PM IST on its own day', () => {
    // 17:30 UTC on the 6th = 23:00 IST; 12:29 UTC = 17:59 IST; 12:30 UTC = 18:00 IST
    expect(isVotingOpen('2026-12-07', MealType.Dinner, cutoffs, new Date('2026-12-06T17:30:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-07', MealType.Dinner, cutoffs, new Date('2026-12-07T12:29:00Z'))).toBe(true);
    expect(isVotingOpen('2026-12-07', MealType.Dinner, cutoffs, new Date('2026-12-07T12:30:00Z'))).toBe(false);
    expect(isVotingOpen('2026-12-06', MealType.Dinner, cutoffs, new Date('2026-12-07T04:00:00Z'))).toBe(false);
  });

  it('describes when each meal closes', () => {
    expect(closingText(MealType.Breakfast, cutoffs)).toBe('10:00 PM the night before');
    expect(closingText(MealType.Dinner, cutoffs)).toBe('6:00 PM on the day');
  });
});
