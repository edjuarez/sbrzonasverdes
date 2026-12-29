
import { useEffect, useState } from 'react';
import About from '../sections/About';
import Contact from '../sections/Contact';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import Services from '../sections/Services';
import Benefits from '../sections/Benefits';
import {
  getHomeContent,
  type HomeContent,
} from '../services/homeService';

export default function HomePage() {
  const [content, setContent] = useState<HomeContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    getHomeContent()
      .then(setContent)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return null;

  if (error || !content) {
    return <p>No se pudo cargar el contenido.</p>;
  }

  return (
    <main>
      <Hero content={content.hero} />
      <About content={content.about} />
      <Services content={content.services} />
      <Projects content={content.projects} />
      <Benefits />
      <Contact />
    </main>
  );
}
