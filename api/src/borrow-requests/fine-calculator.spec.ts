import { describe, expect, it } from 'vitest';
import { calculateFine } from './fine-calculator.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const due = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
const RATE = 0.5;

describe('calculateFine', () => {
  it('returns 0 for an on-time return', () => {
    const returned = new Date(due.getTime() - 2 * DAY_MS);
    expect(calculateFine(due, returned, RATE)).toBe(0);
  });

  it('returns 0 when returned exactly at the due time', () => {
    expect(calculateFine(due, new Date(due.getTime()), RATE)).toBe(0);
  });

  it('charges the daily rate for each day a book is late', () => {
    const returned = new Date(due.getTime() + 3 * DAY_MS);
    expect(calculateFine(due, returned, RATE)).toBe(1.5);
  });

  it('counts a partly late day as a full day', () => {
    const oneHourLate = new Date(due.getTime() + 60 * 60 * 1000);
    expect(calculateFine(due, oneHourLate, RATE)).toBe(0.5);

    const twoDaysAndABit = new Date(due.getTime() + 2 * DAY_MS + 1000);
    expect(calculateFine(due, twoDaysAndABit, RATE)).toBe(1.5);
  });

  it('rounds the result to two decimal places', () => {
    const returned = new Date(due.getTime() + 3 * DAY_MS);
    expect(calculateFine(due, returned, 0.333)).toBe(1);
  });

  it('rejects a negative rate', () => {
    expect(() => calculateFine(due, due, -1)).toThrow(RangeError);
  });
});
