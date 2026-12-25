import { useEffect, useRef, useState } from 'react';

export function useAutoSave(data, onSave, delay = 2000) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [error, setError] = useState(null);
  const initialRender = useRef(true);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    setIsSaving(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        await onSave(data);
        setLastSaved(new Date());
      } catch (err) {
        console.error('Auto-save error:', err);
        setError(err.message || 'Auto-save failed');
      } finally {
        setIsSaving(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [data, delay]);

  return { isSaving, lastSaved, error };
}
