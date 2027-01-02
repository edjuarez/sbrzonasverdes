import { useState, type FormEvent } from "react";
import { FiSave } from "react-icons/fi";
import { HomeImageField } from "../components/HomeImageField";
import { PageContentSectionsManager } from "../components/PageContentSectionsManager";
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
import { useUploadTracker } from "../hooks/useUploadTracker";
import { cardClass } from "../styles";
import { normalizeAboutContent } from "../../home/defaultContent";

export default function AboutAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("about", normalizeAboutContent);
  const { trackKey, cleanupAfterSave } = useUploadTracker();
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setClientError(null);

    if (!form.title.trim() || !form.description.trim()) {
      setClientError("Completá el título y la descripción.");
      return;
    }

    const saved = await save({
      title: form.title.trim(),
      description: form.description.trim(),
      image: form.image,
    });

    if (saved) {
      await cleanupAfterSave();
    }
  };

  if (loading) {
    return <LoadingBlock label="Cargando contenido de Nosotros..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Nosotros" />
        <Alert tone="error">
          {loadError ?? "No se pudo cargar el contenido de Nosotros."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Nosotros"
        description="Editá el texto de presentación y la imagen de la sección Nosotros."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">Contenido</h2>

          <div className="space-y-5">
            <Field label="Título" htmlFor="about-title" required>
              <TextInput
                id="about-title"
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
                placeholder="Título de la sección Nosotros"
              />
            </Field>

            <Field label="Descripción" htmlFor="about-description" required>
              <TextArea
                id="about-description"
                rows={5}
                value={form.description}
                maxLength={3000}
                onChange={(event) => {
                  setClientError(null);
                  updateForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }));
                }}
                disabled={saving}
                placeholder="Contá quiénes somos y qué hacemos"
              />
            </Field>

            <HomeImageField
              value={form.image}
              onChange={(key) => {
                setClientError(null);
                updateForm((current) => ({ ...current, image: key }));
              }}
              section="about"
              onUploaded={trackKey}
              label="Imagen de la sección"
              helpText="La imagen es opcional. Si no cargás una, el espacio queda vacío en el sitio público."
            />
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

      <PageContentSectionsManager pageKey="about" />
    </div>
  );
}
