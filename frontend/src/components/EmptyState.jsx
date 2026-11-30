const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  actionLabel
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center bg-white rounded-xl border border-stone-200">
      {Icon && (
        <div className="w-12 h-12 bg-stone-100 rounded-lg flex items-center justify-center mb-4">
          <Icon className="w-6 h-6 text-stone-500" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-lg font-heading font-bold text-stone-900 mb-1.5">
        {title}
      </h3>
      <p className="text-sm text-stone-600 mb-6 max-w-md leading-relaxed">
        {description}
      </p>
      {action && actionLabel && (
        <button type="button" onClick={action} className="btn btn-primary btn-sm">
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
