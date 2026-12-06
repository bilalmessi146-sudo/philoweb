import React, { forwardRef } from 'react';
import { clsx } from 'clsx';

interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ label, description, size = 'md', className, id, ...props }, ref) => {
    const switchId = id || React.useId();
    const labelId = `${switchId}-label`;
    const descId = `${switchId}-desc`;

    const sizeClasses = {
      sm: 'w-8 h-5',
      md: 'w-11 h-6',
      lg: 'w-14 h-7',
    };

    const thumbSizeClasses = {
      sm: 'w-4 h-4',
      md: 'w-5 h-5',
      lg: 'w-6 h-6',
    };

    const thumbTranslateClasses = {
      sm: 'translate-x-4',
      md: 'translate-x-5',
      lg: 'translate-x-7',
    };

    return (
      <div className={clsx('flex items-start gap-3', className)}>
        <div className="relative flex items-center">
          <input
            ref={ref}
            type="checkbox"
            id={switchId}
            role="switch"
            aria-labelledby={label ? labelId : undefined}
            aria-describedby={description ? descId : undefined}
            className="peer sr-only"
            {...props}
          />
          <label
            htmlFor={switchId}
            className={clsx(
              'relative inline-flex items-center cursor-pointer transition-colors',
              'bg-border peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg-primary',
              'rounded-full',
              sizeClasses[size],
              'peer-checked:bg-primary'
            )}
          >
            <span
              className={clsx(
                'inline-block transform transition-transform duration-200',
                'bg-white rounded-full shadow-lg',
                thumbSizeClasses[size],
                'peer-checked:translate-x-full',
                `peer-checked:${thumbTranslateClasses[size]}`
              )}
              aria-hidden="true"
            />
          </label>
        </div>
        {(label || description) && (
          <div className="pt-1 min-w-0">
            {label && (
              <label id={labelId} htmlFor={switchId} className="font-medium text-text-primary cursor-pointer">
                {label}
              </label>
            )}
            {description && (
              <p id={descId} className="text-sm text-text-muted mt-0.5">
                {description}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Switch.displayName = 'Switch';