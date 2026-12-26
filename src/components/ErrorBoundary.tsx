import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'حدث خطأ غير متوقع.' };
  }

  componentDidCatch(error: Error) {
    console.error('WANSNY UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[#FFF8EF] px-6 text-center text-[#263329]"
        >
          <div className="max-w-md rounded-3xl bg-white p-8 shadow-sm ring-1 ring-[#263329]/8">
            <AlertTriangle className="mx-auto h-12 w-12 text-[#E86A0A]" />
            <h1 className="mt-4 font-['Cairo'] text-2xl font-bold">عذراً، حصل عطل مؤقت</h1>
            <p className="mt-2 text-sm text-[#5A6A5E]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#F58220] px-6 py-3 font-['Cairo'] text-base font-bold text-white transition-colors hover:bg-[#E86A0A]"
            >
              <RotateCcw className="h-5 w-5" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
