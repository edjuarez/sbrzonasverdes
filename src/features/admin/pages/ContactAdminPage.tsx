import { useState, type FormEvent } from "react";
import { FiSave } from "react-icons/fi";
import {
  Alert,
  Button,
  Field,
  LoadingBlock,
  PageHeader,
  TextArea,
  TextInput,
} from "../components/AdminUi";
import { useSectionEditor } from "../hooks/useSectionEditor";
import { cardClass } from "../styles";
import { getContactContent } from "../../home/defaultContent";

export default function ContactAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("contact", getContactContent);
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setClientError(null);

    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.buttonText.trim()
    ) {
      setClientError(
        "Completá el título, la descripción y el texto del botón.",
      );
      return;
    }

    await save({
      title: form.title.trim(),
      description: form.description.trim(),
      buttonText: form.buttonText.trim(),
    });
  };

  if (loading) {
    return <LoadingBlock label="Cargando contenido de Contacto..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Contacto" />
        <Alert tone="error">
          {loadError ?? "No se pudo cargar el contenido de Contacto."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Contacto"
        description="Editá los textos de la sección de contacto. Los datos de teléfono, email y zona se configuran en Configuración."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">Contenido</h2>

          <div className="space-y-5">
            <Field label="Título" htmlFor="contact-title" required>
              <TextInput
                id="contact-title"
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
                placeholder="Hablemos de tu proyecto."
              />
            </Field>

            <Field
              label="Descripción"
              htmlFor="contact-description"
              required
            >
              <TextArea
                id="contact-description"
                rows={4}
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
                placeholder="Invitá a los visitantes a contactarse"
              />
            </Field>

            <Field
              label="Texto del botón"
              htmlFor="contact-button-text"
              required
              hint="Se usa como texto del botón para enviar el formulario."
            >
              <TextInput
                id="contact-button-text"
                value={form.buttonText}
                maxLength={80}
                onChange={(event) => {
                  setClientError(null);
                  updateForm((current) => ({
                    ...current,
                    buttonText: event.target.value,
                  }));
                }}
                disabled={saving}
                placeholder="Enviar consulta"
              />
            </Field>
          </div>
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
    </div>
  );
}
