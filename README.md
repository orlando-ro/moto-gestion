# Moto Gestión

Aplicación web instalable (PWA) para llevar el control diario de alquiler de motocicletas en República Dominicana (tarifa por defecto **RD$300/día**, 7 días a la semana, con soporte para días exonerados, abonos parciales, vista previa de cobro en vivo, sincronización en tiempo real y modo offline).

## Configuración rápida con Firebase

1. **Crear proyecto en Firebase:**
   - Entra a [Firebase Console](https://console.firebase.google.com/) y crea un proyecto nuevo.
2. **Activar Authentication:**
   - Ve a **Authentication → Sign-in method** y activa **Email/Password**.
   - En la pestaña **Users**, crea las cuentas de tus padres (por ejemplo, una cuenta por cada uno o una compartida).
3. **Activar Firestore Database:**
   - Ve a **Firestore Database → Create database** (modo producción).
   - Copia o despliega las reglas incluidas en `firestore.rules` (`firebase deploy --only firestore:rules`).
4. **Configurar variables de entorno:**
   - En Firebase → **Project settings → Your apps → Web**, registra una app web y copia las credenciales.
   - Copia `.env.example` a `.env` y rellena los valores `VITE_FIREBASE_*`.
5. **Ejecutar localmente:**
   ```bash
   npm install
   npm run dev
   ```
6. **Publicar e instalar en los celulares de tus padres:**
   - Genera la versión de producción con `npm run build` y publícala gratis en **Firebase Hosting** (`firebase deploy`) o **Vercel**.
   - Abre el enlace en Chrome (Android) o Safari (iPhone) y elige **"Agregar a pantalla de inicio"** para que aparezca con su ícono como una app normal.

## Scripts

- `npm run dev` — servidor de desarrollo
- `npm test` — ejecuta todas las pruebas unitarias y de componentes (Vitest)
- `npm run build` — verifica TypeScript y compila la PWA en `dist/`
