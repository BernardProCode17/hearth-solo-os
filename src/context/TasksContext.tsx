import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import {
  createTask as createTaskRequest,
  deleteTask as deleteTaskRequest,
  fetchTasks,
  getTaskErrorMessage,
  toggleTaskCompletion,
  updateTask as updateTaskRequest,
  type TaskCreateInput,
  type TaskUpdateInput,
} from "@/lib/tasks";
import type { TaskRow } from "@/types/contracts";

export interface TasksContextValue {
  tasks: TaskRow[];
  loading: boolean;
  refreshing: boolean;
  /** Load/refresh failure message. */
  error: string | null;
  /** Latest mutation failure message (shown as a dismissible banner). */
  actionError: string | null;
  clearActionError: () => void;
  pendingIds: string[];
  refresh: () => Promise<boolean>;
  createTask: (input: TaskCreateInput) => Promise<TaskRow>;
  updateTask: (taskId: string, patch: TaskUpdateInput) => Promise<TaskRow>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTask: (task: TaskRow) => Promise<TaskRow | null>;
}

const TasksContext = createContext<TasksContextValue | undefined>(undefined);

/**
 * Shared Tasks Engine state for Today (#2) and Plan (#7). Loads once
 * onboarding is complete + a user is signed in, and keeps both screens in
 * sync after completion toggles and CRUD mutations.
 */
export function TasksProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const pendingRef = useRef<Set<string>>(new Set());

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setTasks([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchTasks(user.id)
      .then((rows) => {
        if (!active) return;
        setTasks(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getTaskErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      const rows = await fetchTasks(user.id);
      setTasks(rows);
      return true;
    } catch (loadError) {
      setError(getTaskErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const setPending = useCallback((taskId: string, pending: boolean) => {
    if (pending) {
      pendingRef.current.add(taskId);
      setPendingIds((current) => (current.includes(taskId) ? current : [...current, taskId]));
    } else {
      pendingRef.current.delete(taskId);
      setPendingIds((current) => current.filter((id) => id !== taskId));
    }
  }, []);

  const createTask = useCallback(
    async (input: TaskCreateInput): Promise<TaskRow> => {
      if (!user) throw new Error("Sign in to manage tasks.");
      setActionError(null);
      try {
        const created = await createTaskRequest(user.id, input);
        setTasks((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getTaskErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateTask = useCallback(
    async (taskId: string, patch: TaskUpdateInput): Promise<TaskRow> => {
      if (!user) throw new Error("Sign in to manage tasks.");
      setActionError(null);
      try {
        const updated = await updateTaskRequest(user.id, taskId, patch);
        setTasks((current) =>
          current.map((task) => (task.id === updated.id ? updated : task)),
        );
        return updated;
      } catch (mutationError) {
        const message = getTaskErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage tasks.");
      setActionError(null);
      try {
        await deleteTaskRequest(user.id, taskId);
        setTasks((current) => current.filter((task) => task.id !== taskId));
      } catch (mutationError) {
        const message = getTaskErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const toggleTask = useCallback(
    async (task: TaskRow): Promise<TaskRow | null> => {
      if (!user) {
        const message = "Sign in to update tasks.";
        setActionError(message);
        throw new Error(message);
      }
      if (pendingRef.current.has(task.id)) return null;

      setActionError(null);
      setPending(task.id, true);
      try {
        const updated = await toggleTaskCompletion(task);
        setTasks((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        return updated;
      } catch (mutationError) {
        const message = getTaskErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(task.id, false);
      }
    },
    [user, setPending],
  );

  const value = useMemo<TasksContextValue>(
    () => ({
      tasks,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createTask,
      updateTask,
      deleteTask,
      toggleTask,
    }),
    [
      tasks,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createTask,
      updateTask,
      deleteTask,
      toggleTask,
    ],
  );

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext);
  if (!context) {
    throw new Error("useTasks must be used within a TasksProvider");
  }
  return context;
}
