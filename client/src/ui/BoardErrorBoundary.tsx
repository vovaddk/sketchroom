import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Last line of defence: a render crash shows a recovery screen instead of a blank page. */
export class BoardErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Board crashed', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <main className="landing">
        <div className="landing-inner" role="alert">
          <h1 className="crash-title">This board could not be displayed.</h1>
          <p className="landing-lede">Something on it failed to render. Reload to try again, or start a fresh board.</p>
          <div className="crash-actions">
            <button type="button" className="pill-button" onClick={() => location.reload()}>
              Reload board
            </button>
            <a className="pill-button pill-quiet" href="/">
              Start a new board
            </a>
          </div>
        </div>
      </main>
    );
  }
}
