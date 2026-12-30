import { useEffect, useState, type ReactNode } from "react";
import { useHomeContent } from "../contexts/homeContent";
import { useSiteSettings } from "../contexts/siteSettings";

const MIN_LOADER_DURATION_MS = 400;
const EXIT_DURATION_MS = 300;
const LOADER_DOTS = [0, 1, 2];

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);

    mediaQuery.addEventListener("change", handleChange);

    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return prefersReducedMotion;
}

interface AppLoaderProps {
  children: ReactNode;
  footer: ReactNode;
}

export default function AppLoader({ children, footer }: AppLoaderProps) {
  const { loading: homeLoading } = useHomeContent();
  const { loading: settingsLoading } = useSiteSettings();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const ready = !homeLoading && !settingsLoading;
  const shouldExit = ready && minimumElapsed;

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setMinimumElapsed(true),
      MIN_LOADER_DURATION_MS,
    );

    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!shouldExit || hasCompleted) {
      return;
    }

    const timeout = window.setTimeout(
      () => setHasCompleted(true),
      prefersReducedMotion ? 0 : EXIT_DURATION_MS,
    );

    return () => window.clearTimeout(timeout);
  }, [hasCompleted, prefersReducedMotion, shouldExit]);

  const showContent = shouldExit || hasCompleted;
  const exiting = shouldExit && !hasCompleted;

  return (
    <>
      <main className={`relative ${showContent ? "" : "pt-16"}`}>
        {showContent && (
          <div className="animate-loader-content motion-reduce:animate-none">
            {children}
          </div>
        )}

        {!hasCompleted && (
          <div
            role="status"
            aria-live="polite"
            aria-label="Cargando contenido"
            className={`flex items-center justify-center bg-background transition-opacity duration-300 ease-out motion-reduce:transition-none ${
              exiting
                ? "pointer-events-none absolute inset-x-0 bottom-0 top-16 z-40 opacity-0"
                : "relative min-h-[calc(100svh-4rem)] opacity-100"
            }`}
          >
            <div className="flex flex-col items-center gap-6">
              <img
                src="/images/logo.webp"
                alt="SBR Zonas Verdes"
                className="h-auto w-40 animate-loader-logo select-none motion-reduce:animate-none md:w-48"
              />

              <div
                className="flex items-center gap-2"
                aria-hidden="true"
              >
                {LOADER_DOTS.map((dot) => (
                  <span
                    key={dot}
                    className="h-1.5 w-1.5 animate-loader-dot rounded-full bg-secondary motion-reduce:animate-none"
                    style={{ animationDelay: `${dot * 150}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {showContent && (
        <div className="animate-loader-content motion-reduce:animate-none">
          {footer}
        </div>
      )}
    </>
  );
}
