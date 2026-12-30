import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiImage,
  FiPlus,
  FiSave,
  FiTrash2,
} from "react-icons/fi";
import { getErrorMessage, uploadHomeMedia } from "../api/adminApi";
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
import { IMAGE_ACCEPT, validateImageFile } from "../mediaRules";
import { cardClass, iconButtonClass } from "../styles";
import { normalizeHeroContent } from "../../home/defaultContent";
import type { HeroContent } from "../../home/services/homeService";

type HeroSlide = HeroContent["slides"][number];

export default function HeroAdminPage() {
  const {
    form,
    loading,
    loadError,
    saving,
    saveError,
    savedMessage,
    updateForm,
    save,
  } = useSectionEditor("hero", normalizeHeroContent);
  const { trackKey, cleanupAfterSave } = useUploadTracker();
  const slideInputRef = useRef<HTMLInputElement>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [addingSlide, setAddingSlide] = useState(false);
  const [slideToDelete, setSlideToDelete] = useState<number | null>(null);

  const openSlidePicker = () => {
    slideInputRef.current?.click();
  };

  const handleAddSlide = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);

    if (validationError) {
      setClientError(validationError);
      return;
    }

    setClientError(null);
    setAddingSlide(true);

    try {
      const uploaded = await uploadHomeMedia("hero", file);
      trackKey(uploaded.key);
      updateForm((current) => ({
        ...current,
        slides: [...current.slides, { image: uploaded.key, alt: "" }],
      }));
    } catch (error) {
      setClientError(
        getErrorMessage(error, "No se pudo subir la imagen del slider."),
      );
    } finally {
      setAddingSlide(false);
    }
  };

  const updateSlide = (index: number, patch: Partial<HeroSlide>) => {
    setClientError(null);
    updateForm((current) => ({
      ...current,
      slides: current.slides.map((slide, slideIndex) =>
        slideIndex === index ? { ...slide, ...patch } : slide,
      ),
    }));
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    setClientError(null);
    updateForm((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.slides.length) {
        return current;
      }

      const slides = [...current.slides];
      [slides[index], slides[target]] = [slides[target], slides[index]];
      return { ...current, slides };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setClientError(null);

    if (!form.title.trim() || !form.description.trim() || !form.buttonText.trim()) {
      setClientError(
        "Completá el título, la descripción y el texto del botón.",
      );
      return;
    }

    if (form.slides.some((slide) => !slide.image.trim())) {
      setClientError(
        "Cada diapositiva del slider debe tener una imagen. Subí una imagen o eliminá la diapositiva vacía.",
      );
      return;
    }

    const saved = await save({
      title: form.title.trim(),
      description: form.description.trim(),
      buttonText: form.buttonText.trim(),
      buttonLink: (form.buttonLink ?? "").trim(),
      slides: form.slides.map((slide) => ({
        image: slide.image.trim(),
        alt: slide.alt.trim(),
      })),
    });

    if (saved) {
      await cleanupAfterSave();
    }
  };

  if (loading) {
    return <LoadingBlock label="Cargando contenido del Hero..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Hero" />
        <Alert tone="error">
          {loadError ?? "No se pudo cargar el contenido del Hero."}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Hero"
        description="Editá el texto principal, el botón y las imágenes del slider de portada."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">
            Textos principales
          </h2>

          <div className="space-y-5">
            <Field label="Título" htmlFor="hero-title" required>
              <TextInput
                id="hero-title"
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
                placeholder="Título principal de la portada"
              />
            </Field>

            <Field label="Descripción" htmlFor="hero-description" required>
              <TextArea
                id="hero-description"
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
                placeholder="Presentación breve del negocio"
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Texto del botón" htmlFor="hero-button-text" required>
                <TextInput
                  id="hero-button-text"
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
                  placeholder="Contactanos"
                />
              </Field>

              <Field
                label="Enlace del botón"
                htmlFor="hero-button-link"
                hint="Acepta anclas (#contacto), rutas internas (/servicios) o URLs completas."
              >
                <TextInput
                  id="hero-button-link"
                  value={form.buttonLink ?? ""}
                  maxLength={500}
                  onChange={(event) => {
                    setClientError(null);
                    updateForm((current) => ({
                      ...current,
                      buttonLink: event.target.value,
                    }));
                  }}
                  disabled={saving}
                  placeholder="#contacto"
                />
              </Field>
            </div>
          </div>
        </section>

        <section className={cardClass}>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-primary">
                Slider de imágenes
              </h2>
              <p className="mt-1 text-sm text-muted">
                {form.slides.length} imagen
                {form.slides.length === 1 ? "" : "es"} en el slider.
              </p>
            </div>

            <Button
              variant="secondary"
              loading={addingSlide}
              onClick={openSlidePicker}
              disabled={saving}
            >
              {!addingSlide && <FiPlus size={16} />}
              Agregar imagen
            </Button>
          </div>

          <input
            ref={slideInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={handleAddSlide}
            disabled={addingSlide || saving}
          />

          {form.slides.length === 0 ? (
            <EmptyState
              icon={<FiImage size={30} />}
              title="Sin imágenes en el slider"
              description="Subí una imagen para comenzar a armar el slider de la portada. Se recomienda una foto horizontal."
              action={
                <Button
                  variant="secondary"
                  loading={addingSlide}
                  onClick={openSlidePicker}
                >
                  {!addingSlide && <FiPlus size={16} />}
                  Agregar imagen
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {form.slides.map((slide, index) => (
                <article
                  key={`${slide.image}-${index}`}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-primary">
                      Diapositiva {index + 1}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveSlide(index, -1)}
                        disabled={index === 0 || saving || addingSlide}
                        aria-label={`Mover diapositiva ${index + 1} hacia arriba`}
                      >
                        <FiArrowUp size={16} />
                      </button>

                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => moveSlide(index, 1)}
                        disabled={
                          index === form.slides.length - 1 ||
                          saving ||
                          addingSlide
                        }
                        aria-label={`Mover diapositiva ${index + 1} hacia abajo`}
                      >
                        <FiArrowDown size={16} />
                      </button>

                      <button
                        type="button"
                        className={`${iconButtonClass} hover:border-error/40 hover:text-error`}
                        onClick={() => setSlideToDelete(index)}
                        disabled={saving || addingSlide}
                        aria-label={`Eliminar diapositiva ${index + 1}`}
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
                    <HomeImageField
                      value={slide.image || null}
                      onChange={(key) =>
                        updateSlide(index, { image: key ?? "" })
                      }
                      section="hero"
                      onUploaded={trackKey}
                      label="Imagen"
                      required
                    />

                    <Field
                      label="Texto alternativo"
                      htmlFor={`hero-slide-alt-${index}`}
                      hint="Describí brevemente la imagen para accesibilidad."
                    >
                      <TextInput
                        id={`hero-slide-alt-${index}`}
                        value={slide.alt}
                        maxLength={200}
                        onChange={(event) =>
                          updateSlide(index, { alt: event.target.value })
                        }
                        disabled={saving}
                        placeholder="Ej.: Jardín cuidado con césped y plantas"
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
        open={slideToDelete !== null}
        title="Eliminar diapositiva"
        message={
          slideToDelete !== null
            ? `La diapositiva ${slideToDelete + 1} se quitará del slider. Los cambios se aplicarán al guardar.`
            : ""
        }
        confirmLabel="Eliminar diapositiva"
        onCancel={() => setSlideToDelete(null)}
        onConfirm={() => {
          if (slideToDelete === null) {
            return;
          }

          const index = slideToDelete;
          setSlideToDelete(null);
          setClientError(null);
          updateForm((current) => ({
            ...current,
            slides: current.slides.filter(
              (_, slideIndex) => slideIndex !== index,
            ),
          }));
        }}
      />
    </div>
  );
}
