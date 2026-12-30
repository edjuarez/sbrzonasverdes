import { useHomeContent } from '../../../contexts/homeContent';
import About from '../sections/About';
import Contact from '../sections/Contact';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import Services from '../sections/Services';
import Benefits from '../sections/Benefits';

export default function HomePage() {
  const { content, loading, error } = useHomeContent();

  if (loading) return null;

  if (error || !content) {
    return <p>No se pudo cargar el contenido.</p>;
  }

  return (
    <>
      <Hero content={content.hero} />
      <About content={content.about} />
      <Services content={content.services} />
      <Projects content={content.projects} />
      <Benefits />
      <Contact />
    </>
  );
}
