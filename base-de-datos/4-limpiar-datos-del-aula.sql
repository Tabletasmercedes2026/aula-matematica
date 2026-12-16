-- =====================================================================
-- LIMPIAR SUPABASE PARA EMPEZAR DE NUEVO CON LA VERSIÓN NUEVA
-- Pega SOLO la opción que necesites en Supabase → SQL Editor → Run.
-- (No es necesario volver a ejecutar 1-, 2- ni 3-crear...: las tablas y funciones se quedan.)
-- =====================================================================

-- ---------- OPCIÓN A (recomendada) ----------
-- Borra TODO lo del aula: preguntas y respuestas antiguas, evaluaciones, secciones,
-- libros, videos, mensajes, entregas, comentarios y fotos/archivos.
-- NO borra a las personas (alumnas, docentes, director, administrador).
truncate table public.docs;
truncate table public.archivos;
delete from public.sesiones;   -- cierra las sesiones abiertas: todos vuelven a ingresar con su DNI


-- ---------- OPCIÓN B (borra también a las personas) ----------
-- Usa esto solo si quieres volver a cargar los Excel desde cero.
-- Quita las dos rayas "--" del inicio de las 3 líneas siguientes para activarlas.
-- truncate table public.sesiones, public.usuarios cascade;
-- truncate table public.docs;
-- truncate table public.archivos;
-- Después ejecuta de nuevo 2-usuarios-iniciales.sql y sube los Excel desde Registros.


-- ---------- OPCIÓN C (borrar todo el proyecto) ----------
-- En Supabase: Project Settings → General → "Delete project".
-- Luego crea un proyecto nuevo y repite los pasos del LEEME (1-, 2- y 3-).
