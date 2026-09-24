import { Component } from 'react';

// 화면을 그리다 예외가 나면 React는 전체 트리를 지워 흰 화면이 된다.
// 그 대신 오류 안내와 새로고침 버튼을 보여주고, 콘솔에 원인을 남긴다.
class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('화면 렌더링 오류:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">화면을 불러오지 못했어요</h1>
          <p className="mt-2 text-sm text-muted">일시적인 문제일 수 있어요. 새로고침해도 계속되면 아래 오류 내용을 알려주세요.</p>
          <pre className="mt-4 max-h-40 overflow-auto rounded-2xl bg-cream p-3 text-left text-xs text-danger whitespace-pre-wrap">{String(this.state.error?.message ?? this.state.error)}</pre>
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary mt-6">새로고침</button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
