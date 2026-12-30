import { useRef, useState, type ChangeEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiRefreshCw,
  FiSave,
  FiTrash2,
} from "react-icons/fi";
import {
  getErrorMessage,
  replaceAdminWorkMedia,
  updateAdminWorkMediaAlt,
} from "../api/adminApi";
import { MEDIA_ACCEPT, validateWorkMediaFile } from "../mediaRules";
import { iconButtonClass, labelClass } from "../styles";
import type { AdminWork, AdminWorkMedia } from "../types";
import { Button, TextInput } from "./AdminUi";

interface WorkMediaItemProps {
  workId: string;
  media: AdminWorkMedia;
  index: number;
  total: number;
  disabled?: boolean;
  onUpdated: (work: AdminWork) => void;
  onMove: (mediaId: string, direction: -1 | 1) => void;
  onRequestDelete: (media: AdminWorkMedia) => void;
}

export function WorkMediaItem({
  workId,
  media,
  index,
  total,
  disabled = false,
  onUpdated,
  onMove,
  onRequestDelete,
}: WorkMediaItemProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState(media.alt_text ?? "");
  const [savingAlt, setSavingAlt] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const dirty = alt.trim() !== (media.alt_text ?? "");
  const busy = disabled || savingAlt || replacing;

  const handleSaveAlt = async () => {
    if (busy || !dirty) {
      return;
    }

    setLocalError(null);
    setSavingAlt(true);

    try {
      const trimmed = alt.trim();
      const updated = await updateAdminWorkMediaAlt(workId, media.id, trimmed);
      setAlt(trimmed);
      onUpdated(updated);
    } catch (error) {
      setLocalError(
        getErrorMessage(error, "No se pudo guardar el texto alternativo."),
      );
    } finally {
      setSavingAlt(false);
    }
  };

  const handleReplace = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validationError = validateWorkMediaFile(file);

    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setLocalError(null);
    setReplacing(true);

    try {
      const updated = await replaceAdminWorkMedia(workId, media.id, file);
      onUpdated(updated);
    } catch (error) {
      setLocalError(
        getErrorMessage(error, "No se pudo reemplazar el archivo."),
      );
    } finally {
      setReplacing(false);
    }
  };

  return (
    <article className="rounded-xl border border-border bg-background/60 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-primary">
          Archivo {index + 1}
        </p>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
          {media.media_type === "video" ? "Video" : "Imagen"}
        </span>
      </div>

      <div className="mb-4 overflow-hidden rounded-lg border border-border bg-black">
        {media.media_type === "image" ? (
          <img
            src={media.url}
            alt={media.alt_text ?? `Archivo ${index + 1}`}
            className="aspect-video w-full object-cover"
            loading="lazy"
          />
        ) : (
          <video
            src={media.url}
            controls
            preload="metadata"
            className="aspect-video w-full bg-black object-contain"
          />
        )}
      </div>

      <div>
        <label
          htmlFor={`work-media-alt-${media.id}`}
          className={labelClass}
        >
          Texto alternativo / descripción
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <TextInput
            id={`work-media-alt-${media.id}`}
            value={alt}
            maxLength={200}
            onChange={(event) => {
              setLocalError(null);
              setAlt(event.target.value);
            }}
            disabled={busy}
            placeholder={
              media.media_type === "video"
                ? "Describí brevemente el video"
                : "Describí brevemente la imagen"
            }
          />
          <Button
            variant="secondary"
            onClick={() => {
              void handleSaveAlt();
            }}
            loading={savingAlt}
            disabled={busy || !dirty}
            className="shrink-0"
          >
            {!savingAlt && <FiSave size={15} />}
            Guardar texto
          </Button>
        </div>
      </div>

      {localError && (
        <p className="mt-2 text-xs text-error" role="alert">
          {localError}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <button
          type="button"
          className={iconButtonClass}
          onClick={() => onMove(media.id, -1)}
          disabled={busy || index === 0}
          aria-label={`Mover archivo ${index + 1} hacia arriba`}
        >
          <FiArrowUp size={16} />
        </button>

        <button
          type="button"
          className={iconButtonClass}
          onClick={() => onMove(media.id, 1)}
          disabled={busy || index === total - 1}
          aria-label={`Mover archivo ${index + 1} hacia abajo`}
        >
          <FiArrowDown size={16} />
        </button>

        <Button
          variant="secondary"
          size="sm"
          loading={replacing}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {!replacing && <FiRefreshCw size={14} />}
          Reemplazar
        </Button>

        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => onRequestDelete(media)}
          className="text-error hover:bg-error/10 hover:text-error"
        >
          <FiTrash2 size={14} />
          Eliminar
        </Button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={MEDIA_ACCEPT}
        className="hidden"
        onChange={handleReplace}
        disabled={busy}
      />

      <p className="mt-3 text-[11px] text-muted">
        Imágenes hasta 10 MB. Videos hasta 50 MB.
      </p>
    </article>
  );
}
