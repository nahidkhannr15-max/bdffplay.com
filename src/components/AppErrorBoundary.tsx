import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  handleRecover = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07080c] text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-[#11131a] border border-red-900/40 rounded-2xl p-6 text-center space-y-4">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-16 h-16 rounded-2xl mx-auto object-cover border border-red-500/50"
            />
            <div className="space-y-1">
              <h1 className="text-base font-bold text-white">BD FF PLAY</h1>
              <p className="text-xs text-slate-300">
                অ্যাপ লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে নিচের বাটনে চাপ দিয়ে রিলোড করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleRecover}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-colors"
            >
              রিলোড করুন / Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
