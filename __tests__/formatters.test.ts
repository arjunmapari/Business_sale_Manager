import {
  formatCurrency,
  formatDisplayDate,
  formatFileSize,
  formatShortDate,
  getDaysInMonth,
  getInitials,
  getMonthName,
  getTodayISO,
  getYesterdayISO,
  parseISODate,
} from '../src/utils/formatters';

describe('formatters', () => {
  test('formats currency with symbol and grouping', () => {
    expect(formatCurrency(1500, '₹')).toBe('₹1,500');
    expect(formatCurrency(125000.5, '₹')).toBe('₹1,25,000.50');
    expect(formatCurrency(-500, '$')).toBe('-$500');
  });

  test('formats ISO dates and relative Today/Yesterday labels', () => {
    const today = getTodayISO();
    const yesterday = getYesterdayISO();
    expect(formatDisplayDate(today)).toContain('Today');
    expect(formatDisplayDate(yesterday)).toContain('Yesterday');
    expect(formatShortDate('2026-12-04')).toBe('04 Dec 2026');
  });

  test('parses dates and month metadata correctly', () => {
    expect(parseISODate('2026-02-14')).toEqual({
      year: 2026,
      month: 2,
      day: 14,
    });
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(getMonthName(1)).toBe('January');
    expect(getMonthName(12, true)).toBe('Dec');
  });

  test('formats initials and file sizes', () => {
    expect(getInitials('Ramesh Agarwal')).toBe('RA');
    expect(getInitials('Laxmi')).toBe('LA');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
  });
});
