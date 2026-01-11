import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  trend?: {
    value: number;
    positive: boolean;
  };
  variant?: 'default' | 'primary' | 'warning' | 'success';
}

const variantStyles = {
  default: 'border-border',
  primary: 'border-primary/30 gold-glow',
  warning: 'border-warning/30',
  success: 'border-success/30',
};

export function StatCard({ label, value, icon: Icon, trend, variant = 'default' }: StatCardProps) {
  return (
    <div className={`glass-panel p-3 sm:p-5 ${variantStyles[variant]}`}>
      <div className="flex items-center sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm text-muted-foreground mb-0.5 sm:mb-1 truncate">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-foreground">{value}</p>
          {trend && (
            <p className={`text-[10px] sm:text-xs mt-1 ${trend.positive ? 'text-success' : 'text-destructive'}`}>
              {trend.positive ? '+' : ''}{trend.value}% from last month
            </p>
          )}
        </div>
        <div className="p-2 rounded-lg bg-muted flex-shrink-0">
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
        </div>
      </div>
    </div>
  );
}
