import { useState } from "react";

/** Index tracking for charts and lists read with the keyboard: arrows, Home, End, Escape. */
export const useActiveIndex = (count: number) => {
  const [active, setActive] = useState<number | null>(null);
  const onKey = (key: string): boolean => {
    if (key === "Escape") {
      setActive(null);
      return true;
    }
    const cur = active ?? -1;
    const next = (
      {
        ArrowRight: Math.min(count - 1, cur + 1),
        ArrowLeft: Math.max(0, cur - 1),
        Home: 0,
        End: count - 1,
      } as Record<string, number>
    )[key];
    if (next === undefined) {
      return false;
    }
    setActive(next);
    return true;
  };
  return { active, setActive, onKey };
};
