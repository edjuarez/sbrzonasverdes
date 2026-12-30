import { useState, type FormEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiLink,
  FiPlus,
  FiSave,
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
import { getFooterContent } from "../../home/defaultContent";
import type { FooterContent } from "../../home/services/homeService";

type FooterLink = FooterContent["links"][number];

export default function FooterAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("footer", getFooterContent);
  const [clientError, setClientError] = useState<string | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<number | null>(null);

  const addLink = () => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      links: [...current.links, { label: "", url: "" }],
    }));
  };

  const updateLink = (index: number, patch: Partial<FooterLink>) => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      links: current.links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, ...patch } : link,
      ),
    }));
  };

  const moveLink = (index: number, direction: -1 | 1) => {
    setClientError(null);
    updateForm((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.links.length) {
        return current;
      }

      const links = [...current.links];
      [links[index], links[target]] = [links[target], links[index]];
      return { ...current, links };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setClientError(null);

    if (!form.description.trim()) {
      setClientError("Completá la descripción del footer.");
      return;
    }

    if (form.links.length === 0) {
      setClientError("Agregá al menos un enlace de navegación.");
      return;
    }

    for (let index = 0; index < form.links.length; index += 1) {
      const link = form.links[index];

      if (!link.label.trim() || !link.url.trim()) {
        setClientError(
          `Completá el texto y la URL del enlace ${index + 1}.`,
        );
        return;
      }
    }

    await save({
      description: form.description.trim(),
      links: form.links.map((link) => ({
        label: link.label.trim(),
        url: link.url.trim(),
      })),
    });
  };

  if (loading) {
    return <LoadingBlock label="Cargando footer..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Footer" />
        <Alert tone="error">
          {loadError ?? "No se pudo cargar el footer."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Footer"
        description="Editá la descripción del pie de página y los enlaces de navegación."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">
            Descripción
          </h2>

          <Field
            label="Descripción del footer"
            htmlFor="footer-description"
            required
          >
            <TextArea
              id="footer-description"
              rows={3}
              value={form.description}
              maxLength={1000}
              onChange={(event) => {
                setClientError(null);
                updateForm((current) => ({
                  ...current,
                  description: event.target.value,
                }));
              }}
              disabled={saving}
              placeholder="Descripción breve del negocio"
            />
          </Field>
        </section>

        <section className={cardClass}>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-primary">Enlaces</h2>
              <p className="mt-1 text-sm text-muted">
                Podés usar rutas internas (/servicios, /#contacto), anclas
                (#inicio) o URLs completas.
              </p>
            </div>

            <Button variant="secondary" onClick={addLink} disabled={saving}>
              <FiPlus size={16} />
              Agregar enlace
            </Button>
          </div>

          {form.links.length === 0 ? (
            <EmptyState
              icon={<FiLink size={30} />}
              title="Todavía no hay enlaces"
              description="Agregá enlaces de navegación para el pie de página."
              action={
                <Button variant="secondary" onClick={addLink}>
                  <FiPlus size={16} />
                  Agregar enlace
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {form.links.map((link, index) => (
                <article
                  key={index}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-primary">
                      Enlace {index + 1}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveLink(index, -1)}
                        disabled={index === 0 || saving}
                        aria-label={`Mover enlace ${index + 1} hacia arriba`}
                      >
                        <FiArrowUp size={16} />
                      </button>

                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveLink(index, 1)}
                        disabled={
                          index === form.links.length - 1 || saving
                        }
                        aria-label={`Mover enlace ${index + 1} hacia abajo`}
                      >
                        <FiArrowDown size={16} />
                      </button>

                      <button
                        type="button"
                        className={`${iconButtonClass} hover:border-error/40 hover:text-error`}
                        onClick={() => setLinkToDelete(index)}
                        disabled={saving}
                        aria-label={`Eliminar enlace ${index + 1}`}
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                    <Field
                      label="Texto"
                      htmlFor={`footer-link-${index}-label`}
                      required
                    >
                      <TextInput
                        id={`footer-link-${index}-label`}
                        value={link.label}
                        maxLength={80}
                        onChange={(event) =>
                          updateLink(index, { label: event.target.value })
                        }
                        disabled={saving}
                        placeholder="Ej.: Servicios"
                      />
                    </Field>

                    <Field
                      label="URL"
                      htmlFor={`footer-link-${index}-url`}
                      required
                    >
                      <TextInput
                        id={`footer-link-${index}-url`}
                        value={link.url}
                        maxLength={500}
                        onChange={(event) =>
                          updateLink(index, { url: event.target.value })
                        }
                        disabled={saving}
                        placeholder="/servicios, #contacto o https://..."
                      />
                    </Field>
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
        open={linkToDelete !== null}
        title="Eliminar enlace"
        message={
          linkToDelete !== null
            ? `El enlace ${linkToDelete + 1} se quitará de la lista. Los cambios se aplicarán al guardar.`
            : ""
        }
        confirmLabel="Eliminar enlace"
        onCancel={() => setLinkToDelete(null)}
        onConfirm={() => {
          if (linkToDelete === null) {
            return;
          }

          const index = linkToDelete;
          setLinkToDelete(null);
          setClientError(null);
          updateForm((current) => ({
            ...current,
            links: current.links.filter(
              (_, linkIndex) => linkIndex !== index,
            ),
          }));
        }}
      />
    </div>
  );
}
