import { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  compact?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error("[ErrorBoundary]", error);
  }

  reset = () => this.setState({ hasError: false, error: null });

  render() {
    if (!this.state.hasError) return this.props.children;

    if (this.props.fallback) return this.props.fallback;

    if (this.props.compact) {
      return (
        <button
          onClick={this.reset}
          className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          title="Component error — click to retry"
        >
          <AlertTriangle className="w-5 h-5 text-orange-400" />
        </button>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[200px] gap-4 text-center px-6">
        <AlertTriangle className="w-10 h-10 text-orange-400 opacity-60" />
        <div>
          <p className="font-semibold text-sm">Something went wrong in this section.</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {this.state.error?.message || "An unexpected error occurred."}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={this.reset}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Retry
        </Button>
      </div>
    );
  }
}
