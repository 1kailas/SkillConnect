const statusStyles = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  completed: 'bg-blue-100 text-blue-800 border-blue-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
  declined: 'bg-rose-100 text-rose-800 border-rose-200',
};

const HiringStatusBadge = ({ status, className = '' }) => (
  <span className={`badge border capitalize ${statusStyles[status] || statusStyles.cancelled} ${className}`}>
    {status || 'unknown'}
  </span>
);

export default HiringStatusBadge;
