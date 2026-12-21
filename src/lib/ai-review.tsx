import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

import type { ExtractedTask, ReviewTask } from './types';
import { useSession } from './session';

type AiReviewContextValue = {
  tasks: ReviewTask[];
  beginReview: (tasks: ExtractedTask[]) => void;
  setTasks: (tasks: ReviewTask[]) => void;
  clearReview: () => void;
};

const AiReviewContext = createContext<AiReviewContextValue | undefined>(undefined);

export function AiReviewProvider({ children }: PropsWithChildren) {
  const [tasks, setTasks] = useState<ReviewTask[]>([]);
  const { session } = useSession();

  useEffect(() => {
    setTasks([]);
  }, [session?.user.id]);

  const value = useMemo<AiReviewContextValue>(
    () => ({
      tasks,
      beginReview: (extractedTasks) => {
        setTasks(extractedTasks.map((task, index) => ({ ...task, clientId: `${Date.now()}-${index}` })));
      },
      setTasks,
      clearReview: () => setTasks([]),
    }),
    [tasks],
  );

  return <AiReviewContext.Provider value={value}>{children}</AiReviewContext.Provider>;
}

export function useAiReview() {
  const value = useContext(AiReviewContext);
  if (!value) throw new Error('useAiReview must be used inside AiReviewProvider');
  return value;
}
