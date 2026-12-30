import { useState, type FormEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiEye,
  FiEyeOff,
  FiImage,
  FiSave,
  FiTrash2,
  FiVideo,
} from "react-icons/fi";
import {
  getErrorMessage,
  updateAdminGalleryItem,
} from "../api/adminApi";
import { iconButtonClass } from "../styles";
import type { AdminGalleryItem } from "../types";
import { Button, Field, TextArea, TextInput } from "./AdminUi";

interface GalleryAdminItemProps {
  item: AdminGalleryItem;
  index: number;
  total: number;
  disabled?: boolean;
  onUpdated: (item: AdminGalleryItem) => void;
  onMove: (itemId: string, direction: -1 | 1) => void;
  onRequestDelete: (item: AdminGalleryItem) => void;
  onMessage: (message: string) => void;
}

function statusBadgeClass(status: AdminGalleryItem["status"]) {
  return status === "published"
    ? "bg-success/10 text-success"
    : "bg-background text-muted";
}

export function GalleryAdminItem({
  item,
  index,
  total,
  disabled = false,
  onUpdated,
  onMove,
  onRequestDelete,
  onMessage,
}: GalleryAdminItemProps) {
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const busy = disabled || saving || toggling;
  const dirty =
    title.trim() !== item.title ||
    description.trim() !== (item.description ?? "");
  const isVideo = item.media_type === "video";

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (busy) {
      return;
    }

    setLocalError(null);

    if (isVideo && !title.trim()) {
      setLocalError("El título es obligatorio para los videos.");
      return;
    }

    setSaving(true);

    try {
      const updated = await updateAdminGalleryItem(item.id, {
        title: title.trim(),
        description: description.trim(),
      });
      setTitle(updated.title);
      setDescription(updated.description ?? "");
      onUpdated(updated);
      onMessage("Cambios del elemento guardados.");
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
      const nextStatus = item.status === "published" ? "draft" : "published";
      const updated = await updateAdminGalleryItem(item.id, {
        status: nextStatus,
      });
      onUpdated(updated);
      onMessage(
        nextStatus === "published"
          ? "Elemento publicado."
          : "Elemento despublicado.",
      );
    } catch (error) {
      setLocalError(
        getErrorMessage(error, "No se pudo cambiar el estado del elemento."),
      );
    } finally {
      setToggling(false);
    }
  };

  return (
    <article className="rounded-xl border border-border bg-background/60 p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-primary">
            Elemento {index + 1}
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
            {isVideo ? <FiVideo size={12} /> : <FiImage size={12} />}
            {isVideo ? "Video" : "Imagen"}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(
              item.status,
            )}`}
          >
            {item.status === "published" ? "Publicado" : "Borrador"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={iconButtonClass}
            onClick={() => onMove(item.id, -1)}
            disabled={busy || index === 0}
            aria-label={`Mover elemento ${index + 1} hacia arriba`}
          >
            <FiArrowUp size={16} />
          </button>

          <button
            type="button"
            className={iconButtonClass}
            onClick={() => onMove(item.id, 1)}
            disabled={busy || index === total - 1}
            aria-label={`Mover elemento ${index + 1} hacia abajo`}
          >
            <FiArrowDown size={16} />
          </button>
        </div>
      </div>

      <div className="mb-4 overflow-hidden rounded-lg border border-border bg-black">
        {isVideo ? (
          <video
            src={item.url}
            controls
            preload="metadata"
            playsInline
            className="aspect-video w-full bg-black object-contain"
          />
        ) : (
          <img
            src={item.url}
            alt={item.title}
            loading="lazy"
            className="aspect-video w-full object-cover"
          />
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <Field
          label="Título"
          htmlFor={`gallery-item-${item.id}-title`}
          required={isVideo}
        >
          <TextInput
            id={`gallery-item-${item.id}-title`}
            value={title}
            maxLength={150}
            onChange={(event) => {
              setLocalError(null);
              setTitle(event.target.value);
            }}
            disabled={busy}
            placeholder={
              isVideo ? "Título del video" : "Título de la imagen (opcional)"
            }
          />
        </Field>

        <Field
          label="Descripción"
          htmlFor={`gallery-item-${item.id}-description`}
        >
          <TextArea
            id={`gallery-item-${item.id}-description`}
            rows={3}
            value={description}
            maxLength={2000}
            onChange={(event) => {
              setLocalError(null);
              setDescription(event.target.value);
            }}
            disabled={busy}
            placeholder="Descripción del elemento (opcional)"
          />
        </Field>

        {localError && (
          <p className="text-xs text-error" role="alert">
            {localError}
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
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
            {item.status === "published" ? "Despublicar" : "Publicar"}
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
