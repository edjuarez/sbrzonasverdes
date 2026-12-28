
const images = [
  {
    src: '/images/projects/projects_1.webp',
    alt: 'Piscina residencial',
    className: 'md:col-span-2 md:row-span-2',
  },
  {
    src: '/images/projects/projects_2.webp',
    alt: 'Jardín cuidado',
    className: '',
  },
  {
    src: '/images/projects/projects_3.jpg',
    alt: 'Zona verde residencial',
    className: '',
  },
  {
    src: '/images/projects/projects_4.webp',
    alt: 'Piscina exterior',
    className: '',
  },
  {
    src: '/images/projects/projects_5.jpg',
    alt: 'Jardín y espacios exteriores',
    className: '',
  },
];

export default function ProjectGallery() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:grid-rows-2 md:gap-5">
      {images.map((image, index) => (
        <div
          key={image.src}
          className={`group relative min-h-40 overflow-hidden md:min-h-64 ${image.className}`}
        >
          <img
            src={image.src}
            alt={image.alt}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />

          <div className="absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/15" />
        </div>
      ))}
    </div>
  );
}
