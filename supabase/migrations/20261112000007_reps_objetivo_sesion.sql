-- VIRTUS · Reps objetivo del ejercicio dentro de la sesión
-- El cumplimiento (Logrado / Parcial / No logrado) se mide contra las reps que pedía el plan ese día
-- ("8" o "8–10"). Sin esta columna, al volver a leer la sesión de la nube solo quedaban las reps hechas.
-- Es texto porque el catálogo usa rangos; se permite null para las sesiones guardadas antes de este cambio.
alter table public.sesiones_ejercicios
    add column reps_objetivo text check (char_length(reps_objetivo) <= 20);
