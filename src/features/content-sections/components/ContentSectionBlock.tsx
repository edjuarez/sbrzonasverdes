import type { ContentSection } from "../types";

interface ContentSectionBlockProps {
  section: ContentSection;
}

export default function ContentSectionBlock({
  section,
}: ContentSectionBlockProps) {
  const hasImage = Boolean(section.image_url);
  const imageOnRight = section.media_position === "right";
  const centered = section.text_alignment === "center";
  const surface = section.presentation === "surface";

  return (
    <section
      className={
        surface
          ? "rounded-3xl border border-border bg-surface p-6 sm:p-8 md:p-10"
          : ""
      }
    >
      <div
        className={`grid items-stretch gap-10 md:gap-16 ${
          hasImage ? "md:grid-cols-2" : ""
        }`}
      >
        {hasImage && (
          <div
            className={`min-h-[280px] overflow-hidden md:min-h-[360px] ${
              imageOnRight ? "md:order-2" : "md:order-1"
            }`}
          >
            <img
              src={section.image_url ?? undefined}
              alt={section.image_alt || section.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div
          className={`flex flex-col justify-center ${
            hasImage
              ? imageOnRight
                ? "md:order-1"
                : "md:order-2"
              : "mx-auto w-full max-w-3xl"
          } ${centered ? "items-center text-center" : "items-start text-left"}`}
        >
          <h2 className="mb-6 max-w-xl text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl">
            {section.title}
          </h2>

          <p className="max-w-xl whitespace-pre-line text-base leading-relaxed text-text md:text-lg">
            {section.description}
          </p>
        </div>
      </div>
    </section>
  );
}
