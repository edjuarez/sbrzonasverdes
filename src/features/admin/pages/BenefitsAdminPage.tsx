import { useState, type FormEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiPlus,
  FiSave,
  FiStar,
  FiTrash2,
} from "react-icons/fi";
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
import { cardClass, iconButtonClass } from "../styles";
import { BenefitIconPicker } from "../components/BenefitIconPicker";
import { DEFAULT_BENEFIT_ICON_ID } from "../../home/benefitIcons";
import { getBenefitsContent } from "../../home/defaultContent";
import type { BenefitsContent } from "../../home/services/homeService";

type BenefitItem = BenefitsContent["items"][number];

export default function BenefitsAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("benefits", getBenefitsContent);
  const [clientError, setClientError] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);

  const addItem = () => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      items: [
        ...current.items,
        { title: "", description: "", icon: DEFAULT_BENEFIT_ICON_ID },
      ],
    }));
  };

  const updateItem = (index: number, patch: Partial<BenefitItem>) => {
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

    if (form.items.length === 0) {
      setClientError("Agregá al menos un beneficio.");
      return;
    }

    for (let index = 0; index < form.items.length; index += 1) {
      const item = form.items[index];

      if (!item.title.trim() || !item.description.trim()) {
        setClientError(
          `Completá el título y la descripción del beneficio ${index + 1}.`,
        );
        return;
      }
    }

    await save({
      title: form.title.trim(),
      description: form.description.trim(),
      items: form.items.map((item) => ({
        title: item.title.trim(),
        description: item.description.trim(),
        icon: item.icon ?? DEFAULT_BENEFIT_ICON_ID,
      })),
    });
  };

  if (loading) {
    return <LoadingBlock label="Cargando beneficios..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Beneficios" />
        <Alert tone="error">
          {loadError ?? "No se pudieron cargar los beneficios."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Beneficios"
        description="Editá los motivos por los que elegir el negocio y seleccioná un ícono para cada uno."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">
            Encabezado de la sección
          </h2>

          <div className="space-y-5">
            <Field label="Título" htmlFor="benefits-title" required>
              <TextInput
                id="benefits-title"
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
                placeholder="Título de la sección Beneficios"
              />
            </Field>

            <Field
              label="Descripción"
              htmlFor="benefits-description"
              required
            >
              <TextArea
                id="benefits-description"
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
                placeholder="Descripción breve de la propuesta de valor"
              />
            </Field>
          </div>
        </section>

        <section className={cardClass}>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-primary">Beneficios</h2>
              <p className="mt-1 text-sm text-muted">
                {form.items.length} beneficio
                {form.items.length === 1 ? "" : "s"}. Cada beneficio puede tener
                su propio ícono.
              </p>
            </div>

            <Button variant="secondary" onClick={addItem} disabled={saving}>
              <FiPlus size={16} />
              Agregar beneficio
            </Button>
          </div>

          {form.items.length === 0 ? (
            <EmptyState
              icon={<FiStar size={30} />}
              title="Todavía no hay beneficios"
              description="Agregá el primer beneficio para mostrarlo en el sitio público."
              action={
                <Button variant="secondary" onClick={addItem}>
                  <FiPlus size={16} />
                  Agregar beneficio
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {form.items.map((item, index) => (
                <article
                  key={index}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-primary">
                      Beneficio {index + 1}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveItem(index, -1)}
                        disabled={index === 0 || saving}
                        aria-label={`Mover beneficio ${index + 1} hacia arriba`}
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
                        aria-label={`Mover beneficio ${index + 1} hacia abajo`}
                      >
                        <FiArrowDown size={16} />
                      </button>

                      <button
                        type="button"
                        className={`${iconButtonClass} hover:border-error/40 hover:text-error`}
                        onClick={() => setItemToDelete(index)}
                        disabled={saving}
                        aria-label={`Eliminar beneficio ${index + 1}`}
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Título"
                      htmlFor={`benefit-${index}-title`}
                      required
                    >
                      <TextInput
                        id={`benefit-${index}-title`}
                        value={item.title}
                        maxLength={150}
                        onChange={(event) =>
                          updateItem(index, { title: event.target.value })
                        }
                        disabled={saving}
                        placeholder="Nombre del beneficio"
                      />
                    </Field>

                    <Field
                      label="Descripción"
                      htmlFor={`benefit-${index}-description`}
                      required
                    >
                      <TextArea
                        id={`benefit-${index}-description`}
                        rows={2}
                        value={item.description}
                        maxLength={800}
                        onChange={(event) =>
                          updateItem(index, {
                            description: event.target.value,
                          })
                        }
                        disabled={saving}
                        placeholder="Descripción del beneficio"
                      />
                    </Field>
                  </div>

                  <div className="mt-4">
                    <BenefitIconPicker
                      idPrefix={`benefit-${index}`}
                      value={item.icon ?? DEFAULT_BENEFIT_ICON_ID}
                      onChange={(icon) => updateItem(index, { icon })}
                      disabled={saving}
                    />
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
        title="Eliminar beneficio"
        message={
          itemToDelete !== null
            ? `El beneficio ${itemToDelete + 1} se quitará de la lista. Los cambios se aplicarán al guardar.`
            : ""
        }
        confirmLabel="Eliminar beneficio"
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
