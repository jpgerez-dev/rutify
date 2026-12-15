# Rutify

Gestión de alumnos y rutinas de gimnasio para personal trainers, con exportación a PDF ilustrado.

## Puesta en marcha

1. Node 22+.
2. `npm install`
3. Crear un proyecto en [Supabase](https://supabase.com) y copiar `.env.example` a `.env.local` con sus claves.
4. En Supabase → Authentication → Sign In / Providers: **desactivar "Allow new users to sign up"** y crear el usuario del entrenador en Authentication → Users.
5. `npx supabase login` y `npx supabase link --project-ref <ref>`
6. `npm run db:push` y `npm run db:types`
7. `npm run seed:ejercicios` para cargar la biblioteca de ejercicios (con imágenes) al usuario de `ENTRENADOR_EMAIL`
8. `npm run dev` y abrir http://localhost:3000

Ver `CLAUDE.md` para la arquitectura y las convenciones.

## Créditos

Ejercicios e imágenes: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense, dominio público).
