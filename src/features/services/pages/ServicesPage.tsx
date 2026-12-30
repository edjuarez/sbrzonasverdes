import { useHomeContent } from '../../../contexts/homeContent';
import Services from '../../home/sections/Services';
import CallToActionBanner from '../../../components/ui/CallToActionBanner';

export default function ServicesPage() {
  const { content, loading, error } = useHomeContent();

  if (loading) return null;

  if (error || !content) {
    return (
      <p className="mx-auto max-w-[1200px] px-page py-20 text-muted">
        No se pudo cargar el contenido.
      </p>
    );
  }

  return (
    <>
      <Services content={content.services} />
      <CallToActionBanner />
    </>
  );
}
