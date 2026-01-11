import { useState, useEffect, useCallback } from 'react';

interface RecentCase {
  id: string;
  title: string;
  case_number: string;
  viewedAt: number;
}

interface RecentSearch {
  query: string;
  searchedAt: number;
}

const RECENT_CASES_KEY = 'detective-bureau-recent-cases';
const RECENT_SEARCHES_KEY = 'detective-bureau-recent-searches';
const MAX_RECENT_CASES = 5;
const MAX_RECENT_SEARCHES = 5;

export function useRecentItems() {
  const [recentCases, setRecentCases] = useState<RecentCase[]>([]);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const storedCases = localStorage.getItem(RECENT_CASES_KEY);
      if (storedCases) {
        setRecentCases(JSON.parse(storedCases));
      }

      const storedSearches = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (storedSearches) {
        setRecentSearches(JSON.parse(storedSearches));
      }
    } catch (error) {
      console.error('Failed to load recent items from localStorage:', error);
    }
  }, []);

  const addRecentCase = useCallback((caseItem: { id: string; title: string; case_number: string }) => {
    setRecentCases((prev) => {
      // Remove existing entry for this case
      const filtered = prev.filter((c) => c.id !== caseItem.id);
      // Add to front with timestamp
      const updated = [
        { ...caseItem, viewedAt: Date.now() },
        ...filtered,
      ].slice(0, MAX_RECENT_CASES);

      // Persist to localStorage
      try {
        localStorage.setItem(RECENT_CASES_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Failed to save recent cases:', error);
      }

      return updated;
    });
  }, []);

  const addRecentSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) return;

    setRecentSearches((prev) => {
      // Remove existing entry for this query (case-insensitive)
      const filtered = prev.filter((s) => s.query.toLowerCase() !== trimmed.toLowerCase());
      // Add to front with timestamp
      const updated = [
        { query: trimmed, searchedAt: Date.now() },
        ...filtered,
      ].slice(0, MAX_RECENT_SEARCHES);

      // Persist to localStorage
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Failed to save recent searches:', error);
      }

      return updated;
    });
  }, []);

  const clearRecentCases = useCallback(() => {
    setRecentCases([]);
    localStorage.removeItem(RECENT_CASES_KEY);
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  }, []);

  return {
    recentCases,
    recentSearches,
    addRecentCase,
    addRecentSearch,
    clearRecentCases,
    clearRecentSearches,
  };
}
