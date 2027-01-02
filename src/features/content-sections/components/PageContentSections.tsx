import { useEffect, useState } from "react";
import { getPublishedContentSections } from "../services/contentSectionsService";
import type { ContentSection } from "../types";
import ContentSectionBlock from "./ContentSectionBlock";

interface PageContentSectionsProps {
  pageKey: string;
  slotKey: string;
}

export default function PageContentSections({
  pageKey,
  slotKey,
}: PageContentSectionsProps) {
  const [sections, setSections] = useState<ContentSection[]>([]);

  useEffect(() => {
    let active = true;

    getPublishedContentSections(pageKey, slotKey)
      .then((data) => {
        if (active) {
          setSections(data);
        }
      })
      .catch(() => {
        if (active) {
          setSections([]);
        }
      });

    return () => {
      active = false;
    };
  }, [pageKey, slotKey]);

  if (sections.length === 0) {
    return null;
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-16 px-page md:space-y-24">
      {sections.map((section) => (
        <ContentSectionBlock key={section.id} section={section} />
      ))}
    </div>
  );
}
