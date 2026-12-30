import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: 'emerald' | 'rose' | 'gold' | 'blue' | 'amber';
  valueTone?: 'emerald' | 'rose' | 'gold' | 'blue' | 'default';
  hint?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  tone = 'blue',
  valueTone = 'default',
  hint,
  onClick,
}) => (
  <div
    className="stat-card"
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    style={onClick ? { cursor: 'pointer' } : undefined}
  >
    <div className="stat-card-top">
      <span className="stat-label">{label}</span>
      <span className={`stat-icon ${tone}`}>{icon}</span>
    </div>
    <div className={`stat-value ${valueTone === 'default' ? '' : valueTone}`}>{value}</div>
    {hint && <div className="stat-hint">{hint}</div>}
  </div>
);
