import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('Application error boundary:', error, info);
  }

  private reload = () => {
    window.location.assign('/dashboard');
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center p-6" dir="rtl">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-error/10 text-3xl">!</div>
          <h1 className="text-xl font-bold text-text-primary">تعذر عرض هذه الصفحة</h1>
          <p className="mt-2 text-sm text-text-muted">
            حدث خطأ غير متوقع في الواجهة. يمكنك العودة إلى لوحة التحكم ومتابعة العمل دون فقدان مقالاتك.
          </p>
          <p className="mt-3 break-words rounded-lg bg-tertiary p-2 text-xs text-text-muted">{this.state.message}</p>
          <button
            onClick={this.reload}
            className="mt-6 rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            العودة إلى لوحة التحكم
          </button>
        </div>
      </div>
    );
  }
}
