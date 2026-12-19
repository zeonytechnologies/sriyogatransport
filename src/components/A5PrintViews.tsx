import React from 'react';
import type { CommissionBill, LoadingAdvice, Settings } from '../types/database';
import { formatINR } from '../lib/calculations';
import logoImg from '../assets/logo.png';

function formatPrintDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function PrintHeader({ settings }: { settings: Settings | null }) {
  const company = settings?.company_name || 'SRI YOGA TRANSPORT';
  const subtitle =
    settings?.company_subtitle || 'Transport Contractors & Commission Agent';
  const proprietor = settings?.proprietor_name || 'R.Logesh';
  const address =
    settings?.address ||
    'No.25B-A4, Cherry Bakery Upstair, Brindavan Nagar, Gopi Garden Circle, Bagalur Road, Hosur - 635109';
  const phone1 = settings?.phone_1 || '97505 38838';
  const phone2 = settings?.phone_2 || '93451 38838';

  return (
    <div className="border-b-2 border-navy-900 pb-1.5 mb-2">
      <div className="flex justify-between items-start text-[10px] font-semibold text-navy-900">
        <div>
          <div className="font-bold">{proprietor}</div>
          <div>Proprietor</div>
        </div>
        <div className="text-right">
          <div>Cell : {phone1}</div>
          <div className="pl-7">{phone2}</div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 mt-0.5">
        <img
          src={logoImg}
          alt="Sri Yoga Transport"
          className="h-11 w-auto object-contain shrink-0"
        />
        <div className="text-center">
          <div className="text-[18px] font-extrabold tracking-wide text-navy-900 leading-tight">
            {company}
          </div>
          <div className="text-[11px] font-semibold text-navy-900">
            {subtitle}
          </div>
        </div>
      </div>
      <div className="text-center mt-0.5">
        <div className="text-[9.5px] text-slate-800 leading-snug max-w-[92%] mx-auto">
          {address}
        </div>
      </div>
    </div>
  );
}

