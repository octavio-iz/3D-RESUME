import { Component, type ReactNode } from "react";

// If WebGL isn't available (or the 3D scene crashes), render nothing: the sky
// gradient behind the page and the full résumé text still show.
export default class ErrorBoundary extends Component<{ children: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("3D scene unavailable:", err);
    this.props.onFail?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
