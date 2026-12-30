import { useState, type FormEvent } from "react";
import { FiEye, FiEyeOff, FiSave, FiTrash2 } from "react-icons/fi";
import {
  getErrorMessage,
  updateAdminContentSection,
} from "../api/adminApi";
import { useUploadTracker } from "../hooks/useUploadTracker";
import type { AdminContentSection } from "../types";
import { Button } from "./AdminUi";
import {
  ContentSectionFormFields,
  type ContentSectionFormValues,
} from "./ContentSectionFormFields";

interface ContentSectionAdminItemProps {
  item: AdminContentSection;
  index: number;
  disabled?: boolean;
  onUpdated: (item: AdminContentSection) => void;
  onRequestDelete: (item: AdminContentSection) => void;
  onMessage: (message: string) => void;
}

function valuesFromItem(item: AdminContentSection): ContentSectionFormValues {
  return {
    title: item.title,
    description: item.description,
    image_key: item.image_key,
    image_alt: item.image_alt ?? "",
    media_position: item.media_position,
    text_alignment: item.text_alignment,
    presentation: item.presentation,
  };
}

function statusBadgeClass(status: AdminContentSection["status"]) {
  return status === "published"
    ? "bg-success/10 text-success"
    : "bg-background text-muted";
}

export function ContentSectionAdminItem({
  item,
  index,
  disabled = false,
  onUpdated,
  onRequestDelete,
  onMessage,
}: ContentSectionAdminItemProps) {
  const [values, setValues] = useState(() => valuesFromItem(item));
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const { trackKey, cleanupAfterSave } = useUploadTracker();

  const busy = disabled || saving || toggling || imageUploading;
  const dirty =
    values.title.trim() !== item.title ||
    values.description.trim() !== item.description ||
    values.image_key !== item.image_key ||
    values.image_alt.trim() !== (item.image_alt ?? "") ||
    values.media_position !== item.media_position ||
    values.text_alignment !== item.text_alignment ||
    values.presentation !== item.presentation;

  const handleChange = (patch: Partial<ContentSectionFormValues>) => {
    setLocalError(null);
    setValues((current) => ({ ...current, ...patch }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (busy) {
      return;
    }

    setLocalError(null);

    if (!values.title.trim() || !values.description.trim()) {
      setLocalError("Completá el título y la descripción.");
      return;
    }

    setSaving(true);

    try {
      const updated = await updateAdminContentSection(item.id, {
        title: values.title.trim(),
        description: values.description.trim(),
        image_key: values.image_key,
        image_alt: values.image_alt.trim(),
        media_position: values.media_position,
        text_alignment: values.text_alignment,
        presentation: values.presentation,
      });
      setValues(valuesFromItem(updated));
      onUpdated(updated);
      await cleanupAfterSave();
      onMessage("Cambios de la sección guardados.");
    } catch (error) {
      setLocalError(
        getErrorMessage(error, "No se pudieron guardar los cambios."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (busy) {
      return;
    }

    setLocalError(null);
    setToggling(true);

    try {
      const nextStatus =
        item.status === "published" ? "draft" : "published";
      const updated = await updateAdminContentSection(item.id, {
        status: nextStatus,
      });
      onUpdated(updated);
      onMessage(
        nextStatus === "published"
          ? "Sección visible en el sitio."
          : "Sección oculta en el sitio.",
      );
    } catch (error) {
      setLocalError(
        getErrorMessage(error, "No se pudo cambiar la visibilidad."),
      );
    } finally {
      setToggling(false);
    }
  };

  return (
    <article className="rounded-xl border border-border bg-background/60 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-primary">
            Sección {index + 1}
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(
              item.status,
            )}`}
          >
            {item.status === "published" ? "Visible" : "Oculto"}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <ContentSectionFormFields
          values={values}
          idPrefix={`content-section-${item.id}`}
          pageKey={item.page_key}
          disabled={busy}
          onChange={handleChange}
          onUploaded={trackKey}
          onUploadingChange={setImageUploading}
        />

        {localError && (
          <p className="mt-4 text-xs text-error" role="alert">
            {localError}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            variant="secondary"
            size="sm"
            loading={toggling}
            onClick={() => {
              void handleToggleStatus();
            }}
            disabled={busy}
          >
            {!toggling &&
              (item.status === "published" ? (
                <FiEyeOff size={14} />
              ) : (
                <FiEye size={14} />
              ))}
            {item.status === "published" ? "Ocultar" : "Mostrar"}
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => onRequestDelete(item)}
              className="text-error hover:bg-error/10 hover:text-error"
            >
              <FiTrash2 size={14} />
              Eliminar
            </Button>

            <Button
              type="submit"
              size="sm"
              loading={saving}
              disabled={busy || !dirty}
            >
              {!saving && <FiSave size={14} />}
              Guardar
            </Button>
          </div>
        </div>
      </form>
    </article>
  );
}