export const LoadingAdviceA5Print: React.FC<{
  advice: LoadingAdvice;
  settings: Settings | null;
  compact?: boolean;
}> = ({ advice, settings, compact = false }) => {
  return (
    <div
      className={`w-full mx-auto bg-white text-black font-sans ${
        compact
          ? 'max-w-[196mm] px-3 py-1.5 text-[10px] leading-tight'
          : 'max-w-[138mm] p-2 text-[11px] leading-snug'
      }`}
    >
      <PrintHeader settings={settings} />

      <div className="flex items-center justify-between mb-2">
        <div className="flex items-baseline gap-2">
          <span className="font-bold">No.</span>
          <span className="text-[15px] font-extrabold text-red-700">
            {advice.advice_no}
          </span>
        </div>
        <div className="border border-navy-900 px-3 py-0.5 font-extrabold text-[12px] tracking-wider uppercase">
          LOADING ADVICE
        </div>
        <div className="flex items-baseline gap-1">
          <span className="font-semibold">Date :</span>
          <span className="border-b border-dotted border-black min-w-[75px] text-center font-semibold">
            {formatPrintDate(advice.advice_date)}
          </span>
        </div>
      </div>

      <div className="mb-2">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold">M/s.</span>
          <span className="border-b border-black flex-1 font-bold px-1">
            {advice.ms_name}
            {advice.place ? ` — ${advice.place}` : ''}
          </span>
        </div>
      </div>

      <div className="mb-1.5 text-[10.5px]">
        <div className="font-semibold">Dear Sir,</div>
        <div className="pl-6">
          As per your telephonic Conversation, We are supplying the
        </div>
      </div>

      <div className="space-y-1.5 text-[11px]">
        <div className="flex items-baseline">
          <span className="w-[125px] font-semibold">Vehicle No.</span>
          <span className="mr-1">:</span>
          <span className="border-b border-black flex-1 font-bold uppercase px-1">
            {advice.vehicle_no}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">From</span>
          <span className="mr-1">:</span>
          <span className="border-b border-black flex-1 font-semibold px-1">
            {advice.from_location}
          </span>
          <span className="font-semibold">To :</span>
          <span className="border-b border-black flex-1 font-semibold px-1">
            {advice.to_location}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">Vehicle hire Fixed</span>
          <span>: Rs</span>
          <span className="border-b border-black w-[110px] font-bold px-1">
            {formatINR(advice.hire_fixed)}
          </span>
          <span className="font-semibold">Weight:</span>
          <span className="border-b border-black flex-1 font-semibold px-1">
            {advice.weight_vehicle_type}
          </span>
        </div>

        <div className="flex items-baseline">
          <span className="w-[125px] font-semibold">Servicing</span>
          <span>: Rs</span>
          <span className="border-b border-black flex-1 font-semibold px-1">
            {advice.servicing ? formatINR(advice.servicing) : ''}
          </span>
        </div>

        <div className="flex items-baseline">
          <span className="w-[125px] font-semibold">Total</span>
          <span>: Rs</span>
          <span className="border-b border-black flex-1 font-bold px-1">
            {formatINR(advice.total)}
          </span>
        </div>

        <div className="flex items-baseline">
          <span className="w-[125px] font-semibold">Less Advance</span>
          <span>: Rs</span>
          <span className="border-b border-black flex-1 font-semibold px-1">
            {advice.less_advance ? formatINR(advice.less_advance) : ''}
          </span>
        </div>

        <div className="flex items-baseline">
          <span className="w-[125px] font-semibold">Balance Hire</span>
          <span>: Rs</span>
          <span className="border-b border-black flex-1 font-bold px-1">
            {formatINR(advice.balance_hire)}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">Driver&apos;s Name</span>
          <span>:</span>
          <span className="border-b border-black flex-1 px-1">
            {advice.driver_name}
          </span>
          <span className="font-semibold">at</span>
          <span className="border-b border-black w-[110px] px-1">
            {advice.driver_place}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">Owner Name</span>
          <span>:</span>
          <span className="border-b border-black flex-1 px-1">
            {advice.owner_name}
          </span>
          <span className="font-semibold">Dl.No.</span>
          <span className="border-b border-black w-[125px] px-1">
            {advice.dl_no}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">Address</span>
          <span>:</span>
          <span className="border-b border-black flex-1 px-1">
            {advice.address}
          </span>
          <span className="font-semibold">Ph No.</span>
          <span className="border-b border-black w-[125px] px-1 font-semibold">
            {advice.phone}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="w-[125px] font-semibold">Engine No</span>
          <span>:</span>
          <span className="border-b border-black flex-1 px-1">
            {advice.engine_no}
          </span>
          <span className="font-semibold">Chasis No.</span>
          <span className="border-b border-black w-[125px] px-1">
            {advice.chassis_no}
          </span>
        </div>
      </div>

      <div className="mt-5 mb-2 flex justify-between items-end text-[11px] font-bold">
        <div>Signature of the Owner/Driver</div>
        <div className="text-right">For : SRI YOGA TRANSPORT</div>
      </div>

      <div className="border border-navy-900 p-2 text-[9.5px] leading-snug">
        <div>
          Note : Please Checkup all the relative documents of the Lorry / Van for
          Your Self satisfaction before loading, if not satisfied kindly return
          back to us.
        </div>
        <div className="text-right font-bold mt-4 text-[10.5px]">
          Driver / Owner Signature
        </div>
      </div>
    </div>
  );
};

