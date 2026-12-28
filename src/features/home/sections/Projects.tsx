
import { Link } from 'react-router-dom';
import ProjectGallery from '../components/ProjectGallery';

export default function Projects() {
  return (
    <section
      id="trabajos"
      className="bg-background px-6 py-20 lg:px-10 lg:py-28"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section heading */}
        <div className="mb-12 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="mb-5 block text-sm font-medium uppercase tracking-[0.15em] text-secondary">
              Trabajos realizados
            </span>

            <h2 className="text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
              Cada espacio tiene su historia
            </h2>
          </div>

          <Link
            to="/trabajos"
            className="w-fit border-b border-primary pb-2 text-sm font-medium text-primary transition-colors hover:text-secondary"
          >
            Ver todos los trabajos
          </Link>
        </div>

        {/* Project gallery */}
        <ProjectGallery />
      </div>
    </section>
  );
}
