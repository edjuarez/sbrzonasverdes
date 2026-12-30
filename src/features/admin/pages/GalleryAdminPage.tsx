import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  FiImage,
  FiSave,
  FiUpload,
} from "react-icons/fi";
import {
  deleteAdminGalleryItem,
  getAdminGallery,
  getErrorMessage,
  reorderAdminGalleryItems,
  updateAdminGallerySettings,
  uploadAdminGalleryItem,
} from "../api/adminApi";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  LoadingBlock,
  PageHeader,
  TextArea,
  TextInput,
} from "../components/AdminUi";
import { GalleryAdminItem } from "../components/GalleryAdminItem";
import {
  IMAGE_ACCEPT,
  IMAGE_TYPES,
  VIDEO_ACCEPT,
  VIDEO_TYPES,
  validateWorkMediaFile,
} from "../mediaRules";
import { cardClass } from "../styles";
import type { AdminGalleryItem as GalleryItem } from "../types";

export default function GalleryAdminPage() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingType, setUploadingType] = useState<
    "image" | "video" | null
  >(null);
  const [ordering, setOrdering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<GalleryItem | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    getAdminGallery()
      .then((data) => {
        if (!active) {
          return;
        }

        setTitle(data.title);
        setDescription(data.description);
        setItems(data.items);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(
            getErrorMessage(err, "No se pudo cargar la galería."),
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
  }, [reloadKey]);

  const uploading = uploadingType !== null;
  const listBusy = uploading || ordering || deleting;

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (savingSettings || listBusy) {
      return;
    }

    setError(null);
    setMessage(null);

    if (!title.trim() || !description.trim()) {
      setError("Completá el título y la descripción de la galería.");
      return;
    }

    setSavingSettings(true);

    try {
      const updated = await updateAdminGallerySettings({
        title: title.trim(),
        description: description.trim(),
      });
      setTitle(updated.title);
      setDescription(updated.description);
      setMessage("Textos de la galería guardados correctamente.");
    } catch (err) {
      setError(
        getErrorMessage(err, "No se pudieron guardar los textos."),
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadFiles = async (
    event: ChangeEvent<HTMLInputElement>,
    expectedType: "image" | "video",
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (files.length === 0 || uploading) {
      return;
    }

    for (const file of files) {
      if (
        expectedType === "image" &&
        !IMAGE_TYPES.includes(file.type)
      ) {
        setError(
          `${file.name}: Formato de imagen no permitido. Usá JPG, PNG, WebP, AVIF o GIF.`,
        );
        return;
      }

      if (
        expectedType === "video" &&
        !VIDEO_TYPES.includes(file.type)
      ) {
        setError(
          `${file.name}: Formato de video no permitido. Usá MP4 o WebM.`,
        );
        return;
      }

      const validationError = validateWorkMediaFile(file);

      if (validationError) {
        setError(`${file.name}: ${validationError}`);
        return;
      }
    }

    setUploadingType(expectedType);
    setError(null);
    setMessage(null);
    let uploadedCount = 0;
    let failed = false;

    try {
      for (const file of files) {
        try {
          const baseName = file.name.replace(/\.[^.]+$/, "").trim();
          const itemTitle = (
            expectedType === "video" ? baseName || "Sin título" : baseName
          ).slice(0, 150);
          const created = await uploadAdminGalleryItem(file, itemTitle);
          setItems((current) => [...current, created]);
          uploadedCount += 1;
        } catch (err) {
          failed = true;
          setError(
            `${file.name}: ${getErrorMessage(
              err,
              "No se pudo subir el archivo.",
            )}`,
          );
          break;
        }
      }

      if (uploadedCount > 0 && !failed) {
        setMessage(
          uploadedCount === 1
            ? "Elemento subido como borrador."
            : `${uploadedCount} elementos subidos como borradores.`,
        );
      }
    } finally {
      setUploadingType(null);
    }
  };

  const handleUpdatedItem = (updated: GalleryItem) => {
    setItems((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
  };

  const handleMoveItem = async (itemId: string, direction: -1 | 1) => {
    if (listBusy || savingSettings) {
      return;
    }

    const index = items.findIndex((item) => item.id === itemId);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= items.length) {
      return;
    }

    const ids = items.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];

    setOrdering(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await reorderAdminGalleryItems(ids);
      setItems(updated.items);
      setMessage("Orden de la galería actualizado.");
    } catch (err) {
      setError(
        getErrorMessage(err, "No se pudo cambiar el orden de la galería."),
      );
    } finally {
      setOrdering(false);
    }
  };

  const confirmDeleteItem = async () => {
    if (!itemToDelete || deleting) {
      return;
    }

    setDeleting(true);
    setError(null);
    setMessage(null);

    try {
      const deletedId = itemToDelete.id;
      await deleteAdminGalleryItem(deletedId);
      setItems((current) =>
        current.filter((item) => item.id !== deletedId),
      );
      setItemToDelete(null);
      setMessage("Elemento eliminado.");
    } catch (err) {
      setItemToDelete(null);
      setError(
        getErrorMessage(err, "No se pudo eliminar el elemento."),
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingBlock label="Cargando galería..." />;
  }

  if (loadError) {
    return (
      <div>
        <PageHeader title="Galería" />
        <div className="space-y-3">
          <Alert tone="error">{loadError}</Alert>
          <Button
            variant="secondary"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((key) => key + 1);
            }}
          >
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  const imageCount = items.filter(
    (item) => item.media_type === "image",
  ).length;
  const videoCount = items.length - imageCount;

  return (
    <div>
      <PageHeader
        title="Galería"
        description="Administrá el título, la descripción y los archivos de la galería pública. Solo los elementos publicados se muestran en el sitio."
      />

      <div className="mb-5 space-y-3">
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {message && (
          <Alert tone="success" onClose={() => setMessage(null)}>
            {message}
          </Alert>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className={`${cardClass} mb-6`}>
        <h2 className="mb-5 text-lg font-medium text-primary">
          Contenido de la página
        </h2>

        <div className="space-y-5">
          <Field label="Título" htmlFor="gallery-title" required>
            <TextInput
              id="gallery-title"
              value={title}
              maxLength={200}
              onChange={(event) => {
                setError(null);
                setMessage(null);
                setTitle(event.target.value);
              }}
              disabled={savingSettings || listBusy}
              placeholder="Título de la página Galería"
            />
          </Field>

          <Field
            label="Descripción"
            htmlFor="gallery-description"
            required
          >
            <TextArea
              id="gallery-description"
              rows={3}
              value={description}
              maxLength={2000}
              onChange={(event) => {
                setError(null);
                setMessage(null);
                setDescription(event.target.value);
              }}
              disabled={savingSettings || listBusy}
              placeholder="Descripción de la galería"
            />
          </Field>
        </div>

        <div className="mt-6 flex justify-end">
          <Button
            type="submit"
            loading={savingSettings}
            disabled={listBusy}
            className="w-full sm:w-auto"
          >
            {!savingSettings && <FiSave size={16} />}
            Guardar textos
          </Button>
        </div>
      </form>

      <section className={cardClass}>
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-medium text-primary">Elementos</h2>
            <p className="mt-1 text-sm text-muted">
              {items.length} elemento{items.length === 1 ? "" : "s"} ({imageCount}{" "}
              imagen{imageCount === 1 ? "" : "es"} y {videoCount} video
              {videoCount === 1 ? "" : "s"}). Imágenes hasta 10 MB y videos
              hasta 50 MB. El orden de la lista es el orden en el sitio.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              loading={uploadingType === "image"}
              onClick={() => imageInputRef.current?.click()}
              disabled={listBusy || savingSettings}
            >
              {uploadingType !== "image" && <FiUpload size={16} />}
              Subir imagen
            </Button>

            <Button
              variant="secondary"
              loading={uploadingType === "video"}
              onClick={() => videoInputRef.current?.click()}
              disabled={listBusy || savingSettings}
            >
              {uploadingType !== "video" && <FiUpload size={16} />}
              Subir video
            </Button>
          </div>
        </div>

        <input
          ref={imageInputRef}
          type="file"
          multiple
          accept={IMAGE_ACCEPT}
          className="hidden"
          onChange={(event) => {
            void handleUploadFiles(event, "image");
          }}
          disabled={listBusy || savingSettings}
        />

        <input
          ref={videoInputRef}
          type="file"
          multiple
          accept={VIDEO_ACCEPT}
          className="hidden"
          onChange={(event) => {
            void handleUploadFiles(event, "video");
          }}
          disabled={listBusy || savingSettings}
        />

        {items.length === 0 ? (
          <EmptyState
            icon={<FiImage size={30} />}
            title="Todavía no hay elementos en la galería"
            description="Subí imágenes o videos para comenzar a armar la galería pública. Se guardan como borradores hasta que los publiques."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="secondary"
                  loading={uploadingType === "image"}
                  onClick={() => imageInputRef.current?.click()}
                  disabled={listBusy || savingSettings}
                >
                  {uploadingType !== "image" && <FiUpload size={16} />}
                  Subir imagen
                </Button>
                <Button
                  variant="secondary"
                  loading={uploadingType === "video"}
                  onClick={() => videoInputRef.current?.click()}
                  disabled={listBusy || savingSettings}
                >
                  {uploadingType !== "video" && <FiUpload size={16} />}
                  Subir video
                </Button>
              </div>
            }
          />
        ) : (
          <div className="space-y-4">
            {items.map((item, index) => (
              <GalleryAdminItem
                key={item.id}
                item={item}
                index={index}
                total={items.length}
                disabled={listBusy || savingSettings}
                onUpdated={handleUpdatedItem}
                onMove={(itemId, direction) => {
                  void handleMoveItem(itemId, direction);
                }}
                onRequestDelete={setItemToDelete}
                onMessage={(nextMessage) => {
                  setError(null);
                  setMessage(nextMessage);
                }}
              />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={itemToDelete !== null}
        title="Eliminar elemento"
        message={
          itemToDelete
            ? `Se eliminará «${
                itemToDelete.title || "Sin título"
              }» de la galería junto con su archivo. Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar elemento"
        loading={deleting}
        onCancel={() => {
          if (!deleting) {
            setItemToDelete(null);
          }
        }}
        onConfirm={() => {
          void confirmDeleteItem();
        }}
      />
    </div>
  );
}
