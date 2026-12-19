import React from 'react';
import { formatINR } from '../lib/calculations';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
}> = ({ title, subtitle, slices, centerLabel, centerValue }) => {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
      <div>
        <h3 className="text-base font-extrabold text-navy-950">{title}</h3>
        {subtitle && (
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center justify-center gap-5 my-4">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#e2e8f0"
              strokeWidth="20"
            />
            {total > 0 &&
              slices.map((slice, idx) => {
                const val = Math.max(0, slice.value);
                if (val === 0) return null;
                const pct = val / total;
                const dash = pct * circumference;
                const offset = -cumulative * circumference;
                cumulative += pct;
                return (
                  <circle
                    key={idx}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth="20"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {centerLabel}
            </span>
            <span className="text-lg font-extrabold text-navy-950 leading-tight">
              {centerValue}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 flex-1 min-w-0">
          {slices.map((s, idx) => {
            const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
            return (
              <div key={idx} className="flex items-start gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0 mt-1"
                  style={{ backgroundColor: s.color }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-600 truncate">
                    {s.label} ({pct}%)
                  </div>
                  <div className="text-sm font-extrabold text-navy-950">
                    ₹{formatINR(s.value)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface BarItem {
  label: string;
  primaryValue: number;
  secondaryValue?: number;
  badge?: string;
}

export const HorizontalBarChart: React.FC<{
  title: string;
  subtitle?: string;
  items: BarItem[];
  primaryColor: string;
  primaryLabel: string;
  secondaryColor?: string;
  secondaryLabel?: string;
  onSelectLabel?: (label: string) => void;
}> = ({
  title,
  subtitle,
  items,
  primaryColor,
  primaryLabel,
  secondaryColor,
  secondaryLabel,
  onSelectLabel,
}) => {
  const maxVal = Math.max(
    1,
    ...items.map((i) => i.primaryValue + (i.secondaryValue ?? 0))
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-navy-950">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: primaryColor }}
            />
            {primaryLabel}
          </span>
          {secondaryColor && secondaryLabel && (
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span
                className="w-3 h-3 rounded-sm"
                style={{ backgroundColor: secondaryColor }}
              />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          No data for selected filters
        </div>
      ) : (
        <div className="space-y-3">
          {items.slice(0, 7).map((item) => {
            const pPct = (item.primaryValue / maxVal) * 100;
            const sPct = ((item.secondaryValue ?? 0) / maxVal) * 100;
            const total = item.primaryValue + (item.secondaryValue ?? 0);
            return (
              <div
                key={item.label}
                onClick={() => onSelectLabel?.(item.label)}
                className={onSelectLabel ? 'cursor-pointer group' : ''}
              >
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-bold text-navy-950 group-hover:underline truncate pr-2">
                    {item.label}
                    {item.badge ? (
                      <span className="ml-2 text-xs font-semibold text-slate-500">
                        ({item.badge})
                      </span>
                    ) : null}
                  </span>
                  <span className="font-extrabold text-navy-900 shrink-0">
                    ₹{formatINR(total)}
                  </span>
                </div>
                <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(item.primaryValue > 0 ? 3 : 0, pPct)}%`,
                      backgroundColor: primaryColor,
                    }}
                  />
                  {secondaryColor && (item.secondaryValue ?? 0) > 0 && (
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.max(3, sPct)}%`,
                        backgroundColor: secondaryColor,
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
