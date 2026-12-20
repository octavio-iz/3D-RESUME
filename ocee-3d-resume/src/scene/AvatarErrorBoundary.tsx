import { Component, type ReactNode } from "react";

// If the avatar file can't load (offline, old browser), show the code-built
// shopkeeper instead of an empty counter.
export class AvatarErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("avatar unavailable, using the code-built shopkeeper:", err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
