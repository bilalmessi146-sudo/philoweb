import React from 'react';
import { clsx } from 'clsx';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ariaLabel?: string;
}

export function LoadingSpinner({ size = 'md', className, ariaLabel = 'جاري التحميل' }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
    xl: 'w-16 h-16 border-4',
  };

  return (
    <svg
      className={clsx('animate-spin text-primary', sizeClasses[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-label={ariaLabel}
      role="status"
    >
      <circle
        className="text-border"
        cx="12"
        cy="12"
        r="10"
        strokeWidth="3"
      />
      <path
        className="text-primary"
        strokeLinecap="round"
        d="M12 2a10 10 0 0 1 10 10"
        strokeWidth="3"
      />
    </svg>
  );
}

export function LoadingOverlay({ message = 'جاري المعالجة...' }: { message?: string }) {
  return (
    <div className="fixed inset-0 bg-bg-primary/90 backdrop-blur-sm flex flex-col items-center justify-center z-50 animate-fadeIn">
      <LoadingSpinner size="lg" />
      <p className="mt-4 text-text-secondary text-lg">{message}</p>
    </div>
  );
}

export function Skeleton({ className, style }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx('skeleton', className)}
      style={style}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="card p-6 space-y-4 animate-fadeIn">
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-4/6" />
      <div className="flex gap-2 mt-4">
        <Skeleton className="h-10 w-24 rounded-lg" />
        <Skeleton className="h-10 w-24 rounded-lg" />
      </div>
    </div>
  );
}

export function SkeletonTable(rows = 5) {
  return (
    <div className="card overflow-hidden">
      <div className="p-4 border-b border-border">
        <Skeleton className="h-6 w-1/4" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-center gap-4">
            <Skeleton className="h-5 w-1/6" />
            <Skeleton className="h-5 w-1/4" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-5 w-1/6" />
          </div>
        ))}
      </div>
    </div>
  );
}