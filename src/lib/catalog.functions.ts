import { createServerFn } from "@tanstack/react-start";
import { catalogSizeSchema } from "./catalog-access";

export const getCatalogImages = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => catalogSizeSchema.parse(input))
  .handler(async ({ data }) => {
    const { publishCatalogImages } = await import("./catalog.server");
    return publishCatalogImages(data);
  });