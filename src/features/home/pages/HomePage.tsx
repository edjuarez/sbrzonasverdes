import Navbar from '../../../components/layout/Navbar';
import About from '../sections/About';
import Contact from '../sections/Contact';
import Footer from '../sections/Footer';
import Hero from '../sections/Hero';
import Projects from '../sections/Projects';
import Services from '../sections/Services';
import Benefits from '../sections/Benefits';

export default function HomePage() {
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <About />
        <Services />
        <Projects />
        <Benefits />
        <Contact />
        <Footer />
        {/* Resto de secciones */}
      </main>
    </>
  );
}