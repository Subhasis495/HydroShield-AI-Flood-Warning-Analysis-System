import React from 'react';
import { ShieldCheck, AlertCircle, AlertTriangle, ShieldAlert } from 'lucide-react';

export default function RiskBadge({ level = 'LOW', size = 'md', showIcon = true }) {
  const normLevel = (level || 'LOW').toUpperCase();

  const configs = {
    CRITICAL: {
      bg: 'bg-red-500/15',
      text: 'text-red-400',
      border: 'border-red-500/30',
      icon: ShieldAlert,
      label: 'Critical Risk',
      dot: 'bg-red-500 animate-ping'
    },
    HIGH: {
      bg: 'bg-orange-500/15',
      text: 'text-orange-400',
      border: 'border-orange-500/30',
      icon: AlertTriangle,
      label: 'High Risk',
      dot: 'bg-orange-500'
    },
    MODERATE: {
      bg: 'bg-amber-500/15',
      text: 'text-amber-400',
      border: 'border-amber-500/30',
      icon: AlertCircle,
      label: 'Moderate Risk',
      dot: 'bg-amber-500'
    },
    LOW: {
      bg: 'bg-emerald-500/15',
      text: 'text-emerald-400',
      border: 'border-emerald-500/30',
      icon: ShieldCheck,
      label: 'Low Risk',
      dot: 'bg-emerald-500'
    }
  };

  const current = configs[normLevel] || configs.LOW;
  const Icon = current.icon;

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 space-x-1',
    md: 'text-xs px-2.5 py-1 space-x-1.5',
    lg: 'text-sm px-3.5 py-1.5 space-x-2 font-bold'
  };

  return (
    <span className={`inline-flex items-center rounded-full font-semibold border ${current.bg} ${current.text} ${current.border} ${sizeClasses[size] || sizeClasses.md}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`}></span>
      {showIcon && <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />}
      <span>{current.label}</span>
    </span>
  );
}

