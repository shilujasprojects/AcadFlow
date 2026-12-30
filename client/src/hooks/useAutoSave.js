import { useEffect, useRef, useState } from 'react';

export function useAutoSave(data, onSave, delay = 2000) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [error, setError] = useState(null);
  const initialRender = useRef(true);
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    setIsSaving(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        await onSaveRef.current(data);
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
