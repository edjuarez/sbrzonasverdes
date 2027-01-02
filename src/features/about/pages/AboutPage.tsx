import { useHomeContent } from '../../../contexts/homeContent';
import About from '../../home/sections/About';
import CallToActionBanner from '../../../components/ui/CallToActionBanner';
import PageContentSections from '../../content-sections/components/PageContentSections';

export default function AboutPage() {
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
      <About content={content.about} />
      <PageContentSections pageKey="about" slotKey="after-intro" />
      <CallToActionBanner />
    </>
  );
}
