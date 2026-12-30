import type {
  AboutContent,
  BenefitsContent,
  ContactContent,
  FooterContent,
  HeroContent,
  ServicesContent,
} from "../home/services/homeService";

export interface AdminUser {
  username: string;
}

export interface KdfParams {
  version: number;
  algorithm: string;
  hash: string;
  iterations: number;
}

export interface AdminAuthConfig {
  salt: string;
  kdf: KdfParams;
}

export interface AdminSessionResponse {
  user: AdminUser;
  csrfToken: string;
  expiresAt: number;
}

export type EditableHomeSection =
  | "hero"
  | "about"
  | "services"
  | "benefits"
  | "contact"
  | "footer";

export interface AdminHomeContent {
  hero: HeroContent;
  about: AboutContent;
  services: ServicesContent;
  benefits: BenefitsContent;
  contact: ContactContent;
  footer: FooterContent;
}

export type AdminWorkStatus = "draft" | "published";

export interface AdminWorkMedia {
  id: string;
  media_type: "image" | "video";
  alt_text: string | null;
  position: number;
  url: string;
}

export interface AdminWork {
  id: string;
  title: string;
  description: string | null;
  status: AdminWorkStatus;
  position: number;
  created_at: string;
  updated_at: string;
  media: AdminWorkMedia[];
}

export interface AdminGalleryItem {
  id: string;
  title: string;
  description: string | null;
  media_type: "image" | "video";
  status: AdminWorkStatus;
  position: number;
  url: string;
}

export interface AdminGalleryContent {
  title: string;
  description: string;
  items: AdminGalleryItem[];
}

export interface AdminSettings {
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  serviceArea: string;
  social: {
    instagram: string;
    facebook: string;
    youtube?: string;
    [key: string]: string | undefined;
  };
}

export interface AdminSettingsInput {
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  serviceArea: string;
  social: {
    instagram: string;
    facebook: string;
  };
}

export interface HomeMediaUploadResponse {
  key: string;
  url: string;
  mediaType: "image" | "video";
  contentType: string;
  size: number;
}
