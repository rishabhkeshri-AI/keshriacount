import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#faf7f1] p-6">
          <div className="max-w-md w-full rounded-xl bg-[#f2eadc] border border-[#d6c7ac] p-6 text-center space-y-4">
            <h1 className="font-display text-[24px] font-semibold text-[#5c1220]">
              Something interrupted the ledger
            </h1>
            <p className="text-[13.5px] text-[#4c453b]">
              Your saved store records are safe. Reload to continue managing Shree Keshri Synthetics.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#5c1220] text-[#faf7f1] text-[13px] font-medium cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
