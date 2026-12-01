-- Bransh — profil personnalisable (photo, couleur) et connexion avec Google
-- À exécuter dans Supabase > SQL Editor.

-- 1. Nouvelles informations de profil
alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists accent text not null default 'orange';

alter table public.profiles drop constraint if exists profiles_accent_check;
alter table public.profiles
  add constraint profiles_accent_check
  check (accent in ('orange', 'bleu', 'vert', 'violet', 'rose', 'turquoise'));

-- Une personne ne peut référencer qu'une photo rangée dans son propre dossier
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles
  add constraint profiles_avatar_path_check
  check (avatar_path is null or avatar_path like (id::text || '/%'));

alter table public.profiles drop constraint if exists profiles_commune_length;
alter table public.profiles
  add constraint profiles_commune_length
  check (commune is null or char_length(commune) <= 60);

grant update (avatar_path, accent) on public.profiles to authenticated;

-- 2. Espace de stockage des photos de profil (lecture publique, 300 Ko maximum, JPEG)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 307200, array['image/jpeg'])
on conflict (id) do update
  set public = true,
      file_size_limit = 307200,
      allowed_mime_types = array['image/jpeg'];

drop policy if exists "bransh avatars envoyer" on storage.objects;
create policy "bransh avatars envoyer" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bransh avatars lister" on storage.objects;
create policy "bransh avatars lister" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bransh avatars supprimer" on storage.objects;
create policy "bransh avatars supprimer" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. Le fil affiche la photo de l'auteur (colonne ajoutée en dernier)
create or replace view public.reports_feed with (security_invoker = true) as
select
  r.id, r.title, r.body, r.place_name, r.occurred_at, r.witnessed,
  r.importance, r.status, r.hidden, r.created_at, r.updated_at,
  st_y(r.location::geometry) as lat,
  st_x(r.location::geometry) as lng,
  c.slug  as category_slug,
  c.label as category_label,
  p.display_name as author_name,
  p.trust_score  as author_trust,
  (select count(*) from public.report_votes v
     where v.report_id = r.id and v.kind = 'confirm') as confirmations,
  (select count(*) from public.report_votes v
     where v.report_id = r.id and v.kind = 'contest') as contestations,
  r.is_demo,
  p.avatar_path as author_avatar
from public.reports r
join public.categories c on c.id = r.category_id
join public.profiles   p on p.id = r.author_id;

-- 4. Création du profil à l'inscription : reprend le nom donné par Google si besoin
--    (limité à 40 caractères pour respecter la règle du pseudo)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  v_name := left(trim(coalesce(
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  )), 40);
  if char_length(trim(v_name)) < 2 then
    v_name := 'Citoyen';
  end if;

  insert into public.profiles (id, display_name) values (new.id, v_name);
  return new;
end;
$$;
