import { useEffect, useState, type FormEvent } from "react";
import { FiSave } from "react-icons/fi";
import {
  getAdminSettings,
  getErrorMessage,
  updateAdminSettings,
} from "../api/adminApi";
import {
  Alert,
  Button,
  Field,
  LoadingBlock,
  PageHeader,
  TextInput,
} from "../components/AdminUi";
import { cardClass } from "../styles";
import type { AdminSettings, AdminSettingsInput } from "../types";

function toForm(settings: AdminSettings): AdminSettingsInput {
  return {
    name: settings.name ?? "",
    phone: settings.phone ?? "",
    whatsapp: settings.whatsapp ?? "",
    email: settings.email ?? "",
    address: settings.address ?? "",
    serviceArea: settings.serviceArea ?? "",
    social: {
      instagram: settings.social?.instagram ?? "",
      facebook: settings.social?.facebook ?? "",
    },
  };
}

export default function SettingsAdminPage() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [form, setForm] = useState<AdminSettingsInput | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getAdminSettings()
      .then((data) => {
        if (!active) {
          return;
        }

        setSettings(data);
        setForm(toForm(data));
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            getErrorMessage(error, "No se pudo cargar la configuración."),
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

  const updateField = (
    field: Exclude<keyof AdminSettingsInput, "social">,
    value: string,
  ) => {
    setSavedMessage(null);
    setSaveError(null);
    setForm((current) => (current ? { ...current, [field]: value } : current));
  };

  const updateSocial = (field: "instagram" | "facebook", value: string) => {
    setSavedMessage(null);
    setSaveError(null);
    setForm((current) =>
      current
        ? { ...current, social: { ...current.social, [field]: value } }
        : current,
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form || saving) {
      return;
    }

    setSaveError(null);
    setSavedMessage(null);

    if (!form.name.trim()) {
      setSaveError("El nombre del negocio es obligatorio.");
      return;
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setSaveError("Ingresá un email válido.");
      return;
    }

    setSaving(true);

    try {
      const updated = await updateAdminSettings({
        name: form.name.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        serviceArea: form.serviceArea.trim(),
        social: {
          instagram: form.social.instagram.trim(),
          facebook: form.social.facebook.trim(),
        },
      });
      setSettings(updated);
      setForm(toForm(updated));
      setSavedMessage("Configuración guardada correctamente.");
    } catch (error) {
      setSaveError(
        getErrorMessage(error, "No se pudo guardar la configuración."),
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingBlock label="Cargando configuración..." />;
  }

  if (loadError || !form) {
    return (
      <div>
        <PageHeader title="Configuración" />
        <div className="space-y-3">
          <Alert tone="error">
            {loadError ?? "No se pudo cargar la configuración."}
          </Alert>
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

  const youtubeUrl = settings?.social?.youtube?.trim();

  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Datos generales del negocio, información de contacto y redes sociales."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <h2 className="mb-5 text-lg font-medium text-primary">
            Datos del negocio
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Nombre del negocio" htmlFor="settings-name" required>
                <TextInput
                  id="settings-name"
                  value={form.name}
                  maxLength={150}
                  onChange={(event) => updateField("name", event.target.value)}
                  disabled={saving}
                  placeholder="SBR Zonas Verdes"
                />
              </Field>
            </div>

            <Field label="Teléfono" htmlFor="settings-phone">
              <TextInput
                id="settings-phone"
                value={form.phone}
                maxLength={50}
                onChange={(event) => updateField("phone", event.target.value)}
                disabled={saving}
                placeholder="+34 600 000 000"
              />
            </Field>

            <Field label="WhatsApp" htmlFor="settings-whatsapp">
              <TextInput
                id="settings-whatsapp"
                value={form.whatsapp}
                maxLength={50}
                onChange={(event) => updateField("whatsapp", event.target.value)}
                disabled={saving}
                placeholder="+34 600 000 000"
              />
            </Field>

            <Field label="Email" htmlFor="settings-email">
              <TextInput
                id="settings-email"
                type="email"
                value={form.email}
                maxLength={254}
                onChange={(event) => updateField("email", event.target.value)}
                disabled={saving}
                placeholder="contacto@ejemplo.com"
              />
            </Field>

            <Field label="Zona de servicio" htmlFor="settings-service-area">
              <TextInput
                id="settings-service-area"
                value={form.serviceArea}
                maxLength={150}
                onChange={(event) =>
                  updateField("serviceArea", event.target.value)
                }
                disabled={saving}
                placeholder="Elche y alrededores"
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Dirección" htmlFor="settings-address">
                <TextInput
                  id="settings-address"
                  value={form.address}
                  maxLength={300}
                  onChange={(event) => updateField("address", event.target.value)}
                  disabled={saving}
                  placeholder="Dirección del negocio"
                />
              </Field>
            </div>
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="mb-2 text-lg font-medium text-primary">
            Redes sociales
          </h2>
          <p className="mb-5 text-sm text-muted">
            Usá URLs completas (por ejemplo, https://instagram.com/tu-negocio).
            Otros enlaces sociales existentes, como YouTube, se conservan al
            guardar.
          </p>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Instagram" htmlFor="settings-instagram">
              <TextInput
                id="settings-instagram"
                type="url"
                value={form.social.instagram}
                maxLength={500}
                onChange={(event) => updateSocial("instagram", event.target.value)}
                disabled={saving}
                placeholder="https://instagram.com/tu-negocio"
              />
            </Field>

            <Field label="Facebook" htmlFor="settings-facebook">
              <TextInput
                id="settings-facebook"
                type="url"
                value={form.social.facebook}
                maxLength={500}
                onChange={(event) => updateSocial("facebook", event.target.value)}
                disabled={saving}
                placeholder="https://facebook.com/tu-negocio"
              />
            </Field>
          </div>

          {youtubeUrl && (
            <div className="mt-5 rounded-lg border border-border bg-background px-4 py-3 text-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                YouTube
              </p>
              <p className="mt-1 break-all font-medium text-text">
                {youtubeUrl}
              </p>
              <p className="mt-1 text-xs text-muted">
                Este enlace existente se conserva sin cambios.
              </p>
            </div>
          )}
        </section>

        <div className="space-y-3">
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
