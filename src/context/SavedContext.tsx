import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import {
  OpportunitySummary,
  SavedOpportunityItem,
} from '../types/opportunity';

export interface SaveReactionState {
  opportunityId: string;
  action: 'saved' | 'removed';
  timestamp: number;
}

export interface SaveActionResult {
  ok: boolean;
  saved?: boolean;
  error?: string;
}

interface SavedContextValue {
  loading: boolean;
  savedItems: SavedOpportunityItem[];
  savedIds: Set<string>;
  hiddenOutsideCategoriesCount: number;
  pendingIds: Set<string>;
  lastReaction: SaveReactionState | null;
  error: string | null;
  isSaved: (opportunityId: string) => boolean;
  refreshSaved: () => Promise<void>;
  toggleSave: (
    opportunityId: string,
    previewOpportunity?: OpportunitySummary
  ) => Promise<SaveActionResult>;
  removeSaved: (opportunityId: string) => Promise<SaveActionResult>;
}

const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const { session, isVerified, profile, refreshAccount } = useAuth();
  const [loading, setLoading] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedOpportunityItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [hiddenOutsideCategoriesCount, setHiddenOutsideCategoriesCount] =
    useState(0);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [lastReaction, setLastReaction] = useState<SaveReactionState | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const reactionTimerRef = useRef<number | null>(null);

  const token = session?.access_token ?? '';
  const selectedCategoriesKey = (profile?.selected_categories ?? []).join(',');

  const triggerReaction = useCallback(
    (opportunityId: string, action: 'saved' | 'removed') => {
      if (reactionTimerRef.current) {
        window.clearTimeout(reactionTimerRef.current);
      }
      setLastReaction({
        opportunityId,
        action,
        timestamp: Date.now(),
      });
      reactionTimerRef.current = window.setTimeout(() => {
        setLastReaction(null);
      }, 2400);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (reactionTimerRef.current) {
        window.clearTimeout(reactionTimerRef.current);
      }
    };
  }, []);

  const refreshSaved = useCallback(async () => {
    if (!isVerified || !token) {
      setSavedItems([]);
      setSavedIds(new Set());
      setHiddenOutsideCategoriesCount(0);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/saved', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        await refreshAccount();
        setSavedItems([]);
        setSavedIds(new Set());
        setHiddenOutsideCategoriesCount(0);
        return;
      }

      if (!res.ok) {
        setError('Unable to load your saved opportunities right now.');
        return;
      }

      const json = (await res.json()) as {
        items: SavedOpportunityItem[];
        ids: string[];
        hiddenOutsideCategoriesCount?: number;
      };
      setSavedItems(json.items ?? []);
      setSavedIds(new Set(json.ids ?? []));
      setHiddenOutsideCategoriesCount(json.hiddenOutsideCategoriesCount ?? 0);
    } catch {
      setError('Unable to load your saved opportunities right now.');
    } finally {
      setLoading(false);
    }
  }, [isVerified, refreshAccount, token]);

  useEffect(() => {
    void refreshSaved();
  }, [refreshSaved, selectedCategoriesKey]);

  const isSaved = useCallback(
    (opportunityId: string) => savedIds.has(opportunityId),
    [savedIds]
  );

  const toggleSave = useCallback(
    async (
      opportunityId: string,
      previewOpportunity?: OpportunitySummary
    ): Promise<SaveActionResult> => {
      if (!isVerified || !token) {
        return {
          ok: false,
          error: 'Please log in with a verified account to save opportunities.',
        };
      }

      if (pendingIds.has(opportunityId)) {
        return { ok: false };
      }

      const currentlySaved = savedIds.has(opportunityId);
      setPendingIds((prev) => new Set(prev).add(opportunityId));
      setError(null);

      try {
        const res = currentlySaved
          ? await fetch(`/api/saved/${encodeURIComponent(opportunityId)}`, {
              method: 'DELETE',
              headers: {
                Authorization: `Bearer ${token}`,
              },
            })
          : await fetch('/api/saved', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ opportunityId }),
            });

        if (res.status === 401) {
          await refreshAccount();
          return {
            ok: false,
            error: 'Your session has expired. Please log in again.',
          };
        }

        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          item?: SavedOpportunityItem;
        };

        if (!res.ok) {
          return {
            ok: false,
            error:
              json.error ||
              (currentlySaved
                ? 'Could not remove this saved item right now.'
                : 'Could not save this opportunity right now.'),
          };
        }

        if (currentlySaved) {
          setSavedIds((prev) => {
            const next = new Set(prev);
            next.delete(opportunityId);
            return next;
          });
          setSavedItems((prev) =>
            prev.filter((entry) => entry.opportunity.id !== opportunityId)
          );
          triggerReaction(opportunityId, 'removed');
          return { ok: true, saved: false };
        }

        setSavedIds((prev) => new Set(prev).add(opportunityId));
        const newItem =
          json.item ??
          (previewOpportunity
            ? {
                saved_at: new Date().toISOString(),
                opportunity: previewOpportunity,
              }
            : null);

        if (newItem) {
          setSavedItems((prev) => {
            const filtered = prev.filter(
              (entry) => entry.opportunity.id !== opportunityId
            );
            return [newItem, ...filtered];
          });
        }
        triggerReaction(opportunityId, 'saved');
        return { ok: true, saved: true };
      } catch {
        return {
          ok: false,
          error: 'Could not update your saved list right now. Please try again.',
        };
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(opportunityId);
          return next;
        });
      }
    },
    [isVerified, pendingIds, refreshAccount, savedIds, token, triggerReaction]
  );

  const removeSaved = useCallback(
    async (opportunityId: string): Promise<SaveActionResult> => {
      if (!savedIds.has(opportunityId)) {
        return { ok: true, saved: false };
      }
      return toggleSave(opportunityId);
    },
    [savedIds, toggleSave]
  );

  return (
    <SavedContext.Provider
      value={{
        loading,
        savedItems,
        savedIds,
        hiddenOutsideCategoriesCount,
        pendingIds,
        lastReaction,
        error,
        isSaved,
        refreshSaved,
        toggleSave,
        removeSaved,
      }}
    >
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved(): SavedContextValue {
  const ctx = useContext(SavedContext);
  if (!ctx) {
    throw new Error('useSaved must be used inside SavedProvider');
  }
  return ctx;
}