export const CommissionBillA5Print: React.FC<{
  bill: CommissionBill;
  settings: Settings | null;
  compact?: boolean;
}> = ({ bill, settings, compact = false }) => {
  return (
    <div
      className={`w-full mx-auto bg-white text-black font-sans ${
        compact
          ? 'max-w-[196mm] px-3 py-1.5 text-[10.5px] leading-tight'
          : 'max-w-[138mm] p-2 text-[11px] leading-snug'
      }`}
    >
      <PrintHeader settings={settings} />

      <div className="border border-navy-900">
        {/* Top section: Bill No, Date, From, To & Tamil Notice */}
        <div className="p-2 border-b border-navy-900">
          <div className="text-center font-bold text-[12px] tracking-wide mb-1">
            COMMISSION BILL
          </div>
          <div className="flex justify-between items-center mb-1">
            <div className="flex items-baseline gap-3">
              <span className="text-[15px] font-extrabold text-red-700">
                {bill.bill_no}
              </span>
              <span className="font-semibold">No.</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-semibold">Date :</span>
              <span className="font-bold min-w-[80px]">
                {formatPrintDate(bill.bill_date)}
              </span>
            </div>
          </div>

          <div className="flex justify-between items-baseline mb-2">
            <div className="flex-1">
              <span className="font-semibold">From : </span>
              <span className="font-bold">{bill.from_location}</span>
            </div>
            <div className="flex-1 text-right">
              <span className="font-semibold">To : </span>
              <span className="font-bold">{bill.to_location}</span>
            </div>
          </div>

          <div className="border border-navy-900 px-2 py-1 text-center font-bold text-[11.5px] leading-relaxed mx-3">
            <div>ரிசீவ்டு ஐந்து நாட்களுக்குள்</div>
            <div>வரவில்லை எனில் பாக்கி கிடைக்காது.</div>
          </div>
        </div>

        {/* Middle section: Hire/Advance/Balance & Truck/Ton/Delivery */}
        <div className="grid grid-cols-2 border-b border-navy-900 p-2 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-semibold">Hire :</span>
              <span className="font-bold">{formatINR(bill.hire)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold">Advance :</span>
              <span className="font-bold">{formatINR(bill.advance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold">Balance :</span>
              <span className="font-bold">{formatINR(bill.balance)}</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex gap-1">
              <span className="font-semibold whitespace-nowrap">Truck No. :</span>
              <span className="font-bold uppercase">{bill.truck_no}</span>
            </div>
            <div className="flex gap-1">
              <span className="font-semibold whitespace-nowrap">Ton :</span>
              <span className="font-semibold">{bill.ton_vehicle_type}</span>
            </div>
            <div className="flex gap-1">
              <span className="font-semibold whitespace-nowrap">Delivery :</span>
              <span className="font-semibold">{bill.delivery}</span>
            </div>
          </div>
        </div>

        {/* Bottom section: Calculations & Driver Mobile / Signatures */}
        <div className="grid grid-cols-2">
          <div className="p-2 border-r border-navy-900 space-y-1">
            <div className="flex justify-between">
              <span className="font-semibold">
                Commission {bill.commission_pct}% :
              </span>
              <span className="font-bold">
                {formatINR(bill.commission_amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold">Loading Expense :</span>
              <span className="font-bold">
                {formatINR(bill.loading_expense)}
              </span>
            </div>
            <div className="flex justify-between border-t border-black pt-0.5">
              <span className="font-semibold pl-6">Total :</span>
              <span className="font-bold">
                {formatINR(bill.total_commission)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold">Entry Receipt :</span>
              <span className="font-bold">
                {formatINR(bill.entry_receipt_amount)}
              </span>
            </div>
            <div className="flex justify-between border-b border-black pb-0.5">
              <span className="font-semibold">
                No : {bill.entry_receipt_no || '...........'}
              </span>
              <span className="font-bold">{formatINR(bill.deduction)}</span>
            </div>

            <div className="border border-navy-900 px-2 py-1 mt-1.5 flex justify-between items-center font-extrabold text-[12px]">
              <span>Total Advance :</span>
              <span>{formatINR(bill.total_advance)}</span>
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <div className="p-2 border-b border-navy-900 min-h-[65px]">
              <div className="font-semibold">Driver Mobile No :</div>
              <div className="font-bold text-[13px] mt-1">
                {bill.driver_mobile}
              </div>
            </div>
            <div className="p-2 flex flex-col justify-between flex-1">
              <div className="font-semibold mb-4">Driver Signature :</div>
              <div>
                <div className="border-t border-navy-900 pt-1 text-center font-bold text-[10.5px]">
                  For : SRI YOGA TRANSPORT
                </div>
                <div className="text-center text-[9.5px] mt-4">
                  Owner Signature
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
