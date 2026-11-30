const LoadingSpinner = ({ size = 'md', text = 'Loading...', fullScreen = false, className = '' }) => {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-7 h-7 border-[3px]',
    lg: 'w-10 h-10 border-[3px]',
    xl: 'w-12 h-12 border-4',
  };

  const content = (
    <div className={`flex flex-col items-center justify-center ${fullScreen ? '' : 'p-8'} ${className}`}>
      <div className={`${sizes[size]} border-stone-200 border-t-primary-700 rounded-full animate-spin`} />
      {text && (
        <p className="mt-3 text-stone-600 text-sm font-medium">
          {text}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/85 backdrop-blur-xs">
        {content}
      </div>
    );
  }

  return content;
};

export const Skeleton = ({ className = '', variant = 'text' }) => {
  const variants = {
    text: 'h-4 rounded',
    title: 'h-6 rounded w-3/4',
    avatar: 'w-12 h-12 rounded-lg',
    card: 'h-32 rounded-xl',
    button: 'h-9 w-24 rounded-lg',
  };

  return (
    <div
      className={`bg-stone-200/80 animate-pulse ${variants[variant]} ${className}`}
    />
  );
};

export default LoadingSpinner;
