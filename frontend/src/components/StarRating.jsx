import { useState } from 'react';
import { FiStar } from 'react-icons/fi';

const StarRating = ({ value = 0, onChange, label = 'Rating', size = 'md', disabled = false }) => {
  const [hovered, setHovered] = useState(0);
  const interactive = typeof onChange === 'function' && !disabled;
  const shown = hovered || value;
  const starSize = size === 'sm' ? 'h-4 w-4' : 'h-6 w-6';

  if (!interactive) {
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${label}: ${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <FiStar key={star} aria-hidden="true" className={`${starSize} ${star <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        ))}
      </span>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star === 1 ? '' : 's'}`}
          disabled={disabled}
          onClick={() => onChange(star)}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onFocus={() => setHovered(star)}
          onBlur={() => setHovered(0)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
              event.preventDefault();
              onChange(Math.min(5, value + 1));
            }
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
              event.preventDefault();
              onChange(Math.max(1, value - 1));
            }
          }}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
        >
          <FiStar aria-hidden="true" className={`${starSize} ${star <= shown ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        </button>
      ))}
    </div>
  );
};

export default StarRating;
