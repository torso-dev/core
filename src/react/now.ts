import { useEffect, useState } from "react";

// Platform-neutral: no DOM or Node types, so declare the two timers every host has.
declare const setInterval: (fn: () => void, ms: number) => number;
declare const clearInterval: (id: number) => void;

/**
 * The current time in ms, re-read every `every` ms so relative times ("8 minutes ago") stay
 * true. Pass `fixed` to freeze it (tests, docs, a server-rendered snapshot): no timer runs.
 */
export const useNow = (fixed?: number, every = 30_000): number => {
  const [current, setCurrent] = useState(() => Date.now());
  useEffect(() => {
    if (fixed !== undefined) {
      return undefined;
    }
    const t = setInterval(() => setCurrent(Date.now()), every);
    return () => clearInterval(t);
  }, [fixed, every]);
  return fixed ?? current;
};
