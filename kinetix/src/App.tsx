import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { AppLayout } from "./layout/AppLayout";
import { DonneesGenerales } from "./pages/DonneesGenerales";
import { DonneesSpecifiques } from "./pages/DonneesSpecifiques";
import { Export } from "./pages/Export";
import { Historique } from "./pages/Historique";
import { NouvelleAnalyse } from "./pages/NouvelleAnalyse";
import { Tracking } from "./pages/Tracking";

// Un seul nouvel essai : l'état d'erreur d'un écran apparaît après 1 s environ, pas 8.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
});

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/nouvelle-analyse" replace /> },
      { path: "nouvelle-analyse", element: <NouvelleAnalyse /> },
      { path: "historique", element: <Historique /> },
      { path: "tracking", element: <Tracking /> },
      { path: "donnees-generales", element: <DonneesGenerales /> },
      { path: "donnees-specifiques", element: <DonneesSpecifiques /> },
      { path: "export", element: <Export /> },
      { path: "*", element: <Navigate to="/nouvelle-analyse" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
