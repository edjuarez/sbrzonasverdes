import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  FiEye,
  FiEyeOff,
  FiFolder,
  FiImage,
  FiPlus,
  FiSave,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import {
  createAdminWork,
  deleteAdminWork,
  deleteAdminWorkMedia,
  getErrorMessage,
  listAdminWorks,
  reorderAdminWorkMedia,
  updateAdminWork,
  uploadAdminWorkMedia,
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
import { WorkMediaItem } from "../components/WorkMediaItem";
import { MEDIA_ACCEPT, validateWorkMediaFile } from "../mediaRules";
import { cardClass } from "../styles";
import type {
  AdminWork,
  AdminWorkMedia,
  AdminWorkStatus,
} from "../types";

function statusBadgeClass(status: AdminWorkStatus) {
  return status === "published"
    ? "bg-success/10 text-success"
    : "bg-background text-muted";
}

export default function ProjectsAdminPage() {
  const [works, setWorks] = useState<AdminWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creatingSaving, setCreatingSaving] = useState(false);
  const [metaSaving, setMetaSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [orderingMedia, setOrderingMedia] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editorMessage, setEditorMessage] = useState<string | null>(null);
  const [workToDelete, setWorkToDelete] = useState<AdminWork | null>(null);
  const [deletingWork, setDeletingWork] = useState(false);
  const [mediaToDelete, setMediaToDelete] = useState<AdminWorkMedia | null>(
    null,
  );
  const [deletingMedia, setDeletingMedia] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    listAdminWorks()
      .then((loaded) => {
        if (!active) {
          return;
        }

        setWorks(loaded);

        if (loaded.length > 0) {
          const first = loaded[0];
          setSelectedId(first.id);
          setDraftTitle(first.title);
          setDraftDescription(first.description ?? "");
        } else {
          setSelectedId(null);
          setDraftTitle("");
          setDraftDescription("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            getErrorMessage(error, "No se pudieron cargar los trabajos."),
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

  const selectedWork =
    works.find((work) => work.id === selectedId) ?? null;

  const listBusy =
    uploadingMedia ||
    orderingMedia ||
    metaSaving ||
    creatingSaving ||
    deletingWork ||
    deletingMedia;

  const applyUpdatedWork = (updated: AdminWork) => {
    setWorks((current) => {
      const exists = current.some((work) => work.id === updated.id);
      return exists
        ? current.map((work) => (work.id === updated.id ? updated : work))
        : [...current, updated];
    });
  };

  const handleSelect = (work: AdminWork) => {
    if (listBusy) {
      return;
    }

    setSelectedId(work.id);
    setDraftTitle(work.title);
    setDraftDescription(work.description ?? "");
    setCreating(false);
    setEditorError(null);
    setEditorMessage(null);
  };

  const handleOpenCreate = () => {
    setCreating(true);
    setNewTitle("");
    setNewDescription("");
    setEditorError(null);
    setEditorMessage(null);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (creatingSaving) {
      return;
    }

    const title = newTitle.trim();

    if (!title) {
      setEditorError("El título es obligatorio.");
      return;
    }

    setCreatingSaving(true);
    setEditorError(null);
    setEditorMessage(null);

    try {
      const created = await createAdminWork({
        title,
        description: newDescription.trim() || undefined,
      });
      applyUpdatedWork(created);
      setCreating(false);
      setNewTitle("");
      setNewDescription("");
      setSelectedId(created.id);
      setDraftTitle(created.title);
      setDraftDescription(created.description ?? "");
      setEditorMessage("Trabajo creado como borrador.");
    } catch (error) {
      setEditorError(
        getErrorMessage(error, "No se pudo crear el trabajo."),
      );
    } finally {
      setCreatingSaving(false);
    }
  };

  const persistMeta = async (status?: AdminWorkStatus) => {
    if (
      !selectedWork ||
      metaSaving ||
      uploadingMedia ||
      orderingMedia
    ) {
      return;
    }

    const title = draftTitle.trim();
    const description = draftDescription.trim();

    if (!title) {
      setEditorError("El título es obligatorio.");
      return;
    }

    setMetaSaving(true);
    setEditorError(null);
    setEditorMessage(null);

    try {
      const updated = await updateAdminWork(selectedWork.id, {
        title,
        description,
        ...(status ? { status } : {}),
      });
      applyUpdatedWork(updated);
      setDraftTitle(updated.title);
      setDraftDescription(updated.description ?? "");
      setEditorMessage(
        status
          ? status === "published"
            ? "Trabajo publicado."
            : "Trabajo despublicado."
          : "Cambios guardados.",
      );
    } catch (error) {
      setEditorError(
        getErrorMessage(error, "No se pudo actualizar el trabajo."),
      );
    } finally {
      setMetaSaving(false);
    }
  };

  const handleMediaFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (!selectedWork || files.length === 0 || uploadingMedia) {
      return;
    }

    for (const file of files) {
      const validationError = validateWorkMediaFile(file);

      if (validationError) {
        setEditorError(`${file.name}: ${validationError}`);
        return;
      }
    }

    setUploadingMedia(true);
    setEditorError(null);
    setEditorMessage(null);
    let uploadedCount = 0;
    let failed = false;

    try {
      for (const file of files) {
        try {
          const updated = await uploadAdminWorkMedia(selectedWork.id, file);
          applyUpdatedWork(updated);
          uploadedCount += 1;
        } catch (error) {
          failed = true;
          setEditorError(
            `${file.name}: ${getErrorMessage(
              error,
              "No se pudo subir el archivo.",
            )}`,
          );
          break;
        }
      }

      if (uploadedCount > 0 && !failed) {
        setEditorMessage(
          uploadedCount === 1
            ? "Archivo subido correctamente."
            : `${uploadedCount} archivos subidos correctamente.`,
        );
      }
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleMoveMedia = async (mediaId: string, direction: -1 | 1) => {
    if (!selectedWork || orderingMedia) {
      return;
    }

    const media = selectedWork.media;
    const index = media.findIndex((item) => item.id === mediaId);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= media.length) {
      return;
    }

    const ids = media.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];

    setOrderingMedia(true);
    setEditorError(null);
    setEditorMessage(null);

    try {
      const updated = await reorderAdminWorkMedia(selectedWork.id, ids);
      applyUpdatedWork(updated);
      setEditorMessage("Orden de archivos actualizado.");
    } catch (error) {
      setEditorError(
        getErrorMessage(
          error,
          "No se pudo cambiar el orden de los archivos.",
        ),
      );
    } finally {
      setOrderingMedia(false);
    }
  };

  const confirmDeleteWork = async () => {
    if (!workToDelete || deletingWork) {
      return;
    }

    setDeletingWork(true);
    setEditorError(null);
    setEditorMessage(null);

    try {
      const deletedId = workToDelete.id;
      await deleteAdminWork(deletedId);
      const remaining = works.filter((work) => work.id !== deletedId);
      setWorks(remaining);
      setWorkToDelete(null);

      if (selectedId === deletedId) {
        const next = remaining[0] ?? null;

        if (next) {
          setSelectedId(next.id);
          setDraftTitle(next.title);
          setDraftDescription(next.description ?? "");
        } else {
          setSelectedId(null);
          setDraftTitle("");
          setDraftDescription("");
        }
      }

      setEditorMessage("Trabajo eliminado.");
    } catch (error) {
      setWorkToDelete(null);
      setEditorError(
        getErrorMessage(error, "No se pudo eliminar el trabajo."),
      );
    } finally {
      setDeletingWork(false);
    }
  };

  const confirmDeleteMedia = async () => {
    if (!selectedWork || !mediaToDelete || deletingMedia) {
      return;
    }

    setDeletingMedia(true);
    setEditorError(null);
    setEditorMessage(null);

    try {
      const updated = await deleteAdminWorkMedia(
        selectedWork.id,
        mediaToDelete.id,
      );
      applyUpdatedWork(updated);
      setMediaToDelete(null);
      setEditorMessage("Archivo eliminado.");
    } catch (error) {
      setMediaToDelete(null);
      setEditorError(
        getErrorMessage(error, "No se pudo eliminar el archivo."),
      );
    } finally {
      setDeletingMedia(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Trabajos"
        description="Creá, editá y publicá los trabajos realizados. Solo los trabajos publicados se muestran en el sitio público."
        actions={
          <Button
            onClick={handleOpenCreate}
            disabled={loading || Boolean(loadError) || uploadingMedia}
          >
            <FiPlus size={16} />
            Nuevo trabajo
          </Button>
        }
      />

      {loading && <LoadingBlock label="Cargando trabajos..." />}

      {!loading && loadError && (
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
      )}

      {!loading && !loadError && (
        <>
          <div className="mb-5 space-y-3">
            {editorError && (
              <Alert tone="error" onClose={() => setEditorError(null)}>
                {editorError}
              </Alert>
            )}
            {editorMessage && (
              <Alert tone="success" onClose={() => setEditorMessage(null)}>
                {editorMessage}
              </Alert>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,270px)_minmax(0,1fr)]">
            <aside>
              <div className={cardClass}>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Lista de trabajos
                  </h2>
                  <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted">
                    {works.length}
                  </span>
                </div>

                {works.length === 0 ? (
                  <p className="text-sm leading-relaxed text-muted">
                    Todavía no hay trabajos. Creá el primero con el botón
                    «Nuevo trabajo».
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {works.map((work) => {
                      const isSelected =
                        !creating && selectedId === work.id;

                      return (
                        <li key={work.id}>
                          <button
                            type="button"
                            onClick={() => handleSelect(work)}
                            disabled={listBusy}
                            className={`w-full rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              isSelected
                                ? "border-primary bg-secondary-light/40"
                                : "border-border bg-surface hover:bg-background"
                            }`}
                          >
                            <span className="flex items-start justify-between gap-2">
                              <span className="line-clamp-2 text-sm font-semibold text-text">
                                {work.title}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(
                                  work.status,
                                )}`}
                              >
                                {work.status === "published"
                                  ? "Publicado"
                                  : "Borrador"}
                              </span>
                            </span>
                            <span className="mt-1 block text-xs text-muted">
                              {work.media.length} archivo
                              {work.media.length === 1 ? "" : "s"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </aside>

            <section className="min-w-0">
              {creating ? (
                <form onSubmit={handleCreate} className={cardClass}>
                  <div className="mb-5">
                    <h2 className="text-lg font-medium text-primary">
                      Nuevo trabajo
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Se crea como borrador. Después podrás agregar archivos y
                      publicarlo.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <Field
                      label="Título"
                      htmlFor="new-work-title"
                      required
                    >
                      <TextInput
                        id="new-work-title"
                        value={newTitle}
                        maxLength={150}
                        onChange={(event) => {
                          setEditorError(null);
                          setNewTitle(event.target.value);
                        }}
                        disabled={creatingSaving}
                        placeholder="Ej.: Mantenimiento de piscina en Elche"
                        autoFocus
                      />
                    </Field>

                    <Field
                      label="Descripción"
                      htmlFor="new-work-description"
                    >
                      <TextArea
                        id="new-work-description"
                        rows={4}
                        value={newDescription}
                        maxLength={5000}
                        onChange={(event) => {
                          setEditorError(null);
                          setNewDescription(event.target.value);
                        }}
                        disabled={creatingSaving}
                        placeholder="Detalles del trabajo realizado (opcional)"
                      />
                    </Field>
                  </div>

                  <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                      variant="secondary"
                      onClick={() => setCreating(false)}
                      disabled={creatingSaving}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" loading={creatingSaving}>
                      {!creatingSaving && <FiPlus size={16} />}
                      Crear borrador
                    </Button>
                  </div>
                </form>
              ) : selectedWork ? (
                <div className="space-y-6">
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void persistMeta();
                    }}
                    className={cardClass}
                  >
                    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted">
                          Editando trabajo
                        </p>
                        <h2 className="mt-1 break-words text-lg font-medium text-primary">
                          {selectedWork.title}
                        </h2>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${statusBadgeClass(
                          selectedWork.status,
                        )}`}
                      >
                        {selectedWork.status === "published"
                          ? "Publicado"
                          : "Borrador"}
                      </span>
                    </div>

                    <div className="space-y-5">
                      <Field label="Título" htmlFor="work-title" required>
                        <TextInput
                          id="work-title"
                          value={draftTitle}
                          maxLength={150}
                          onChange={(event) => {
                            setEditorError(null);
                            setEditorMessage(null);
                            setDraftTitle(event.target.value);
                          }}
                          disabled={metaSaving || uploadingMedia || orderingMedia}
                          placeholder="Título del trabajo"
                        />
                      </Field>

                      <Field
                        label="Descripción"
                        htmlFor="work-description"
                      >
                        <TextArea
                          id="work-description"
                          rows={4}
                          value={draftDescription}
                          maxLength={5000}
                          onChange={(event) => {
                            setEditorError(null);
                            setEditorMessage(null);
                            setDraftDescription(event.target.value);
                          }}
                          disabled={metaSaving || uploadingMedia || orderingMedia}
                          placeholder="Descripción del trabajo (opcional)"
                        />
                      </Field>
                    </div>

                    <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          void persistMeta(
                            selectedWork.status === "published"
                              ? "draft"
                              : "published",
                          );
                        }}
                        disabled={
                          metaSaving || uploadingMedia || orderingMedia
                        }
                      >
                        {selectedWork.status === "published" ? (
                          <FiEyeOff size={15} />
                        ) : (
                          <FiEye size={15} />
                        )}
                        {selectedWork.status === "published"
                          ? "Despublicar"
                          : "Publicar"}
                      </Button>

                      <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                          variant="ghost"
                          className="text-error hover:bg-error/10 hover:text-error"
                          onClick={() => setWorkToDelete(selectedWork)}
                          disabled={
                            metaSaving ||
                            uploadingMedia ||
                            orderingMedia ||
                            deletingMedia
                          }
                        >
                          <FiTrash2 size={15} />
                          Eliminar trabajo
                        </Button>

                        <Button
                          type="submit"
                          loading={metaSaving}
                          disabled={uploadingMedia || orderingMedia}
                        >
                          {!metaSaving && <FiSave size={16} />}
                          Guardar cambios
                        </Button>
                      </div>
                    </div>
                  </form>

                  <section className={cardClass}>
                    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="text-lg font-medium text-primary">
                          Archivos multimedia
                        </h2>
                        <p className="mt-1 text-sm text-muted">
                          Imágenes JPG, PNG, WebP, AVIF o GIF (hasta 10 MB) y
                          videos MP4 o WebM (hasta 50 MB). El orden de la
                          lista es el orden en el sitio.
                        </p>
                      </div>

                      <Button
                        variant="secondary"
                        loading={uploadingMedia}
                        onClick={() => mediaInputRef.current?.click()}
                        disabled={
                          orderingMedia ||
                          metaSaving ||
                          deletingMedia
                        }
                        className="shrink-0"
                      >
                        {!uploadingMedia && <FiUpload size={16} />}
                        Subir archivo
                      </Button>
                    </div>

                    <input
                      ref={mediaInputRef}
                      type="file"
                      multiple
                      accept={MEDIA_ACCEPT}
                      className="hidden"
                      onChange={handleMediaFiles}
                      disabled={
                        uploadingMedia ||
                        orderingMedia ||
                        metaSaving ||
                        deletingMedia
                      }
                    />

                    {selectedWork.media.length === 0 ? (
                      <EmptyState
                        icon={<FiImage size={30} />}
                        title="Sin archivos multimedia"
                        description="Subí imágenes o videos para mostrar este trabajo. Podés seleccionar varios archivos a la vez."
                        action={
                          <Button
                            variant="secondary"
                            loading={uploadingMedia}
                            onClick={() => mediaInputRef.current?.click()}
                            disabled={orderingMedia || metaSaving}
                          >
                            {!uploadingMedia && <FiUpload size={16} />}
                            Subir archivo
                          </Button>
                        }
                      />
                    ) : (
                      <div className="space-y-4">
                        {selectedWork.media.map((media, index) => (
                          <WorkMediaItem
                            key={media.id}
                            workId={selectedWork.id}
                            media={media}
                            index={index}
                            total={selectedWork.media.length}
                            disabled={
                              uploadingMedia ||
                              orderingMedia ||
                              metaSaving ||
                              deletingMedia
                            }
                            onUpdated={applyUpdatedWork}
                            onMove={(mediaId, direction) => {
                              void handleMoveMedia(mediaId, direction);
                            }}
                            onRequestDelete={setMediaToDelete}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              ) : (
                <EmptyState
                  icon={<FiFolder size={32} />}
                  title="Seleccioná un trabajo"
                  description="Elegí un trabajo de la lista para editarlo o creá uno nuevo."
                  action={
                    <Button variant="secondary" onClick={handleOpenCreate}>
                      <FiPlus size={16} />
                      Nuevo trabajo
                    </Button>
                  }
                />
              )}
            </section>
          </div>
        </>
      )}

      <ConfirmDialog
        open={workToDelete !== null}
        title="Eliminar trabajo"
        message={
          workToDelete
            ? `Se eliminará el trabajo «${workToDelete.title}» junto con todos sus archivos multimedia. Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar trabajo"
        loading={deletingWork}
        onCancel={() => {
          if (!deletingWork) {
            setWorkToDelete(null);
          }
        }}
        onConfirm={() => {
          void confirmDeleteWork();
        }}
      />

      <ConfirmDialog
        open={mediaToDelete !== null}
        title="Eliminar archivo"
        message="El archivo se eliminará del almacenamiento y del trabajo. Esta acción no se puede deshacer."
        confirmLabel="Eliminar archivo"
        loading={deletingMedia}
        onCancel={() => {
          if (!deletingMedia) {
            setMediaToDelete(null);
          }
        }}
        onConfirm={() => {
          void confirmDeleteMedia();
        }}
      />
    </div>
  );
}
