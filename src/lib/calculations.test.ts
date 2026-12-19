import { describe, expect, it } from 'vitest';
import {
  calculateCommissionBill,
  calculateLoadingAdvice,
  daysSinceDate,
  isBackupOverdue,
  isReceiptOverdue,
} from './calculations';

describe('calculateCommissionBill', () => {
  it('matches the exact Sri Yoga Transport test case (hire 10000, advance 9000, loading 100, entry 50, 6%)', () => {
    const result = calculateCommissionBill({
      hire: 10000,
      advance: 9000,
      commissionPct: 6,
      loadingExpense: 100,
      entryReceiptAmount: 50,
    });

    expect(result.balance).toBe(1000);
    expect(result.commission).toBe(600);
    expect(result.total).toBe(700);
    expect(result.deduction).toBe(650);
    expect(result.totalAdvance).toBe(8350);
  });

  it('handles zero advance and zero entry receipt', () => {
    const result = calculateCommissionBill({
      hire: 5000,
      advance: 0,
      commissionPct: 6,
      loadingExpense: 0,
      entryReceiptAmount: 0,
    });

    expect(result.balance).toBe(5000);
    expect(result.commission).toBe(300);
    expect(result.total).toBe(300);
    expect(result.deduction).toBe(300);
    expect(result.totalAdvance).toBe(-300);
  });

  it('handles custom commission percentage and decimal rounding', () => {
    const result = calculateCommissionBill({
      hire: 12345,
      advance: 10000,
      commissionPct: 7.5,
      loadingExpense: 150,
      entryReceiptAmount: 75,
    });

    expect(result.balance).toBe(2345);
    expect(result.commission).toBe(925.88);
    expect(result.total).toBe(1075.88);
    expect(result.deduction).toBe(1000.88);
    expect(result.totalAdvance).toBe(8999.12);
  });
});

describe('calculateLoadingAdvice', () => {
  it('computes total and balanceHire accurately', () => {
    const result = calculateLoadingAdvice({
      hireFixed: 5000,
      servicing: 250,
      lessAdvance: 3000,
    });

    expect(result.total).toBe(5250);
    expect(result.balanceHire).toBe(2250);
  });

  it('handles zero servicing and zero advance', () => {
    const result = calculateLoadingAdvice({
      hireFixed: 5000,
      servicing: 0,
      lessAdvance: 0,
    });

    expect(result.total).toBe(5000);
    expect(result.balanceHire).toBe(5000);
  });
});

describe('receipt & backup overdue helpers', () => {
  it('flags pending receipts strictly after 5 days', () => {
    const ref = new Date(2026, 11, 17); // Dec 17, 2026
    expect(daysSinceDate('2026-12-12', ref)).toBe(5);
    expect(isReceiptOverdue('2026-12-12', 'pending', 5, ref)).toBe(false);
    expect(isReceiptOverdue('2026-12-11', 'pending', 5, ref)).toBe(true);
    expect(isReceiptOverdue('2026-12-10', 'received', 5, ref)).toBe(false);
    expect(isReceiptOverdue('2026-12-10', 'waived_by_admin', 5, ref)).toBe(false);
  });

  it('flags backup overdue when null or >= 7 days old', () => {
    const ref = new Date('2026-12-17T10:00:00Z');
    expect(isBackupOverdue(null, 7, ref)).toBe(true);
    expect(isBackupOverdue('2026-12-10T09:59:59Z', 7, ref)).toBe(true);
    expect(isBackupOverdue('2026-12-11T10:00:00Z', 7, ref)).toBe(false);
  });
});
