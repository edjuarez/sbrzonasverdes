import { createContext, useContext } from "react";
import type { HomeContent } from "../features/home/services/homeService";

export interface HomeContentContextType {
  content: HomeContent | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export const HomeContentContext =
  createContext<HomeContentContextType | null>(null);

export function useHomeContent() {
  const context = useContext(HomeContentContext);

  if (!context) {
    throw new Error(
      "useHomeContent debe utilizarse dentro de HomeContentProvider",
    );
  }

  return context;
}
