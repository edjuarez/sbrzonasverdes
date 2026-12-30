import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { FiEye, FiEyeOff, FiLock } from "react-icons/fi";
import { getPasswordValidationError } from "../../../../shared/admin-auth.mjs";
import { useAdminAuth } from "../auth/adminAuth";
import { getErrorMessage } from "../api/adminApi";
import {
  AdminFullPageLoader,
  Alert,
  Button,
  Field,
  TextInput,
} from "../components/AdminUi";

interface LoginLocationState {
  from?: {
    pathname?: string;
  };
}

export default function AdminLoginPage() {
  const { status, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "loading") {
    return <AdminFullPageLoader label="Verificando sesión..." />;
  }

  if (status === "authenticated") {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    if (!username.trim() || !password) {
      setError("Ingresá tu usuario y contraseña.");
      return;
    }

    const passwordError = getPasswordValidationError(password);

    if (passwordError) {
      setError(passwordError);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      await login(username, password);
      const from = (location.state as LoginLocationState | null)?.from
        ?.pathname;
      const destination =
        from && from.startsWith("/admin") && from !== "/admin/login"
          ? from
          : "/admin";
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(
        getErrorMessage(loginError, "No se pudo iniciar sesión."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-border bg-surface p-7 shadow-sm sm:p-9">
          <div className="mb-8 flex flex-col items-center text-center">
            <img
              src="/images/logo.webp"
              alt="SBR Zonas Verdes"
              className="mb-6 h-12 w-auto object-contain"
            />
            <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-secondary">
              <FiLock size={14} aria-hidden="true" />
              Panel de administración
            </span>
            <h1 className="text-2xl font-medium tracking-tight text-primary sm:text-3xl">
              Iniciar sesión
            </h1>
            <p className="mt-2 text-sm text-muted">
              Ingresá con tus credenciales de administrador.
            </p>
          </div>

          {error && (
            <div className="mb-5">
              <Alert tone="error">{error}</Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Field label="Usuario" htmlFor="admin-username" required>
              <TextInput
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={submitting}
                placeholder="tu-usuario"
                autoFocus
              />
            </Field>

            <Field label="Contraseña" htmlFor="admin-password" required>
              <div className="relative">
                <TextInput
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={submitting}
                  placeholder="Tu contraseña"
                  className="pr-11"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-text"
                  tabIndex={-1}
                >
                  {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                </button>
              </div>
            </Field>

            <Button
              type="submit"
              loading={submitting}
              className="w-full py-3"
            >
              {submitting ? "Verificando..." : "Ingresar"}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted">
            Acceso exclusivo para administradores. La verificación de la
            contraseña se realiza de forma segura en tu navegador.
          </p>
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/"
            className="text-sm font-medium text-primary transition-colors hover:text-secondary"
          >
            Volver al sitio público
          </Link>
        </div>
      </div>
    </div>
  );
}
