import React from 'react';

export function CardSkeleton({ className = '' }) {
  return (
    <div className={`glass-card p-5 rounded-xl border border-slate-800/80 animate-pulse ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="h-3 w-28 bg-slate-800 rounded"></div>
        <div className="h-4 w-4 bg-slate-800 rounded"></div>
      </div>
      <div className="h-8 w-24 bg-slate-800 rounded mb-2"></div>
      <div className="h-3 w-36 bg-slate-800/60 rounded"></div>
    </div>
  );
}

export function ChartSkeleton({ className = '' }) {
  return (
    <div className={`glass-card p-6 rounded-xl border border-slate-800/80 animate-pulse space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <div className="h-4 w-48 bg-slate-800 rounded"></div>
          <div className="h-3 w-64 bg-slate-800/60 rounded"></div>
        </div>
        <div className="h-6 w-20 bg-slate-800 rounded"></div>
      </div>
      <div className="h-64 w-full bg-slate-900/40 rounded-lg flex items-end p-4 gap-3">
        {[40, 65, 30, 85, 95, 70, 45, 60, 75, 50, 90, 65].map((h, i) => (
          <div
            key={i}
            className="flex-1 bg-slate-800/50 rounded-t"
            style={{ height: `${h}%` }}
          ></div>
        ))}
      </div>
    </div>
  );
}

