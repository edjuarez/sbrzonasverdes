import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  getAdminHomeSection,
  getErrorMessage,
  updateAdminHomeSection,
} from "../api/adminApi";
import type { AdminHomeContent, EditableHomeSection } from "../types";

type SectionContent<K extends EditableHomeSection> = AdminHomeContent[K];

export function useSectionEditor<K extends EditableHomeSection>(
  section: K,
  normalize: (
    stored: Partial<SectionContent<K>> | null | undefined,
  ) => SectionContent<K>,
) {
  const [form, setForm] = useState<SectionContent<K> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getAdminHomeSection(section)
      .then((data) => {
        if (active) {
          setForm(normalize(data));
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }

        if (error instanceof ApiError && error.status === 404) {
          setForm(normalize(null));
        } else {
          setLoadError(
            getErrorMessage(error, "No se pudo cargar la sección."),
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [section, normalize]);

  const updateForm = useCallback(
    (
      updater:
        | SectionContent<K>
        | ((current: SectionContent<K>) => SectionContent<K>),
    ) => {
      setSavedMessage(null);
      setSaveError(null);
      setForm((current) => {
        if (current === null) {
          return current;
        }

        return typeof updater === "function"
          ? (updater as (value: SectionContent<K>) => SectionContent<K>)(
              current,
            )
          : updater;
      });
    },
    [],
  );

  const save = useCallback(
    async (next: SectionContent<K>) => {
      setSaving(true);
      setSaveError(null);
      setSavedMessage(null);

      try {
        const updated = await updateAdminHomeSection(section, next);
        setForm(normalize(updated));
        setSavedMessage("Cambios guardados correctamente.");
        return true;
      } catch (error) {
        setSaveError(
          getErrorMessage(error, "No se pudieron guardar los cambios."),
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [section, normalize],
  );

  const clearMessages = useCallback(() => {
    setSaveError(null);
    setSavedMessage(null);
  }, []);

  return {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
    clearMessages,
  };
}
