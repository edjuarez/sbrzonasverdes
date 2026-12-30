import type {
  ContentSectionMediaPosition,
  ContentSectionPresentation,
  ContentSectionTextAlignment,
} from "../../content-sections/types";
import { inputClass } from "../styles";
import { Field, TextArea, TextInput } from "./AdminUi";
import { ContentSectionImageField } from "./ContentSectionImageField";

export interface ContentSectionFormValues {
  title: string;
  description: string;
  image_key: string | null;
  image_alt: string;
  media_position: ContentSectionMediaPosition;
  text_alignment: ContentSectionTextAlignment;
  presentation: ContentSectionPresentation;
}

interface ContentSectionFormFieldsProps {
  values: ContentSectionFormValues;
  idPrefix: string;
  pageKey: string;
  disabled?: boolean;
  onChange: (patch: Partial<ContentSectionFormValues>) => void;
  onUploaded: (key: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
}

export function ContentSectionFormFields({
  values,
  idPrefix,
  pageKey,
  disabled = false,
  onChange,
  onUploaded,
  onUploadingChange,
}: ContentSectionFormFieldsProps) {
  return (
    <div className="space-y-5">
      <Field label="Título" htmlFor={`${idPrefix}-title`} required>
        <TextInput
          id={`${idPrefix}-title`}
          value={values.title}
          maxLength={200}
          onChange={(event) => onChange({ title: event.target.value })}
          disabled={disabled}
          placeholder="Título de la sección"
        />
      </Field>

      <Field
        label="Descripción"
        htmlFor={`${idPrefix}-description`}
        required
      >
        <TextArea
          id={`${idPrefix}-description`}
          rows={4}
          value={values.description}
          maxLength={3000}
          onChange={(event) => onChange({ description: event.target.value })}
          disabled={disabled}
          placeholder="Contá el contenido de esta sección"
        />
      </Field>

      <ContentSectionImageField
        value={values.image_key}
        pageKey={pageKey}
        onChange={(key) => onChange({ image_key: key })}
        onUploaded={onUploaded}
        onUploadingChange={onUploadingChange}
        label="Imagen"
        disabled={disabled}
        helpText="La imagen es opcional. Si no cargás una, la sección se muestra solo con texto."
      />

      <Field
        label="Texto alternativo de la imagen"
        htmlFor={`${idPrefix}-image-alt`}
        hint="Opcional. Si queda vacío, se usa el título como alternativa."
      >
        <TextInput
          id={`${idPrefix}-image-alt`}
          value={values.image_alt}
          maxLength={200}
          onChange={(event) => onChange({ image_alt: event.target.value })}
          disabled={disabled}
          placeholder="Describí brevemente la imagen"
        />
      </Field>

      <div className="grid gap-5 md:grid-cols-3">
        <Field
          label="Disposición de la imagen"
          htmlFor={`${idPrefix}-media-position`}
          hint="En móvil la imagen se muestra arriba."
        >
          <select
            id={`${idPrefix}-media-position`}
            className={inputClass}
            value={values.media_position}
            onChange={(event) =>
              onChange({
                media_position: event.target.value as ContentSectionMediaPosition,
              })
            }
            disabled={disabled}
          >
            <option value="left">Imagen a la izquierda</option>
            <option value="right">Imagen a la derecha</option>
          </select>
        </Field>

        <Field
          label="Alineación del texto"
          htmlFor={`${idPrefix}-text-alignment`}
        >
          <select
            id={`${idPrefix}-text-alignment`}
            className={inputClass}
            value={values.text_alignment}
            onChange={(event) =>
              onChange({
                text_alignment: event.target.value as ContentSectionTextAlignment,
              })
            }
            disabled={disabled}
          >
            <option value="left">Izquierda</option>
            <option value="center">Centro</option>
          </select>
        </Field>

        <Field label="Presentación" htmlFor={`${idPrefix}-presentation`}>
          <select
            id={`${idPrefix}-presentation`}
            className={inputClass}
            value={values.presentation}
            onChange={(event) =>
              onChange({
                presentation: event.target.value as ContentSectionPresentation,
              })
            }
            disabled={disabled}
          >
            <option value="plain">Sin fondo</option>
            <option value="surface">Fondo destacado</option>
          </select>
        </Field>
      </div>
    </div>
  );
}
