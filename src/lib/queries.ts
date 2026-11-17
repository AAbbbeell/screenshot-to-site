import { queryOptions } from "@tanstack/react-query";
import { getHomeData, getProductBySlug, getSettings, listCategories, listProducts, type ShopFilters } from "./catalog.functions";

export const settingsQuery = () =>
  queryOptions({ queryKey: ["settings"], queryFn: () => getSettings(), staleTime: 60_000 });

export const homeQuery = () => queryOptions({ queryKey: ["home"], queryFn: () => getHomeData() });

export const categoriesQuery = () =>
  queryOptions({ queryKey: ["categories"], queryFn: () => listCategories(), staleTime: 60_000 });

export const productsQuery = (filters: ShopFilters) =>
  queryOptions({ queryKey: ["products", filters], queryFn: () => listProducts({ data: filters }) });

export const productQuery = (slug: string) =>
  queryOptions({ queryKey: ["product", slug], queryFn: () => getProductBySlug({ data: { slug } }) });
