import { useEffect, useState } from "react";

/** True for a moment after `key` changes: the names of the rows around the selected one only show while you scroll. */
export function useJustMoved(key: string, ms: number): boolean {
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    const t = setTimeout(() => setSettled(key), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return settled !== key;
}
