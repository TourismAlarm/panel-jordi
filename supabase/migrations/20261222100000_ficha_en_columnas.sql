-- T4.5 · Las listas (ELSA, Hoy y el arnés) leen solo la cabecera del guion, no el guion entero.
-- Son columnas calculadas por la base: valen para lo que escriba cualquiera (panel, Antonio o el PC) sin tocar a ninguno,
-- y no se pueden quedar viejas. La cabecera la sigue interpretando lib/guion.ts, que es quien sabe leerla.
-- La app las lee con el select que ya tiene sobre «videos».
alter table public.videos
  add column cabecera_guion text generated always as (substring(guion_md from '^---\n.*?\n---')) stored,
  add column tiene_guion boolean not null generated always as (coalesce(guion_md, '') <> '') stored;
