-- Jour J : schéma. Aucune table n'est lisible directement depuis le navigateur :
-- la sécurité (RLS) est active sans règle d'ouverture, tout passe par les fonctions de la migration suivante.
create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(btrim(nom)) between 2 and 60),
  commune text not null default '' check (length(commune) <= 60),
  logo text check (logo is null or (logo like 'data:image/%' and length(logo) < 90000)),
  cree_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now()
);
-- categorie vide = administrateur du club, sinon responsable de cette catégorie
create table public.membres (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  categorie text check (categorie in ('U7','U9','U11','U13','U15','U18','U20','Loisir')),
  nom text not null check (length(btrim(nom)) between 2 and 60),
  cree_le timestamptz not null default now(),
  unique nulls not distinct (club_id, user_id, categorie)
);
create index on public.membres(user_id);
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  categorie text check (categorie in ('U7','U9','U11','U13','U15','U18','U20','Loisir')),
  nom text not null default '',
  email text not null,
  jeton uuid not null unique default gen_random_uuid(),
  expire_le timestamptz not null default now() + interval '30 days',
  acceptee_le timestamptz,
  cree_par uuid references auth.users(id) on delete set null
);
create index on public.invitations(club_id);
create table public.joueurs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null check (length(btrim(nom)) between 2 and 60),
  naissance date not null,
  licence text not null default '' check (length(licence) <= 20),
  gardien boolean not null default false,
  club_id uuid references public.clubs(id) on delete set null,
  statut text not null default 'attente' check (statut in ('attente','ok','refuse')),
  cree_le timestamptz not null default now()
);
create index on public.joueurs(user_id);
create index on public.joueurs(club_id);
create table public.tournois (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  nom text not null check (length(btrim(nom)) between 2 and 60),
  cat text not null check (cat in ('U7','U9','U11','U13','U15','U18','U20','Loisir')),
  debut date not null,
  fin date not null,
  lieu text not null default '' check (length(lieu) <= 80),
  places int not null check (places between 2 and 64),
  validation boolean not null default true,
  date_limite date not null,
  date_desistement date not null,
  regles jsonb not null,
  orga jsonb not null default '{}',
  fige jsonb,                               -- équipes et réglages au moment de l'ouverture du direct
  chrono jsonb not null default '{}',
  retard int not null default 0,
  frais_payes int not null default 0,       -- centimes
  frais_par text[] not null default '{}',
  annule_le timestamptz,
  cree_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now(),
  check (fin >= debut and fin <= debut + 9),
  check (date_limite <= debut and date_desistement <= debut)
);
create index on public.tournois(club_id);
create index on public.tournois(debut);
create table public.equipes (
  id uuid primary key default gen_random_uuid(),
  tournoi_id uuid not null references public.tournois(id) on delete cascade,
  club_id uuid references public.clubs(id) on delete set null,
  nom text not null check (length(btrim(nom)) between 2 and 60),
  email text not null default '',
  statut text not null check (statut in ('invitee','demande','acceptee','refusee','retiree')),
  acompte_recu boolean not null default false,
  regle_recu boolean not null default false,
  retrait jsonb,
  jeton uuid not null unique default gen_random_uuid(),
  cree_le timestamptz not null default now()
);
create index on public.equipes(tournoi_id);
create index on public.equipes(club_id);
create table public.inscrits (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  joueur_id uuid references public.joueurs(id) on delete set null,
  nom text not null check (length(btrim(nom)) between 2 and 60),
  numero int check (numero between 1 and 99),
  licence text not null default '' check (length(licence) <= 20),
  gardien boolean not null default false,
  surclasse text,                           -- catégorie d'origine
  renfort text,                             -- club d'origine
  statut text not null default 'inscrit' check (statut in ('propose','inscrit')),
  cree_le timestamptz not null default now()
);
create index on public.inscrits(equipe_id);
create index on public.inscrits(joueur_id);
create table public.encadrants (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  nom text not null check (length(btrim(nom)) between 2 and 60),
  role text not null check (role in ('Coach','Coach adjoint','Dirigeant','Soigneur')),
  licence text not null default '' check (length(licence) <= 20)
);
create index on public.encadrants(equipe_id);
create table public.matchs (
  tournoi_id uuid not null references public.tournois(id) on delete cascade,
  i int not null check (i between 0 and 2000),
  etat jsonb not null,
  maj timestamptz not null default now(),
  primary key (tournoi_id, i)
);
create table public.paiements_frais (
  id uuid primary key default gen_random_uuid(),
  tournoi_id uuid not null references public.tournois(id) on delete restrict,
  centimes int not null check (centimes > 0),
  joueurs int not null,
  par text not null,
  user_id uuid references auth.users(id) on delete set null,
  session text unique,
  paye_le timestamptz,
  cree_le timestamptz not null default now()
);
create index on public.paiements_frais(tournoi_id);

do $$ declare t text; begin
  foreach t in array array['clubs','membres','invitations','joueurs','tournois','equipes','inscrits','encadrants','matchs','paiements_frais'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
