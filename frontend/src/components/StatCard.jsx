const StatCard = ({ icon: Icon, label, value, trend, color = 'primary' }) => {
  const colors = {
    primary: {
      bg: 'bg-primary-50',
      text: 'text-stone-900',
      icon: 'text-primary-700',
      border: 'border-stone-200',
    },
    secondary: {
      bg: 'bg-secondary-50',
      text: 'text-stone-900',
      icon: 'text-secondary-700',
      border: 'border-stone-200',
    },
    success: {
      bg: 'bg-emerald-50',
      text: 'text-stone-900',
      icon: 'text-emerald-700',
      border: 'border-stone-200',
    },
    warning: {
      bg: 'bg-amber-50',
      text: 'text-stone-900',
      icon: 'text-amber-700',
      border: 'border-stone-200',
    },
    danger: {
      bg: 'bg-rose-50',
      text: 'text-stone-900',
      icon: 'text-rose-700',
      border: 'border-stone-200',
    },
  };

  const colorScheme = colors[color] || colors.primary;

  return (
    <div className={`card border ${colorScheme.border} hover:border-stone-300 transition-colors`}>
      <div className="flex items-start justify-between gap-3">
        <div className={`w-10 h-10 rounded-lg ${colorScheme.bg} flex items-center justify-center shrink-0`}>
          <Icon className={`w-5 h-5 ${colorScheme.icon}`} aria-hidden="true" />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-semibold tabular-nums ${
            trend.type === 'up' ? 'text-emerald-700' : 'text-rose-700'
          }`}>
            <span>{trend.type === 'up' ? '↑' : '↓'}</span>
            <span>{trend.value}%</span>
          </div>
        )}
      </div>
      <div className="mt-4">
        <div className={`text-2xl sm:text-3xl font-bold tabular-nums ${colorScheme.text}`}>{value}</div>
        <div className="text-sm text-stone-600 mt-0.5">{label}</div>
      </div>
    </div>
  );
};

export default StatCard;
