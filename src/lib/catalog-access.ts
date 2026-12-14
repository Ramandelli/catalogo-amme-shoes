import { z } from "zod";

export const catalogSizeSchema = z.number().int().min(34).max(47);
export const CATALOG_LINK_SECONDS = 30 * 60;

// Only direct image files inside a supported size folder may be published.
export function isCatalogImage(name: string): boolean {
  return !name.startsWith(".") && !/[\\/\u0000-\u001f]/.test(name) && /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(name);
}