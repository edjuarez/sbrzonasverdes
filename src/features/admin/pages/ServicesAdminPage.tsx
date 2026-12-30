import { useState, type FormEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiBriefcase,
  FiPlus,
  FiSave,
  FiTrash2,
} from "react-icons/fi";
import { HomeImageField } from "../components/HomeImageField";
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
import { useSectionEditor } from "../hooks/useSectionEditor";
import { useUploadTracker } from "../hooks/useUploadTracker";
import { cardClass, iconButtonClass } from "../styles";
import { normalizeServicesContent } from "../../home/defaultContent";
import type { ServicesContent } from "../../home/services/homeService";

type ServiceItem = ServicesContent["items"][number];

export default function ServicesAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("services", normalizeServicesContent);
  const { trackKey, cleanupAfterSave } = useUploadTracker();
  const [clientError, setClientError] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);

  const addItem = () => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      items: [
        ...current.items,
        { title: "", description: "", image: "", imageAlt: "" },
      ],
    }));
  };

  const updateItem = (index: number, patch: Partial<ServiceItem>) => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setClientError(null);
    updateForm((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.items.length) {
        return current;
      }

      const items = [...current.items];
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, items };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setClientError(null);

    if (!form.title.trim() || !form.description.trim()) {
      setClientError("Completá el título y la descripción de la sección.");
      return;
    }

    for (let index = 0; index < form.items.length; index += 1) {
      const item = form.items[index];

      if (
        !item.title.trim() ||
        !item.description.trim() ||
        !item.imageAlt.trim()
      ) {
        setClientError(
          `Completá el título, la descripción y el texto alternativo del servicio ${index + 1}.`,
        );
        return;
      }

      if (!item.image.trim()) {
        setClientError(`Subí una imagen para el servicio ${index + 1}.`);
        return;
      }
    }

    const saved = await save({
      title: form.title.trim(),
      description: form.description.trim(),
      items: form.items.map((item) => ({
        title: item.title.trim(),
        description: item.description.trim(),
        image: item.image.trim(),
        imageAlt: item.imageAlt.trim(),
      })),
    });

    if (saved) {
      await cleanupAfterSave();
    }
  };

  if (loading) {
    return <LoadingBlock label="Cargando servicios..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Servicios" />
        <Alert tone="error">
          {loadError ?? "No se pudieron cargar los servicios."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Servicios"
        description="Administrá los servicios que se muestran en el sitio: imagen, título, descripción y orden."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">
            Encabezado de la sección
          </h2>

          <div className="space-y-5">
            <Field label="Título" htmlFor="services-title" required>
              <TextInput
                id="services-title"
                value={form.title}
                maxLength={200}
                onChange={(event) => {
                  setClientError(null);
                  updateForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }));
                }}
                disabled={saving}
                placeholder="Título de la sección Servicios"
              />
            </Field>

            <Field
              label="Descripción"
              htmlFor="services-description"
              required
            >
              <TextArea
                id="services-description"
                rows={3}
                value={form.description}
                maxLength={2000}
                onChange={(event) => {
                  setClientError(null);
                  updateForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }));
                }}
                disabled={saving}
                placeholder="Descripción breve de los servicios"
              />
            </Field>
          </div>
        </section>

        <section className={cardClass}>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-primary">Servicios</h2>
              <p className="mt-1 text-sm text-muted">
                {form.items.length} servicio
                {form.items.length === 1 ? "" : "s"}. El orden de la lista es
                el orden en el sitio.
              </p>
            </div>

            <Button
              variant="secondary"
              onClick={addItem}
              disabled={saving}
            >
              <FiPlus size={16} />
              Agregar servicio
            </Button>
          </div>

          {form.items.length === 0 ? (
            <EmptyState
              icon={<FiBriefcase size={30} />}
              title="Todavía no hay servicios"
              description="Agregá el primer servicio para mostrarlo en el sitio público."
              action={
                <Button variant="secondary" onClick={addItem}>
                  <FiPlus size={16} />
                  Agregar servicio
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {form.items.map((item, index) => (
                <article
                  key={index}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-primary">
                      Servicio {index + 1}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveItem(index, -1)}
                        disabled={index === 0 || saving}
                        aria-label={`Mover servicio ${index + 1} hacia arriba`}
                      >
                        <FiArrowUp size={16} />
                      </button>

                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveItem(index, 1)}
                        disabled={
                          index === form.items.length - 1 || saving
                        }
                        aria-label={`Mover servicio ${index + 1} hacia abajo`}
                      >
                        <FiArrowDown size={16} />
                      </button>

                      <button
                        type="button"
                        className={`${iconButtonClass} hover:border-error/40 hover:text-error`}
                        onClick={() => setItemToDelete(index)}
                        disabled={saving}
                        aria-label={`Eliminar servicio ${index + 1}`}
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
                    <HomeImageField
                      value={item.image || null}
                      onChange={(key) =>
                        updateItem(index, { image: key ?? "" })
                      }
                      section="services"
                      onUploaded={trackKey}
                      label="Imagen"
                      required
                      previewClassName="aspect-[4/3]"
                    />

                    <div className="space-y-4">
                      <Field
                        label="Título"
                        htmlFor={`service-${index}-title`}
                        required
                      >
                        <TextInput
                          id={`service-${index}-title`}
                          value={item.title}
                          maxLength={150}
                          onChange={(event) =>
                            updateItem(index, { title: event.target.value })
                          }
                          disabled={saving}
                          placeholder="Nombre del servicio"
                        />
                      </Field>

                      <Field
                        label="Descripción"
                        htmlFor={`service-${index}-description`}
                        required
                      >
                        <TextArea
                          id={`service-${index}-description`}
                          rows={3}
                          value={item.description}
                          maxLength={1000}
                          onChange={(event) =>
                            updateItem(index, {
                              description: event.target.value,
                            })
                          }
                          disabled={saving}
                          placeholder="Descripción del servicio"
                        />
                      </Field>

                      <Field
                        label="Texto alternativo de la imagen"
                        htmlFor={`service-${index}-alt`}
                        required
                        hint="Describí la imagen para accesibilidad y SEO."
                      >
                        <TextInput
                          id={`service-${index}-alt`}
                          value={item.imageAlt}
                          maxLength={200}
                          onChange={(event) =>
                            updateItem(index, { imageAlt: event.target.value })
                          }
                          disabled={saving}
                          placeholder="Ej.: Mantenimiento de piscina"
                        />
                      </Field>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-3">
          {clientError && (
            <Alert tone="error" onClose={() => setClientError(null)}>
              {clientError}
            </Alert>
          )}
          {saveError && <Alert tone="error">{saveError}</Alert>}
          {savedMessage && <Alert tone="success">{savedMessage}</Alert>}
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={saving} className="w-full sm:w-auto">
            {!saving && <FiSave size={16} />}
            Guardar cambios
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={itemToDelete !== null}
        title="Eliminar servicio"
        message={
          itemToDelete !== null
            ? `El servicio ${itemToDelete + 1} se quitará de la lista. Los cambios se aplicarán al guardar.`
            : ""
        }
        confirmLabel="Eliminar servicio"
        onCancel={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete === null) {
            return;
          }

          const index = itemToDelete;
          setItemToDelete(null);
          setClientError(null);
          updateForm((current) => ({
            ...current,
            items: current.items.filter(
              (_, itemIndex) => itemIndex !== index,
            ),
          }));
        }}
      />
    </div>
  );
}
