/* Rendu de test avec les fournisseurs de l'application : client TanStack
   Query neuf (sans nouvel essai, pour que les erreurs s'affichent aussitôt)
   et routeur en mémoire (pour lire l'URL après une interaction). */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";

export interface OptionsRendu {
  /** URL initiale (chemin et paramètres), par exemple « /historique?sport=foot ». */
  url?: string;
  /** Motif de route sous lequel l'élément est monté (défaut : « * »). */
  chemin?: string;
}

export interface RenduAvecFournisseurs extends RenderResult {
  router: ReturnType<typeof createMemoryRouter>;
  queryClient: QueryClient;
}

export function creerQueryClientDeTest(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

/** Rend `element` dans un routeur mémoire et un QueryClientProvider. */
export function rendreAvecFournisseurs(
  element: ReactElement,
  { url = "/", chemin = "*" }: OptionsRendu = {},
): RenduAvecFournisseurs {
  const queryClient = creerQueryClientDeTest();
  const router = createMemoryRouter(
    [
      { path: chemin, element },
      // Cible des liens sortants, pour pouvoir suivre une navigation.
      ...(chemin === "*" ? [] : [{ path: "*", element: <p>Autre écran</p> }]),
    ],
    { initialEntries: [url] },
  );
  const resultat = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...resultat, router, queryClient };
}
