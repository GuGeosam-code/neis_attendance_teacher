import React, {StrictMode, Component, ErrorInfo, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App Error Caught by Boundary:', error, errorInfo);
  }

  handleReset = () => {
    localStorage.removeItem('attendance_records_v3');
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center">
            <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl mx-auto flex items-center justify-center mb-4 font-bold text-2xl">
              !
            </div>
            <h2 className="text-xl font-black text-slate-800 mb-2">화면을 불러오는 중 문제가 발생했습니다</h2>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">
              임시 캐시 또는 데이터 충돌로 인해 화면 렌더링이 일시적으로 중단되었습니다. 아래 버튼을 눌러 새로고침해 주세요.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm transition-all"
              >
                새로고침
              </button>
              <button
                onClick={this.handleReset}
                className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-sm transition-all"
              >
                초기화 후 복구
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Handle explicit cache purge via URL parameter (?clearcache or ?reset-cache)
if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('clearcache') || urlParams.has('clear-cache') || urlParams.has('reset-cache')) {
    if ('caches' in window) {
      caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(regs => Promise.all(regs.map(r => r.unregister())));
    }
    try { sessionStorage.clear(); } catch (_) {}
    urlParams.delete('clearcache');
    urlParams.delete('clear-cache');
    urlParams.delete('reset-cache');
    const newSearch = urlParams.toString();
    const cleanUrl = window.location.pathname + (newSearch ? '?' + newSearch : '');
    window.location.replace(cleanUrl);
  }
}

// In development / preview iframe, unregister any stale service workers that may cause blank screens
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    });
  } else {
    import('virtual:pwa-register').then(({ registerSW }) => {
      const updateSW = registerSW({
        onNeedRefresh() {
          updateSW(true);
        },
        onOfflineReady() {
          console.log('앱이 오프라인에서 사용할 준비가 되었습니다.');
        },
        immediate: true
      });
    }).catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

