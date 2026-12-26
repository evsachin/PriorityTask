import { useState, useEffect, useCallback } from 'react';
import { readStorage, writeStorage } from '../utils/storage';

/**
 * Reusable React hook synced with localStorage.
 * Safely handles missing/corrupted JSON and functional updates.
 */
export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    const fallback = typeof initialValue === 'function' ? initialValue() : initialValue;
    return readStorage(key, fallback);
  });

  const setValue = useCallback(
    (valueOrUpdater) => {
      setStoredValue((prev) => {
        const nextValue =
          typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
        writeStorage(key, nextValue);
        return nextValue;
      });
    },
    [key]
  );

  // Sync if another tab updates the same localStorage key
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== key) return;
      const fallback = typeof initialValue === 'function' ? initialValue() : initialValue;
      setStoredValue(readStorage(key, fallback));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return [storedValue, setValue];
}
