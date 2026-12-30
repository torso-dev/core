/** Small React state helpers. Platform-neutral: no DOM, no React Native. */
import { useCallback, useEffect, useInsertionEffect, useRef, useState } from "react";

/**
 * Controlled-or-uncontrolled state. Pass `value` and the caller owns it; leave it `undefined`
 * and the hook keeps its own, starting at `defaultValue`. `onChange` hears every change either
 * way.
 */
export const useControllable = <T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (v: T) => void,
) => {
  const [inner, setInner] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : inner;
  const latest = useRef(onChange);
  // Updated after each render, before any event can call `set`.
  useInsertionEffect(() => {
    latest.current = onChange;
  });
  const set = useCallback(
    (next: T) => {
      if (!controlled) {
        setInner(next);
      }
      latest.current?.(next);
    },
    [controlled],
  );
  return [current, set] as const;
};

/** `value`, once it has held still for `delay` ms: what a live region should read. */
export const useDebouncedValue = <T>(value: T, delay: number): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return settled;
};
