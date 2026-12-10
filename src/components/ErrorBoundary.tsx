import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Невідома помилка інтерфейсу',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0F131A] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-xl border border-rose-500/35 bg-[#151B25] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-rose-300">
              Сталася помилка підключення
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Перезавантажте гру або повторіть дію. Якщо проблема виникла під час доступу до рейтингу, перевірте авторизацію Google.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="rounded-lg border border-white/15 bg-[#1D2534] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#273246]"
              >
                Продовжити
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
              >
                Оновити сторінку
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
