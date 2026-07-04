# Dojo Team Ramirez — Sistema de gestión

App web para administrar la academia: atletas, asistencia, horarios y pagos,
con datos guardados en una base de datos real (Supabase), acceso protegido
con usuario y contraseña, y listas configurables (cinturones, categorías,
instructores, niveles, tipos de clase, conceptos de pago).

## 1. Crear la base de datos en Supabase (gratis)

1. Entra a https://supabase.com y crea una cuenta / inicia sesión.
2. Crea un **nuevo proyecto** (elige nombre, contraseña de base de datos y región).
3. Cuando el proyecto esté listo, ve a **SQL Editor** → **New query**.
4. Abre el archivo `supabase-schema.sql` de esta carpeta, copia todo su contenido,
   pégalo en el editor y presiona **Run**. Esto crea las tablas (atletas,
   horarios, pagos, asistencia, configuración) con seguridad activada: solo
   un usuario autenticado puede leer o escribir datos.
5. Ve a **Project Settings → API**. Ahí vas a encontrar dos datos que necesitas:
   - **Project URL**
   - **anon public key**

## 2. Crear tu usuario de acceso (login)

La app ahora pide correo y contraseña reales para entrar. Este script SQL no
crea ningún usuario, así que:

1. En el panel de Supabase, ve a **Authentication → Users**.
2. Haz clic en **Add user → Create new user**.
3. Escribe tu correo y una contraseña, y marca **Auto Confirm User**.
4. Con ese correo y contraseña vas a iniciar sesión en la app.

Puedes repetir este paso para crear un usuario por cada instructor o
administrador que necesite entrar. Si alguien olvida su contraseña, puede
usar el enlace "¿Olvidaste tu contraseña?" de la pantalla de inicio (Supabase
le enviará un correo, siempre que tengas configurado el envío de correos en
tu proyecto).

## 3. Configurar el proyecto en tu computadora

1. Necesitas tener instalado [Node.js](https://nodejs.org) (versión 18 o más reciente).
2. Abre una terminal dentro de esta carpeta y ejecuta:
   ```
   npm install
   ```
3. Copia el archivo `.env.example` y renómbralo a `.env` (si ya tienes un
   `.env` con tus datos, no hace falta tocarlo).
4. Abre `.env` y pega ahí tu Project URL y tu anon key de Supabase:
   ```
   VITE_SUPABASE_URL=https://tuproyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-llave-anonima-publica
   ```
5. Corre la app en tu computadora para probarla:
   ```
   npm run dev
   ```
   Se abrirá en `http://localhost:5173`. Inicia sesión con el usuario que
   creaste en el paso 2.

## 4. Publicarlo como app en internet (Vercel, gratis)

1. Sube esta carpeta a un repositorio de GitHub (puedes usar GitHub Desktop
   o `git init` / `git add .` / `git commit -m "primera version"` / `git push`).
   El archivo `.env` no se sube porque ya está en `.gitignore`.
2. Entra a https://vercel.com, inicia sesión con tu cuenta de GitHub.
3. Haz clic en **Add New → Project** y selecciona tu repositorio.
4. Vercel detecta automáticamente que es un proyecto Vite. Antes de darle a
   "Deploy", abre la sección **Environment Variables** y agrega las mismas
   dos variables de tu `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Presiona **Deploy**. En un par de minutos tendrás una URL pública, por
   ejemplo `dojo-team-ramirez.vercel.app`, que puedes compartir con quien
   quieras. Solo va a poder entrar quien tenga un usuario creado en el
   paso 2.

## 5. Instalarlo como app en el celular

Una vez publicado en Vercel, abre esa URL desde el navegador del celular
(Chrome en Android, Safari en iPhone) y usa la opción **"Agregar a pantalla
de inicio"**. Queda como un ícono más, y se abre a pantalla completa como
una app nativa.

## 6. Personalizar cinturones, categorías, instructores, etc.

Dentro de la app, entra a la pestaña **Configuración** (ícono de engranaje
en el menú lateral). Ahí puedes, sin tocar código:

- Agregar, renombrar, eliminar y reordenar **cinturones** (con su color).
- Agregar, renombrar o eliminar **categorías**, **instructores**, **niveles**,
  **tipos de clase** y **conceptos de pago**.

Los cambios se guardan al instante en Supabase y se reflejan de inmediato en
los formularios de atletas, horarios, asistencia y pagos.

## Notas importantes

- **Seguridad:** el acceso a los datos ahora requiere haber iniciado sesión
  (Supabase Auth) y las políticas de la base de datos (RLS) solo permiten
  leer/escribir a usuarios autenticados. La llave "anon" sigue siendo visible
  en el código del sitio publicado (es normal en apps de Supabase), pero por
  sí sola ya no da acceso a los datos.
- **Datos sensibles:** la app guarda información de menores de edad (nombre,
  dirección, notas médicas, alergias, datos de acudientes). Crea usuarios
  solo para las personas de confianza que realmente necesiten acceso, y usa
  contraseñas fuertes.
- **Módulos incluidos:** panel con estadísticas y gráficos, atletas (alta,
  edición, baja, búsqueda y filtros), asistencia (marcado rápido e
  historial), horarios por grupo y día, pagos con alertas de vencimiento, y
  configuración de listas editables.
- **Módulos pendientes** (se pueden agregar después): inventario, exámenes
  de grado, competencias, exportación a PDF/Excel, notificaciones
  automáticas, QR para carnés/asistencia, roles distintos por usuario y modo
  sin conexión (PWA offline).
