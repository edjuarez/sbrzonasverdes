
import { Link } from 'react-router-dom';
import ProjectGallery from '../components/ProjectGallery';
import type { ProjectsContent } from '../services/homeService';

interface ProjectsProps {
  content: ProjectsContent;
}

export default function Projects({ content }: ProjectsProps) {
  return (
    <section
      id="trabajos"
      className="mx-auto max-w-[1200px] px-page py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="mb-5 block text-sm font-medium uppercase tracking-[0.15em] text-secondary">
              Trabajos realizados
            </span>

            <h2 className="text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
              {content.title}
            </h2>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted md:text-lg">
              {content.description}
            </p>
          </div>

          <Link
            to="/trabajos"
            className="w-fit shrink-0 border-b border-primary pb-2 text-sm font-medium text-primary transition-colors hover:text-secondary"
          >
            Ver todos los trabajos
          </Link>
        </div>

        <ProjectGallery />
      </div>
    </section>
  );
}
