export interface ContentSectionSlotConfig {
  key: string;
  label: string;
}

const CONTENT_SECTION_SLOTS: Record<string, readonly ContentSectionSlotConfig[]> = {
  about: [{ key: "after-intro", label: "Después de la presentación" }],
};

export function getContentSectionSlots(pageKey: string) {
  if (!Object.prototype.hasOwnProperty.call(CONTENT_SECTION_SLOTS, pageKey)) {
    return null;
  }

  return CONTENT_SECTION_SLOTS[pageKey];
}

export function isAllowedContentSectionPage(pageKey: string) {
  return getContentSectionSlots(pageKey) !== null;
}

export function isAllowedContentSectionSlot(pageKey: string, slotKey: string) {
  return Boolean(
    getContentSectionSlots(pageKey)?.some((slot) => slot.key === slotKey),
  );
}
