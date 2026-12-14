import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CATALOG_LINK_SECONDS, catalogSizeSchema, isCatalogImage } from "./catalog-access";
import type { Modelo } from "./catalog";

// Privileged publication boundary: callers can choose a supported size, never
// a bucket or arbitrary object path. No private metadata leaves this module.
export async function publishCatalogImages(input: number): Promise<Modelo[]> {
  const size = catalogSizeSchema.parse(input);
  const storage = supabaseAdmin.storage.from("tenis");
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.list(String(size), {
      limit: 1000, offset, sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw new Error("Não foi possível carregar o catálogo.");
    for (const file of data) {
      if (file.id && isCatalogImage(file.name)) paths.push(`${size}/${file.name}`);
    }
    if (data.length < 1000) break;
  }
  if (!paths.length) return [];
  const { data, error } = await storage.createSignedUrls(paths, CATALOG_LINK_SECONDS);
  if (error) throw new Error("Não foi possível carregar o catálogo.");
  const allowed = new Set(paths);
  return data.flatMap((file) =>
    file.path && allowed.has(file.path) && file.signedUrl && !file.error
      ? [{ id: file.path, storage_path: file.path, url: file.signedUrl }]
      : [],
  );
}