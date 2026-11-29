import React from 'react';

interface Props { children: React.ReactNode; }
interface State { hasError: boolean; error?: Error; }

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] w-full flex-col overflow-y-auto overscroll-contain px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
          <div className="my-auto flex w-full max-w-md flex-col items-center">
            <h2 className="mb-2 break-words text-lg font-bold">Something went wrong</h2>
            <p className="mb-4 max-w-full break-words whitespace-pre-wrap text-sm text-gray-500 [overflow-wrap:anywhere]">{this.state.error?.message}</p>
            <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded bg-gold px-5 py-2 text-white">Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}