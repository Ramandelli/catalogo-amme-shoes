import { getCatalogImages } from "./catalog.functions";

export const SIZES = Array.from({ length: 14 }, (_, i) => 34 + i);

export type Modelo = { id: string; storage_path: string; url: string };

// O servidor publica apenas as imagens do catálogo com links temporários.
export async function fetchModelos(size: number): Promise<Modelo[]> {
  return getCatalogImages({ data: size });
}
