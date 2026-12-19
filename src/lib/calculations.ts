export interface LoadingAdviceCalcInput {
  hireFixed: number;
  servicing: number;
  lessAdvance: number;
}

export interface LoadingAdviceCalcResult {
  total: number;
  balanceHire: number;
}

export interface CommissionBillCalcInput {
  hire: number;
  advance: number;
  commissionPct: number;
  loadingExpense: number;
  entryReceiptAmount: number;
}

export interface CommissionBillCalcResult {
  balance: number;
  commission: number;
  total: number;
  deduction: number;
  totalAdvance: number;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLoadingAdvice(
  input: LoadingAdviceCalcInput
): LoadingAdviceCalcResult {
  const hireFixed = Number(input.hireFixed) || 0;
  const servicing = Number(input.servicing) || 0;
  const lessAdvance = Number(input.lessAdvance) || 0;

  const total = round2(hireFixed + servicing);
  const balanceHire = round2(total - lessAdvance);

  return { total, balanceHire };
}

export function calculateCommissionBill(
  input: CommissionBillCalcInput
): CommissionBillCalcResult {
  const hire = Number(input.hire) || 0;
  const advance = Number(input.advance) || 0;
  const commissionPct = Number(input.commissionPct) || 0;
  const loadingExpense = Number(input.loadingExpense) || 0;
  const entryReceiptAmount = Number(input.entryReceiptAmount) || 0;

  const balance = round2(hire - advance);
  const commission = round2((hire * commissionPct) / 100);
  const total = round2(commission + loadingExpense);
  const deduction = round2(total - entryReceiptAmount);
  const totalAdvance = round2(advance - deduction);

  return {
    balance,
    commission,
    total,
    deduction,
    totalAdvance,
  };
}

/**
 * Returns the number of whole calendar days elapsed between billDate (YYYY-MM-DD)
 * and referenceDate (defaults to today).
 */
export function daysSinceDate(
  dateStr: string,
  referenceDate: Date = new Date()
): number {
  if (!dateStr) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const start = Date.UTC(y, m - 1, d);
  const end = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

export function isReceiptOverdue(
  billDate: string,
  receiptStatus: string,
  overdueDays: number = 5,
  referenceDate: Date = new Date()
): boolean {
  if (receiptStatus !== 'pending') return false;
  return daysSinceDate(billDate, referenceDate) > overdueDays;
}

export function isBackupOverdue(
  lastBackupIso: string | null,
  overdueDays: number = 7,
  referenceDate: Date = new Date()
): boolean {
  if (!lastBackupIso) return true;
  const last = new Date(lastBackupIso);
  if (Number.isNaN(last.getTime())) return true;
  const diffMs = referenceDate.getTime() - last.getTime();
  return diffMs >= overdueDays * 24 * 60 * 60 * 1000;
}

export function formatINR(amount: number): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}
