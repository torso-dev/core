import { Component, type ErrorInfo, type ReactNode } from "react";

/** What a fallback gets: the error, and a function that clears it and renders the children again. */
export interface ErrorFallbackProps {
  error: unknown;
  reset: () => void;
}

export interface ErrorBoundaryProps {
  /** What may throw while rendering. */
  children?: ReactNode;
  /** Rendered in place of `children` after one of them throws. */
  fallback: (props: ErrorFallbackProps) => ReactNode;
  /** Called once per caught error: send it to your error reporting. */
  onError?: (error: unknown, info: ErrorInfo) => void;
  /** Called after `reset`, before the children render again: undo what made them throw. */
  onReset?: () => void;
  /**
   * Values that, when any changes (compared with `Object.is`), clear a caught error: a route,
   * a record's id. So moving on from a broken page renders the next one.
   */
  resetKeys?: readonly unknown[];
}

interface State {
  error: { value: unknown } | null;
}

/** Whether two `resetKeys` lists differ. */
export const resetKeysChanged = (a: readonly unknown[] = [], b: readonly unknown[] = []) =>
  a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));

/**
 * Catches errors thrown while rendering its children and renders `fallback` instead. It says
 * nothing about how the fallback looks. React still needs a class for this, so this is one.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: { value: error } };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  override componentDidUpdate(prev: ErrorBoundaryProps, prevState: State) {
    // Only an error caught before this update: one caught in it is still showing for the first time.
    if (
      this.state.error &&
      prevState.error &&
      resetKeysChanged(prev.resetKeys, this.props.resetKeys)
    ) {
      this.clear();
    }
  }

  private clear() {
    this.props.onReset?.();
    this.setState({ error: null });
  }

  reset = () => this.clear();

  override render() {
    const { error } = this.state;
    return error
      ? this.props.fallback({ error: error.value, reset: this.reset })
      : this.props.children;
  }
}
