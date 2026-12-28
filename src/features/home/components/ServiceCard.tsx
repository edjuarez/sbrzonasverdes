
import { FiArrowUpRight } from 'react-icons/fi';

interface ServiceCardProps {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export default function ServiceCard({
  title,
  description,
  image,
  imageAlt,
}: ServiceCardProps) {
  return (
    <article className="group relative aspect-square overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl">
      {/* Background image */}
      <img
        src={image}
        alt={imageAlt}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
      />

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/25 transition-colors duration-500 group-hover:bg-black/65" />

      {/* Description - centered */}
      <div className="absolute inset-0 flex items-center justify-center px-8 text-center">
        <p className="max-w-md text-lg font-medium leading-relaxed text-white opacity-100 transition-all duration-500 md:translate-y-3 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:text-xl">
          {description}
        </p>
      </div>

      {/* Bottom title */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-gradient-to-t from-black/60 to-transparent p-6 pt-16 md:p-8 md:pt-20">
        <h3 className="text-2xl font-semibold text-white md:text-3xl lg:text-4xl">
          {title}
        </h3>

        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/70 text-white transition-all duration-300 group-hover:rotate-45 group-hover:bg-white group-hover:text-primary">
          <FiArrowUpRight size={22} />
        </span>
      </div>
    </article>
  );
}
