export type UserRole = 'admin' | 'staff';

export type ReceiptStatus =
  | 'pending'
  | 'received'
  | 'waived_by_admin'
  | 'forfeited_by_admin';

export type PaymentDirection = 'to_lorry' | 'from_company';
export type LorryPaymentStage = 'total_advance' | 'balance';
export type PaymentMode = 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Settings {
  id: number;
  company_name: string;
  company_subtitle: string;
  proprietor_name: string;
  address: string;
  phone_1: string;
  phone_2: string;
  default_commission_pct: number;
  loading_advice_start_no: number;
  commission_bill_start_no: number;
  receipt_overdue_days: number;
  last_backup_at: string | null;
  updated_at: string;
}

export interface Party {
  id: string;
  name: string;
  place: string;
  phone: string;
  address: string;
  gstin: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vehicle {
  id: string;
  vehicle_no: string;
  vehicle_type: string;
  owner_name: string;
  owner_phone: string;
  address: string;
  engine_no: string;
  chassis_no: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Driver {
  id: string;
  name: string;
  place: string;
  dl_no: string;
  phone: string;
  address: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoadingAdvice {
  id: string;
  advice_no: number;
  advice_date: string;
  party_id: string | null;
  ms_name: string;
  place: string;
  vehicle_id: string | null;
  vehicle_no: string;
  from_location: string;
  to_location: string;
  hire_fixed: number;
  weight_vehicle_type: string;
  servicing: number;
  total: number;
  less_advance: number;
  balance_hire: number;
  driver_id: string | null;
  driver_name: string;
  driver_place: string;
  owner_name: string;
  dl_no: string;
  address: string;
  phone: string;
  engine_no: string;
  chassis_no: string;
  remark: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommissionBill {
  id: string;
  bill_no: number;
  bill_date: string;
  loading_advice_id: string | null;
  from_location: string;
  to_location: string;
  truck_no: string;
  ton_vehicle_type: string;
  delivery: string;
  hire: number;
  advance: number;
  balance: number;
  driver_mobile: string;
  commission_pct: number;
  commission_amount: number;
  loading_expense: number;
  total_commission: number;
  entry_receipt_no: string;
  entry_receipt_amount: number;
  deduction: number;
  total_advance: number;
  receipt_status: ReceiptStatus;
  receipt_received_date: string | null;
  receipt_admin_note: string;
  receipt_decided_by: string | null;
  receipt_decided_at: string | null;
  remark: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  payment_date: string;
  direction: PaymentDirection;
  lorry_payment_stage: LorryPaymentStage | null;
  commission_bill_id: string | null;
  loading_advice_id: string | null;
  party_id: string | null;
  party_or_payee_name: string;
  vehicle_no: string;
  amount: number;
  payment_mode: PaymentMode;
  reference_no: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
