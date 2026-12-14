import { beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOG_LINK_SECONDS, catalogSizeSchema, isCatalogImage } from "./catalog-access";

const mocks = vi.hoisted(() => ({ from: vi.fn(), list: vi.fn(), sign: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: mocks.from } },
}));
import { publishCatalogImages } from "./catalog.server";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ list: mocks.list, createSignedUrls: mocks.sign });
});

describe("Catalog publication permissions", () => {
  it("only accepts integer sizes 34 through 47", async () => {
    expect(catalogSizeSchema.parse(34)).toBe(34);
    expect(catalogSizeSchema.parse(47)).toBe(47);
    for (const size of [33, 48, 34.5, "34", "../private"]) {
      expect(catalogSizeSchema.safeParse(size).success).toBe(false);
    }
    await expect(publishCatalogImages(33)).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("excludes hidden files, non-images, and nested or escaping paths", () => {
    expect(isCatalogImage("Louis vuitton.jpg")).toBe(true);
    for (const name of [".emptyFolderPlaceholder", ".hidden.jpg", "secret.pdf", "../secret.jpg", "folder/photo.png", "folder\\photo.jpg"]) {
      expect(isCatalogImage(name)).toBe(false);
    }
  });

  it("only signs catalog images from the fixed bucket and selected folder", async () => {
    mocks.list.mockResolvedValue({ data: [
      { id: "a", name: "shoe.jpg" }, { id: "b", name: "private.pdf" },
      { id: "c", name: "../secret.jpg" }, { id: null, name: "folder.jpg" },
    ], error: null });
    mocks.sign.mockResolvedValue({ data: [
      { path: "34/shoe.jpg", signedUrl: "https://example.com/signed" },
      { path: "private/secret.jpg", signedUrl: "https://example.com/private" },
    ], error: null });
    const result = await publishCatalogImages(34);
    expect(mocks.from).toHaveBeenCalledWith("tenis");
    expect(mocks.list).toHaveBeenCalledWith("34", expect.objectContaining({ limit: 1000, offset: 0 }));
    expect(mocks.sign).toHaveBeenCalledWith(["34/shoe.jpg"], 1800);
    expect(CATALOG_LINK_SECONDS).toBe(1800);
    expect(result).toEqual([{ id: "34/shoe.jpg", storage_path: "34/shoe.jpg", url: "https://example.com/signed" }]);
  });

  it("returns no links for an empty size folder", async () => {
    mocks.list.mockResolvedValue({ data: [{ id: "placeholder", name: ".emptyFolderPlaceholder" }], error: null });
    expect(await publishCatalogImages(44)).toEqual([]);
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it("does not expose private service errors to visitors", async () => {
    mocks.list.mockResolvedValue({ data: null, error: { message: "private internal detail" } });
    await expect(publishCatalogImages(34)).rejects.toThrow("Não foi possível carregar o catálogo.");
  });
});