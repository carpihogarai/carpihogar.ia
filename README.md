# CarpiHogar - ERP + Ecommerce

Proyecto Next.js 14 con App Router, TypeScript, TailwindCSS y Prisma para la gestión de un negocio de carpintería.

## Pasos para Iniciar

1.  **Instalar Dependencias**
    Asegúrate de tener Node.js y npm instalados. Luego, ejecuta:
    ```bash
    npm install
    ```

2.  **Configurar Variables de Entorno**
    Copia el archivo `.env.example` y renómbralo a `.env.local`. Actualiza la variable `DATABASE_URL` con la cadena de conexión de tu base de datos PostgreSQL.
    ```bash
    cp .env.example .env.local
    ```

3.  **Aplicar Migraciones de la Base de Datos**
    Este comando creará todas las tablas en tu base de datos según el `schema.prisma`.
    ```bash
    npx prisma migrate dev
    ```

4.  **Insertar Datos Iniciales (Seed)**
    Este comando ejecutará el script en `prisma/seed.ts` para poblar la base de datos con datos mínimos, como la configuración inicial y categorías.
    ```bash
    npm run seed
    ```

5.  **Iniciar el Servidor de Desarrollo**
    ```bash
    npm run dev
    ```

Después de estos pasos, la aplicación estará disponible en [http://localhost:3000](http://localhost:3000).

## UI & shadcn/ui

La interfaz de usuario se construye utilizando componentes inspirados en **shadcn/ui**, pero implementados localmente para evitar dependencias externas de CLI.

### Dependencias de UI

Si aún no están instaladas, agrega las siguientes dependencias para los componentes base y los iconos:

```bash
npm install lucide-react class-variance-authority clsx tailwind-merge @radix-ui/react-slot @radix-ui/react-label @radix-ui/react-separator @radix-ui/react-checkbox @radix-ui/react-dialog @radix-ui/react-toast
```

### Componentes Agregados

Los siguientes componentes se han añadido en `src/components/ui/`:
- `Badge`
- `Button`
- `Card`
- `Checkbox`
- `Dialog`
- `Input`
- `Label`
- `Select`
- `Separator`
- `Table`
- `Textarea`
- `Toast`

### Sistema de Notificaciones (Toast)

Para mostrar notificaciones (toasts), sigue estos pasos:

1.  **Asegúrate de que el `Toaster` esté en tu layout principal**, como en `src/app/dashboard/layout.tsx`.

    ```tsx
    import { Toaster } from "@/components/ui/toast";

    export default function Layout({ children }) {
      return (
        <Toaster>
          {/* El resto de tu layout */}
          {children}
        </Toaster>
      );
    }
    ```

2.  **Usa el hook `useToast` en tus componentes de cliente** para obtener la función que dispara las notificaciones.

    ```tsx
    "use client";
    import { useToast } from "@/components/ui/toast";
    import { Button } from "@/components/ui/button";

    export function MyComponent() {
      const addToast = useToast();

      return (
        <Button
          onClick={() => {
            addToast({
              title: "¡Hola!",
              description: "Esta es una notificación de ejemplo.",
              type: "success", // 'success', 'error', 'warning', 'info'
            });
          }}
        >
          Mostrar Notificación
        </Button>
      );
    }
    ```
