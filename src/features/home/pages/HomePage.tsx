import About from '../sections/About';
import Contact from '../sections/Contact';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import Services from '../sections/Services';
import Benefits from '../sections/Benefits';

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <About />
        <Services />
        <Projects />
        <Benefits />
        <Contact />
        {/* Resto de secciones */}
      </main>
    </>
  );
}