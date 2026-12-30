import { useEffect, useState, type FormEvent } from "react";
import { FiImage, FiPlus } from "react-icons/fi";
import {
  createAdminContentSection,
  deleteAdminContentSection,
  getAdminContentSections,
  getErrorMessage,
} from "../api/adminApi";
import { useUploadTracker } from "../hooks/useUploadTracker";
import { cardClass, inputClass } from "../styles";
import type {
  AdminContentSection,
  AdminContentSectionSlot,
} from "../types";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  LoadingBlock,
} from "./AdminUi";
import { ContentSectionAdminItem } from "./ContentSectionAdminItem";
import {
  ContentSectionFormFields,
  type ContentSectionFormValues,
} from "./ContentSectionFormFields";

interface PageContentSectionsManagerProps {
  pageKey: string;
}

function emptyFormValues(): ContentSectionFormValues {
  return {
    title: "",
    description: "",
    image_key: null,
    image_alt: "",
    media_position: "left",
    text_alignment: "left",
    presentation: "plain",
  };
}

export function PageContentSectionsManager({
  pageKey,
}: PageContentSectionsManagerProps) {
  const [slots, setSlots] = useState<AdminContentSectionSlot[]>([]);
  const [sections, setSections] = useState<AdminContentSection[]>([]);
  const [slotKey, setSlotKey] = useState("");
  const [createValues, setCreateValues] =
    useState<ContentSectionFormValues>(emptyFormValues);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] =
    useState<AdminContentSection | null>(null);
  const { trackKey, cleanupAfterSave } = useUploadTracker();

  useEffect(() => {
    let active = true;

    getAdminContentSections(pageKey)
      .then((data) => {
        if (!active) {
          return;
        }

        setSlots(data.slots);
        setSections(data.sections);
        setSlotKey((current) =>
          data.slots.some((slot) => slot.key === current)
            ? current
            : (data.slots[0]?.key ?? ""),
        );
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(
            getErrorMessage(err, "No se pudieron cargar las secciones adicionales."),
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
  }, [pageKey, reloadKey]);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (creating || imageUploading) {
      return;
    }

    setError(null);
    setMessage(null);

    if (!slotKey) {
      setError("No hay un punto de inserción habilitado para esta página.");
      return;
    }

    if (!createValues.title.trim() || !createValues.description.trim()) {
      setError("Completá el título y la descripción de la sección.");
      return;
    }

    setCreating(true);

    try {
      const created = await createAdminContentSection({
        page_key: pageKey,
        slot_key: slotKey,
        title: createValues.title.trim(),
        description: createValues.description.trim(),
        image_key: createValues.image_key,
        image_alt: createValues.image_alt.trim(),
        media_position: createValues.media_position,
        text_alignment: createValues.text_alignment,
        presentation: createValues.presentation,
      });
      setSections((current) => [...current, created]);
      setCreateValues(emptyFormValues());
      await cleanupAfterSave();
      setMessage("Sección creada como oculta.");
    } catch (err) {
      setError(
        getErrorMessage(err, "No se pudo crear la sección."),
      );
    } finally {
      setCreating(false);
    }
  };

  const handleUpdated = (updated: AdminContentSection) => {
    setSections((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
  };

  const confirmDelete = async () => {
    if (!itemToDelete || deleting) {
      return;
    }

    setDeleting(true);
    setError(null);
    setMessage(null);

    try {
      const deletedId = itemToDelete.id;
      await deleteAdminContentSection(deletedId);
      setSections((current) =>
        current.filter((item) => item.id !== deletedId),
      );
      setItemToDelete(null);
      setMessage("Sección eliminada.");
    } catch (err) {
      setItemToDelete(null);
      setError(getErrorMessage(err, "No se pudo eliminar la sección."));
    } finally {
      setDeleting(false);
    }
  };

  const selectedSlot =
    slots.find((slot) => slot.key === slotKey) ?? slots[0] ?? null;

  return (
    <section className={`${cardClass} mt-6`}>
      <div className="mb-5">
        <h2 className="text-lg font-medium text-primary">
          Secciones adicionales
        </h2>
        <p className="mt-1 text-sm text-muted">
          Agregá contenido adicional en los puntos habilitados de esta página.
          Las secciones nuevas se crean ocultas y solo se muestran cuando las
          hagas visibles.
        </p>
      </div>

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

      {loading ? (
        <LoadingBlock label="Cargando secciones adicionales..." />
      ) : loadError ? (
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
      ) : (
        <>
          <div className="mb-6 rounded-xl border border-border bg-background/60 p-4">
            <h3 className="text-sm font-semibold text-primary">
              Agregar sección
            </h3>

            <form onSubmit={handleCreate} className="mt-4 space-y-5">
              <Field
                label="Punto de inserción"
                htmlFor={`content-section-slot-${pageKey}`}
              >
                <select
                  id={`content-section-slot-${pageKey}`}
                  className={inputClass}
                  value={selectedSlot?.key ?? ""}
                  onChange={(event) => setSlotKey(event.target.value)}
                  disabled={creating || slots.length <= 1}
                >
                  {slots.map((slot) => (
                    <option key={slot.key} value={slot.key}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </Field>

              <ContentSectionFormFields
                values={createValues}
                idPrefix={`content-section-create-${pageKey}`}
                pageKey={pageKey}
                disabled={creating}
                onChange={(patch) => {
                  setError(null);
                  setCreateValues((current) => ({ ...current, ...patch }));
                }}
                onUploaded={trackKey}
                onUploadingChange={setImageUploading}
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={creating}
                  disabled={
                    creating || imageUploading || slots.length === 0
                  }
                  className="w-full sm:w-auto"
                >
                  {!creating && <FiPlus size={16} />}
                  Agregar sección
                </Button>
              </div>
            </form>
          </div>

          {sections.length === 0 ? (
            <EmptyState
              icon={<FiImage size={30} />}
              title="Todavía no hay secciones adicionales"
              description="Creá la primera sección para sumar contenido a esta página. Quedará oculta hasta que la muestres."
            />
          ) : (
            <div className="space-y-4">
              {sections.map((section, index) => (
                <ContentSectionAdminItem
                  key={section.id}
                  item={section}
                  index={index}
                  disabled={deleting}
                  onUpdated={handleUpdated}
                  onRequestDelete={setItemToDelete}
                  onMessage={(nextMessage) => {
                    setError(null);
                    setMessage(nextMessage);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={itemToDelete !== null}
        title="Eliminar sección"
        message={
          itemToDelete
            ? `Se eliminará «${itemToDelete.title}» de la página junto con su imagen si ya no está siendo usada en otro lugar. Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar sección"
        loading={deleting}
        onCancel={() => {
          if (!deleting) {
            setItemToDelete(null);
          }
        }}
        onConfirm={() => {
          void confirmDelete();
        }}
      />
    </section>
  );
}
