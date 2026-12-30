import { useCallback, useEffect, useRef } from "react";
import { cleanupAdminMedia } from "../api/adminApi";

export function useUploadTracker() {
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const keys = keysRef.current;

    return () => {
      const pending = [...keys];
      keys.clear();

      if (pending.length > 0) {
        void cleanupAdminMedia(pending, true).catch(() => undefined);
      }
    };
  }, []);

  const trackKey = useCallback((key: string) => {
    keysRef.current.add(key);
  }, []);

  const cleanupAfterSave = useCallback(async () => {
    const pending = [...keysRef.current];
    keysRef.current.clear();

    if (pending.length === 0) {
      return;
    }

    await cleanupAdminMedia(pending).catch(() => undefined);
  }, []);

  return { trackKey, cleanupAfterSave };
}
