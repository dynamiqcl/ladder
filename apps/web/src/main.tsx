import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Marco } from './componentes/Marco';
import { Aviso, Cargando } from './componentes/ui';
import { ErrorApi } from './lib/api';
import { ProveedorSesion, useSesion } from './lib/sesion';
import { CitacionDetalle } from './paginas/CitacionDetalle';
import { CitacionNueva } from './paginas/CitacionNueva';
import { Citaciones } from './paginas/Citaciones';
import { ElegirCompania } from './paginas/ElegirCompania';
import { Ingreso } from './paginas/Ingreso';
import { Inicio } from './paginas/Inicio';
import { VoluntarioDetalle } from './paginas/VoluntarioDetalle';
import { VoluntarioNuevo } from './paginas/VoluntarioNuevo';
import { Voluntarios } from './paginas/Voluntarios';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (n, e) => !(e instanceof ErrorApi && e.status >= 400 && e.status < 500) && n < 2,
      refetchOnWindowFocus: false,
    },
  },
});

/** Decide qué mostrar según el estado de la sesión. */
function Puerta() {
  const { token, usuario, cargando, activa } = useSesion();
  if (!token) return <Ingreso />;
  if (cargando) return <Cargando texto="Abriendo tu compañía…" />;
  if (!usuario) return <div className="p-8"><Aviso>No se pudo cargar tu sesión. Vuelve a ingresar.</Aviso></div>;
  if (!activa) return <ElegirCompania />;
  return <Outlet />;
}

function SoloGestion() {
  const { puedeGestionar } = useSesion();
  return puedeGestionar ? <Outlet /> : <Navigate to="/" replace />;
}

const router = createBrowserRouter([
  {
    element: <Puerta />,
    children: [
      {
        element: <Marco />,
        children: [
          { index: true, element: <Inicio /> },
          { path: 'citaciones', element: <Citaciones /> },
          { path: 'citaciones/:id', element: <CitacionDetalle /> },
          {
            element: <SoloGestion />,
            children: [
              { path: 'citaciones/nueva', element: <CitacionNueva /> },
              { path: 'voluntarios', element: <Voluntarios /> },
              { path: 'voluntarios/nuevo', element: <VoluntarioNuevo /> },
              { path: 'voluntarios/:id', element: <VoluntarioDetalle /> },
            ],
          },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <ProveedorSesion>
        <RouterProvider router={router} />
      </ProveedorSesion>
    </QueryClientProvider>
  </StrictMode>,
);
