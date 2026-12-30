import {
  FiAward,
  FiCheckCircle,
  FiClock,
  FiHeart,
  FiFeather,
  FiShield,
  FiTool,
  FiUserCheck,
} from "react-icons/fi";

export const DEFAULT_BENEFIT_ICON_ID = "FiCheckCircle";

export const BENEFIT_ICON_MAP = {
  FiCheckCircle,
  FiShield,
  FiUserCheck,
  FiClock,
  FiAward,
  FiFeather,
  FiHeart,
  FiTool,
} as const;

export type BenefitIconId = keyof typeof BENEFIT_ICON_MAP;

export const BENEFIT_ICON_OPTIONS: ReadonlyArray<{
  id: BenefitIconId;
  label: string;
}> = [
  { id: "FiCheckCircle", label: "Check" },
  { id: "FiShield", label: "Escudo" },
  { id: "FiUserCheck", label: "Usuario verificado" },
  { id: "FiClock", label: "Reloj" },
  { id: "FiAward", label: "Premio" },
  { id: "FiFeather", label: "Pluma" },
  { id: "FiHeart", label: "Corazón" },
  { id: "FiTool", label: "Herramienta" },
];

const validBenefitIconIds = new Set<string>(
  BENEFIT_ICON_OPTIONS.map((option) => option.id),
);

export function isBenefitIconId(value: unknown): value is BenefitIconId {
  return typeof value === "string" && validBenefitIconIds.has(value);
}

export function normalizeBenefitIconId(value: unknown): BenefitIconId {
  return isBenefitIconId(value) ? value : DEFAULT_BENEFIT_ICON_ID;
}

export function getBenefitIcon(value: unknown) {
  return BENEFIT_ICON_MAP[normalizeBenefitIconId(value)];
}
