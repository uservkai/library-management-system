const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Fine owed for a book returned after its due date.
 * Every started day late counts as a full day, and an on-time return costs nothing.
 *
 * Pure function: no clock, no database, so the same inputs always give the same fine.
 */
export function calculateFine(dueDate: Date, returnDate: Date, ratePerDay: number): number {
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new RangeError('ratePerDay must be a non-negative number');
  }

  const lateMs = returnDate.getTime() - dueDate.getTime();
  if (Number.isNaN(lateMs)) {
    throw new TypeError('dueDate and returnDate must be valid dates');
  }
  if (lateMs <= 0) {
    return 0;
  }

  const daysLate = Math.ceil(lateMs / MS_PER_DAY);
  return Math.round(daysLate * ratePerDay * 100) / 100; // currency, 2 decimals
}
