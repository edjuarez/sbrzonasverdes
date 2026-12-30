export type ContentSectionMediaPosition = "left" | "right";
export type ContentSectionTextAlignment = "left" | "center";
export type ContentSectionPresentation = "plain" | "surface";
export type ContentSectionStatus = "draft" | "published";

export interface ContentSection {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  image_alt: string | null;
  media_position: ContentSectionMediaPosition;
  text_alignment: ContentSectionTextAlignment;
  presentation: ContentSectionPresentation;
  position: number;
}
