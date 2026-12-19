import React, { useState } from 'react';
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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold uppercase tracking-wide text-navy-950">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 my-4">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth="22"
            />
            {total > 0 &&
              slices.map((slice, idx) => {
                const val = Math.max(0, slice.value);
                if (val === 0) return null;
                const pct = val / total;
                const dash = pct * circumference;
                const offset = -cumulative * circumference;
                cumulative += pct;
                const isHovered = hoveredIdx === idx;
                return (
                  <circle
                    key={idx}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? 26 : 22}
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    className="transition-all duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {activeSlice ? activeSlice.label : centerLabel}
            </span>
            <span className="text-base font-extrabold text-navy-950 leading-tight mt-0.5">
              {activeSlice
                ? `₹${formatINR(activeSlice.value)}`
                : centerValue}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 flex-1 min-w-0">
          {slices.map((s, idx) => {
            const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex items-center justify-between gap-2 p-2 rounded-lg transition cursor-pointer ${
                  hoveredIdx === idx ? 'bg-slate-50' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-xs font-bold text-slate-700 truncate">
                    {s.label}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-navy-950">
                    ₹{formatINR(s.value)}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {pct}%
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

export interface TrendPoint {
  date: string;
  hire: number;
  commission: number;
  trips: number;
}

export const TrendBarChart: React.FC<{
  title: string;
  subtitle?: string;
  points: TrendPoint[];
}> = ({ title, subtitle, points }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const recent = points.slice(-12);
  const maxHire = Math.max(1000, ...recent.map((p) => p.hire));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxHire * t));

  const formatShort = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : String(n);

  const hovered = hoveredIdx !== null ? recent[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-navy-950">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-sm bg-navy-800" />
            Lorry Hire
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-sm bg-emerald-600" />
            Commission
          </span>
        </div>
      </div>

      {recent.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-sm text-slate-400">
          No trip data in selected range
        </div>
      ) : (
        <div className="relative">
          {hovered && (
            <div className="mb-2 bg-navy-950 text-white text-xs rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-4">
              <span className="font-bold">{hovered.date}</span>
              <span>Trips: {hovered.trips}</span>
              <span>Hire: ₹{formatINR(hovered.hire)}</span>
              <span className="text-emerald-300 font-bold">
                Commission: ₹{formatINR(hovered.commission)}
              </span>
            </div>
          )}

          <div className="flex gap-3 h-52">
            {/* Y-axis labels */}
            <div className="flex flex-col-reverse justify-between text-[11px] font-semibold text-slate-400 pb-6 pr-1 text-right w-11 shrink-0">
              {yTicks.map((t, i) => (
                <span key={i}>₹{formatShort(t)}</span>
              ))}
            </div>

            {/* Plot area with horizontal gridlines */}
            <div className="flex-1 relative flex items-end gap-2 pb-6 border-l border-b border-slate-200 pl-2">
              {[0.25, 0.5, 0.75, 1].map((line) => (
                <div
                  key={line}
                  className="absolute left-0 right-0 border-t border-dashed border-slate-200 pointer-events-none"
                  style={{ bottom: `calc(24px + ${line * (100 - 15)}%)` }}
                />
              ))}

              {recent.map((pt, idx) => {
                const hirePct = Math.max(3, (pt.hire / maxHire) * 100);
                const commPct =
                  pt.commission > 0
                    ? Math.max(3, (pt.commission / maxHire) * 100)
                    : 0;
                const shortDate = pt.date.slice(5); // MM-DD
                return (
                  <div
                    key={pt.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className={`flex-1 h-full flex flex-col justify-end items-center relative cursor-pointer rounded-t transition ${
                      hoveredIdx === idx ? 'bg-navy-50/70' : ''
                    }`}
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-full pt-2 px-1">
                      <div
                        className="w-3.5 sm:w-5 bg-navy-800 rounded-t transition-all"
                        style={{ height: `${hirePct}%` }}
                        title={`${pt.date} Hire: ₹${formatINR(pt.hire)}`}
                      />
                      {commPct > 0 && (
                        <div
                          className="w-2.5 sm:w-3.5 bg-emerald-600 rounded-t transition-all"
                          style={{ height: `${commPct}%` }}
                          title={`${pt.date} Commission: ₹${formatINR(pt.commission)}`}
                        />
                      )}
                    </div>
                    <span className="absolute -bottom-5 text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                      {shortDate}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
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
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-navy-950">
            {title}
          </h3>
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
                className={
                  onSelectLabel
                    ? 'cursor-pointer group p-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 transition'
                    : ''
                }
              >
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-bold text-navy-950 group-hover:text-navy-700 truncate pr-2">
                    {item.label}
                    {item.badge ? (
                      <span className="ml-2 text-xs font-semibold text-slate-500">
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-extrabold text-navy-900 shrink-0">
                    ₹{formatINR(total)}
                  </span>
                </div>
                <div className="w-full h-3.5 bg-slate-100 rounded-md overflow-hidden flex">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(item.primaryValue > 0 ? 2 : 0, pPct)}%`,
                      backgroundColor: primaryColor,
                    }}
                    title={`${primaryLabel}: ₹${formatINR(item.primaryValue)}`}
                  />
                  {secondaryColor && (item.secondaryValue ?? 0) > 0 && (
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.max(2, sPct)}%`,
                        backgroundColor: secondaryColor,
                      }}
                      title={`${secondaryLabel}: ₹${formatINR(item.secondaryValue ?? 0)}`}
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
