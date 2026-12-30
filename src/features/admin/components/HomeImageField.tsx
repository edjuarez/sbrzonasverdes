import { useRef, useState, type ChangeEvent } from "react";
import { FiImage, FiTrash2, FiUpload } from "react-icons/fi";
import { getErrorMessage, uploadHomeMedia } from "../api/adminApi";
import { getMediaUrl } from "../../home/services/homeService";
import { IMAGE_ACCEPT, validateImageFile } from "../mediaRules";
import { labelClass } from "../styles";
import { Button, Spinner } from "./AdminUi";

interface HomeImageFieldProps {
  value: string | null;
  onChange: (key: string | null) => void;
  section: "hero" | "about" | "services";
  onUploaded: (key: string) => void;
  label?: string;
  required?: boolean;
  helpText?: string;
  previewClassName?: string;
}

export function HomeImageField({
  value,
  onChange,
  section,
  onUploaded,
  label,
  required,
  helpText,
  previewClassName = "aspect-video",
}: HomeImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPicker = () => {
    inputRef.current?.click();
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setUploading(true);

    try {
      const uploaded = await uploadHomeMedia(section, file);
      onUploaded(uploaded.key);
      onChange(uploaded.key);
    } catch (uploadError) {
      setError(
        getErrorMessage(uploadError, "No se pudo subir la imagen."),
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      {label && (
        <span className={labelClass}>
          {label}
          {required && <span className="text-error"> *</span>}
        </span>
      )}

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        {value ? (
          <div>
            <div className="relative">
              <img
                src={getMediaUrl(value)}
                alt="Vista previa de la imagen"
                className={`${previewClassName} w-full object-cover`}
              />

              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <Spinner size={24} />
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border bg-surface p-3">
              <Button
                variant="secondary"
                size="sm"
                loading={uploading}
                onClick={openPicker}
              >
                <FiUpload size={14} />
                Reemplazar
              </Button>

              <Button
                variant="ghost"
                size="sm"
                disabled={uploading}
                onClick={() => onChange(null)}
              >
                <FiTrash2 size={14} />
                Quitar
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openPicker}
            disabled={uploading}
            className="flex w-full flex-col items-center justify-center gap-2 px-4 py-10 text-center text-muted transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading ? <Spinner size={24} /> : <FiImage size={26} />}
            <span className="text-sm font-medium text-text">
              {uploading ? "Subiendo imagen..." : "Subir imagen"}
            </span>
            <span className="text-xs">
              JPG, PNG, WebP, AVIF o GIF. Máx. 10 MB.
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={handleFile}
        disabled={uploading}
      />

      {error && (
        <p className="mt-1.5 text-xs text-error" role="alert">
          {error}
        </p>
      )}

      {helpText && !error && (
        <p className="mt-1.5 text-xs text-muted">{helpText}</p>
      )}
    </div>
  );
}
