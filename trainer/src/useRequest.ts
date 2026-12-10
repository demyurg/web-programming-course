import { useCallback, useRef, useState } from "react";
import { describeError } from "./api/http";

export type Problem = {
  message: string;
  retry?: () => void;
};

export type RequestControls = {
  busy: boolean;
  problem: Problem | null;
  /** Запускает операцию, если другая не идёт. Ошибка не теряется: появляется problem с кнопкой повтора. */
  run: (operation: () => Promise<void>) => Promise<void>;
  /** Показать ошибку, не связанную с сетью (например, «сначала сохраните ответы»). */
  fail: (message: string) => void;
  dismiss: () => void;
};

export function useRequest(): RequestControls {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const busyRef = useRef(false);

  const run = useCallback(async function run(operation: () => Promise<void>): Promise<void> {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await operation();
    } catch (error) {
      setProblem({ message: describeError(error), retry: () => void run(operation) });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const fail = useCallback((message: string) => setProblem({ message }), []);
  const dismiss = useCallback(() => setProblem(null), []);

  return { busy, problem, run, fail, dismiss };
}
