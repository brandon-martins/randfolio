import { TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

/** The properties of the error boundary. */
export interface ErrorBoundaryProps {
  /** What to show while nothing has gone wrong. */
  children: ReactNode;
  /** A short name for the part of the page, used in the message. */
  area: string;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/** Catches a crash in one part of the page and offers a Retry instead of a blank screen. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  /** Marks the boundary as failed when a child throws while rendering. */
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  /** Logs the crash so it can be found in the browser console. */
  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`The ${this.props.area} failed to load.`, error, info.componentStack);
  }

  /** Shows the children, or an error message with a Retry button. */
  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="rounded-xl border border-danger-line bg-danger-soft p-4">
        <p className="flex items-center gap-2 font-medium text-danger-strong">
          <TriangleAlert size={18} />
          The {this.props.area} could not be shown.
        </p>
        <button
          type="button"
          onClick={() => {
            this.setState({ failed: false });
          }}
          className="mt-2 min-h-11 rounded-xl bg-red-800 px-4 text-white"
        >
          Retry
        </button>
      </div>
    );
  }
}
