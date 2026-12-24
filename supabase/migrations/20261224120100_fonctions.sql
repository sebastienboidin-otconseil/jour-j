-- Deux formules : « complet » (0,20 € par joueur inscrit) et « direct » (planning, scores et classements seulement :
-- 5 € l'événement jusqu'à 8 équipes, 2 € par équipe au-delà).
alter table public.tournois add column formule text not null default 'complet' check (formule in ('complet','direct'));

-- ============ Outils internes (non appelables depuis le navigateur) ============
create schema if not exists interne;
create or replace function interne.refus(m text) returns void language plpgsql as $$ begin raise exception '%', m using errcode='P0001'; end $$;
create or replace function interne.jour() returns date language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;
create or replace function interne.moi() returns uuid language plpgsql stable as $$ begin if auth.uid() is null then raise exception 'Connectez-vous pour continuer' using errcode='P0001'; end if; return auth.uid(); end $$;
-- saison de juillet à juin, catégorie selon l'année de naissance
create or replace function interne.categorie(n date, d date) returns text language sql immutable as $$
  select case when a<7 then 'U7' when a<9 then 'U9' when a<11 then 'U11' when a<13 then 'U13' when a<15 then 'U15' when a<18 then 'U18' when a<20 then 'U20' else 'Seniors' end
  from (select extract(year from d)::int-(case when extract(month from d)<7 then 1 else 0 end)-extract(year from n)::int a) x $$;
create or replace function interne.rang(c text) returns int language sql immutable as $$ select array_position(array['U7','U9','U11','U13','U15','U18','U20','Seniors'], case c when 'Loisir' then 'Seniors' else c end) $$;
create or replace function interne.admin(c uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from membres where club_id=c and user_id=auth.uid() and categorie is null) $$;
create or replace function interne.gere(c uuid, k text) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from membres where club_id=c and user_id=auth.uid() and (categorie is null or categorie=k)) $$;
create or replace function interne.tournoi(t uuid) returns public.tournois language plpgsql stable security definer set search_path=public as $$
  declare r tournois; begin select * into r from tournois where id=t; if r.id is null or not interne.gere(r.club_id,r.cat) then perform interne.refus('Tournoi introuvable dans votre espace'); end if; return r; end $$;
create or replace function interne.equipe(e uuid) returns public.equipes language plpgsql stable security definer set search_path=public as $$
  declare r equipes; k text; begin select q.* into r from equipes q where q.id=e; select cat into k from tournois where id=r.tournoi_id;
  if r.id is null or r.club_id is null or not interne.gere(r.club_id,k) then perform interne.refus('Équipe introuvable dans votre espace'); end if; return r; end $$;
create or replace function interne.joueurs_inscrits(t uuid) returns int language sql stable security definer set search_path=public as $$
  select count(*)::int from inscrits i join equipes e on e.id=i.equipe_id where e.tournoi_id=t and e.statut='acceptee' and i.statut='inscrit' $$;
create or replace function interne.prix_direct(n int) returns int language sql immutable as $$ select case when n<=8 then 500 else n*200 end $$;
-- 0,20 € par joueur. Après règlement, jusqu'à 5 ajouts offerts ; dès le 6e, tous les ajouts sont dus.
create or replace function interne.frais_dus(t uuid) returns int language sql stable security definer set search_path=public as $$
  select case when f='direct' then greatest(interne.prix_direct(e)-p,0) when p>0 and n*20-p<=100 then 0 else greatest(n*20-p,0) end from (select interne.joueurs_inscrits(t) n, frais_payes p, formule f, places e from tournois where id=t) x $$;
create or replace function interne.commence(t uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from matchs where tournoi_id=t and etat->>'st'<>'next') $$;
-- un tournoi commencé n'est jamais coupé
create or replace function interne.ouvert(t uuid) returns boolean language sql stable security definer set search_path=public as $$
  select interne.commence(t) or (interne.frais_dus(t)=0 and (interne.joueurs_inscrits(t)>0 or exists(select 1 from tournois where id=t and formule='direct'))) $$;
create or replace function interne.places_prises(t uuid) returns int language sql stable security definer set search_path=public as $$ select count(*)::int from equipes where tournoi_id=t and statut in ('acceptee','invitee') $$;
create or replace function interne.nom_membre(c uuid) returns text language sql stable security definer set search_path=public as $$
  select nom||case when categorie is null then ', administrateur du club' else ', espace '||categorie end from membres where club_id=c and user_id=auth.uid() order by categorie nulls first limit 1 $$;

create or replace function interne.lire_regles(d jsonb) returns jsonb language plpgsql immutable as $$
declare r jsonb:='{}'; k text; v numeric; b jsonb:='{"fix":[0,5000],"price":[0,500],"min":[1,30],"max":[1,30],"gmin":[0,4],"gmax":[0,4],"smin":[0,10],"smax":[0,10],"sp":[0,500],"ac":[0,5000],"dp":[1,100],"rf":[0,20]}';
begin
  for k in select jsonb_object_keys(b) loop
    if k='rf' and (d->k is null or d->k='null'::jsonb) then r:=r||jsonb_build_object('rf',null); continue; end if;
    v:=coalesce((d->>k)::numeric,0);
    if k='dp' and v=0 then v:=50; end if;
    if v<(b->k->>0)::numeric or v>(b->k->>1)::numeric then perform interne.refus('Une valeur du tournoi est hors limites : '||k); end if;
    if k not in('fix','price','sp','ac') then v:=round(v); end if;
    r:=r||jsonb_build_object(k,v);
  end loop;
  if (r->>'max')::int<(r->>'min')::int then perform interne.refus('Le maximum de joueurs doit être au moins égal au minimum'); end if;
  if (r->>'gmax')::int<(r->>'gmin')::int or (r->>'gmin')::int>(r->>'min')::int then perform interne.refus('Vérifiez le nombre de gardiens'); end if;
  if (r->>'smax')::int<(r->>'smin')::int then perform interne.refus('Vérifiez le nombre d’encadrants'); end if;
  if (r->>'ac')::numeric>(r->>'fix')::numeric+(r->>'price')::numeric*(r->>'min')::int then perform interne.refus('L’acompte dépasse le prix de l’équipe au minimum'); end if;
  return r||jsonb_build_object('lic',case when d->>'lic' in('opt','obl','non') then d->>'lic' else 'opt' end,'ap',case when d->>'ap' in('date','deg','non','oui') then d->>'ap' else 'date' end,
    'dr',case when d->>'dr' in('fixe','pct','tout','rien') then d->>'dr' else 'pct' end,'dj',case when d->>'dj' in('transf','rend','perdu') then d->>'dj' else 'transf' end,'pol',case when d->>'pol' in('orga','club','auto') then d->>'pol' else 'orga' end);
end $$;

-- résumé d'une équipe pour les listes
create or replace function interne.resume(e public.equipes) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('id',e.id,'nom',e.nom,'statut',e.statut,'club_id',e.club_id,'club',(select nom from clubs where id=e.club_id),'logo',(select logo from clubs where id=e.club_id),'acompte',e.acompte_recu,'regle',e.regle_recu,'retrait',e.retrait,
   'n',count(*) filter(where i.statut='inscrit'),'g',count(*) filter(where i.statut='inscrit' and i.gardien),'lic',count(*) filter(where i.statut='inscrit' and i.licence<>''),'sc',count(*) filter(where i.statut='inscrit' and i.surclasse is not null),
   'rf',count(*) filter(where i.statut='inscrit' and i.renfort is not null),'dispo',count(*) filter(where i.statut='propose'),'st',(select count(*) from encadrants where equipe_id=e.id)) from inscrits i where i.equipe_id=e.id $$;
create or replace function interne.fiche(t public.tournois) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('id',t.id,'formule',t.formule,'nom',t.nom,'cat',t.cat,'debut',t.debut,'fin',t.fin,'lieu',t.lieu,'places',t.places,'prises',interne.places_prises(t.id),'validation',t.validation,'date_limite',t.date_limite,'date_desistement',t.date_desistement,'regles',t.regles,
   'club_id',t.club_id,'organisateur',c.nom,'logo',c.logo,'annule',t.annule_le is not null,'direct',t.fige is not null and interne.ouvert(t.id)) from clubs c where c.id=t.club_id $$;

-- ============ Compte ============
create or replace function public.mon_compte() returns jsonb language plpgsql stable security definer set search_path=public as $$ begin perform interne.moi(); return jsonb_build_object(
  'clubs',coalesce((select jsonb_agg(x order by x->>'nom') from (select jsonb_build_object('id',c.id,'nom',c.nom,'commune',c.commune,'logo',c.logo,'admin',bool_or(m.categorie is null),'cats',coalesce(jsonb_agg(m.categorie) filter(where m.categorie is not null),'[]')) x from membres m join clubs c on c.id=m.club_id where m.user_id=auth.uid() group by c.id) q),'[]'),
  'joueurs',(select count(*) from joueurs where user_id=auth.uid())); end $$;
create or replace function public.compte_supprimer() returns void language plpgsql security definer set search_path=public as $$ declare u uuid:=interne.moi(); begin
  if exists(select 1 from membres m where user_id=u and categorie is null and not exists(select 1 from membres x where x.club_id=m.club_id and x.categorie is null and x.user_id<>u) and exists(select 1 from tournois t where t.club_id=m.club_id and t.fin>=interne.jour() and t.annule_le is null))
  then perform interne.refus('Vous êtes le seul administrateur d’un club qui a un tournoi à venir. Nommez un autre administrateur d’abord.'); end if;
  update inscrits set nom='Joueur retiré',licence='' where joueur_id in(select id from joueurs where user_id=u);
  delete from auth.users where id=u; end $$;

-- ============ Clubs et responsables ============
create or replace function public.clubs_liste(q text default '') returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'commune',commune) order by nom),'[]') from (select * from clubs where nom ilike '%'||q||'%' or commune ilike '%'||q||'%' order by nom limit 200) c $$;
create or replace function public.club_creer(p_nom text, p_commune text, p_responsable text) returns uuid language plpgsql security definer set search_path=public as $$ declare u uuid:=interne.moi(); r uuid; begin
  if (select count(*) from clubs where cree_par=u)>=5 then perform interne.refus('Vous avez déjà créé 5 clubs'); end if;
  if exists(select 1 from clubs where lower(btrim(nom))=lower(btrim(p_nom)) and lower(btrim(commune))=lower(btrim(p_commune))) then perform interne.refus('Ce club a déjà un espace. Demandez une invitation à son administrateur.'); end if;
  insert into clubs(nom,commune,cree_par) values(btrim(p_nom),btrim(coalesce(p_commune,'')),u) returning id into r;
  insert into membres(club_id,user_id,nom) values(r,u,btrim(p_responsable)); return r; end $$;
create or replace function public.club_modifier(p_club uuid, p_nom text, p_commune text, p_logo text) returns void language plpgsql security definer set search_path=public as $$ begin
  if not interne.admin(p_club) then perform interne.refus('Seul un administrateur du club peut modifier l’espace'); end if;
  update clubs set nom=btrim(p_nom),commune=btrim(coalesce(p_commune,'')),logo=nullif(p_logo,'') where id=p_club; end $$;
create or replace function public.club_detail(p_club uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$ declare a boolean:=interne.admin(p_club); ks text[]; begin perform interne.moi();
  select array_agg(categorie) into ks from membres where club_id=p_club and user_id=auth.uid() and categorie is not null;
  if not a and ks is null then perform interne.refus('Club introuvable dans vos espaces'); end if;
  return jsonb_build_object('admin',a,'cats',coalesce(to_jsonb(ks),'[]'),
   'membres',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'categorie',categorie,'moi',user_id=auth.uid()) order by categorie nulls first,nom),'[]') from membres where club_id=p_club),
   'invitations',case when a then (select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'email',email,'categorie',categorie,'jeton',jeton) order by email),'[]') from invitations where club_id=p_club and acceptee_le is null and expire_le>now()) else '[]' end,
   'joueurs',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'cat',k,'annee',extract(year from naissance),'gardien',gardien,'statut',statut,'tournois',(select count(*) from inscrits i join equipes e on e.id=i.equipe_id where i.joueur_id=j.id and i.statut='inscrit' and e.club_id=p_club),'renforts',(select count(*) from inscrits i join equipes e on e.id=i.equipe_id where i.joueur_id=j.id and i.statut='inscrit' and e.club_id is distinct from p_club)) order by interne.rang(k),nom),'[]')
      from (select *,interne.categorie(naissance,interne.jour()) k from joueurs where club_id=p_club and statut<>'refuse') j where a or k=any(ks) or (k='Seniors' and 'Loisir'=any(ks))),
   'organises',(select coalesce(jsonb_agg(interne.fiche(t)||jsonb_build_object('confirmees',(select count(*) from equipes where tournoi_id=t.id and statut='acceptee'),'demandes',(select count(*) from equipes where tournoi_id=t.id and statut='demande'),'joueurs',interne.joueurs_inscrits(t.id),'dus',interne.frais_dus(t.id),'payes',t.frais_payes) order by t.debut),'[]') from tournois t where t.club_id=p_club and (a or t.cat=any(ks))),
   'engagees',(select coalesce(jsonb_agg(jsonb_build_object('equipe',interne.resume(e),'tournoi',interne.fiche(t)) order by t.debut),'[]') from equipes e join tournois t on t.id=e.tournoi_id where e.club_id=p_club and (a or t.cat=any(ks)))); end $$;
create or replace function public.membre_inviter(p_club uuid, p_categorie text, p_nom text, p_email text) returns uuid language plpgsql security definer set search_path=public as $$ declare j uuid; begin
  if not interne.admin(p_club) and not (p_categorie is not null and interne.gere(p_club,p_categorie)) then perform interne.refus('Seul un administrateur peut inviter dans cette catégorie'); end if;
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform interne.refus('Vérifiez l’adresse e-mail'); end if;
  if (select count(*) from invitations where club_id=p_club and acceptee_le is null)>=60 then perform interne.refus('Trop d’invitations en attente'); end if;
  insert into invitations(club_id,categorie,nom,email,cree_par) values(p_club,p_categorie,btrim(p_nom),lower(btrim(p_email)),auth.uid()) returning jeton into j; return j; end $$;
create or replace function public.invitation_annuler(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  delete from invitations where id=p_id and interne.admin(club_id); if not found then perform interne.refus('Invitation introuvable'); end if; end $$;
create or replace function public.invitation_voir(p_jeton uuid) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('club',c.nom,'categorie',i.categorie,'nom',i.nom) from invitations i join clubs c on c.id=i.club_id where jeton=p_jeton and acceptee_le is null and expire_le>now() $$;
create or replace function public.invitation_accepter(p_jeton uuid, p_nom text) returns uuid language plpgsql security definer set search_path=public as $$ declare i invitations; u uuid:=interne.moi(); begin
  select * into i from invitations where jeton=p_jeton and acceptee_le is null and expire_le>now() for update; if i.id is null then perform interne.refus('Cette invitation n’est plus valable'); end if;
  insert into membres(club_id,user_id,categorie,nom) values(i.club_id,u,i.categorie,btrim(p_nom)) on conflict do nothing; update invitations set acceptee_le=now() where id=i.id; return i.club_id; end $$;
create or replace function public.membre_retirer(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare m membres; begin select * into m from membres where id=p_id;
  if m.id is null or not(interne.admin(m.club_id) or m.user_id=interne.moi()) then perform interne.refus('Seul un administrateur peut retirer un responsable'); end if;
  if m.categorie is null and (select count(*) from membres where club_id=m.club_id and categorie is null)<2 then perform interne.refus('Le club doit garder au moins un administrateur'); end if; delete from membres where id=p_id; end $$;

-- ============ Joueurs (espace participant) ============
create or replace function public.joueur_enregistrer(p_id uuid, p_nom text, p_naissance date, p_licence text, p_gardien boolean, p_club uuid, p_moi boolean default false) returns uuid language plpgsql security definer set search_path=public as $$ declare u uuid:=interne.moi(); r uuid; o joueurs; begin
  if p_naissance is null or p_naissance>interne.jour()-interval '3 years' or p_naissance<'1930-01-01' then perform interne.refus('Vérifiez la date de naissance'); end if;
  if p_moi and p_naissance>interne.jour()-interval '15 years' then perform interne.refus('Avant 15 ans, un parent crée le compte'); end if;
  if p_id is null then if (select count(*) from joueurs where user_id=u)>=12 then perform interne.refus('Un compte peut gérer 12 joueurs au maximum'); end if;
    insert into joueurs(user_id,nom,naissance,licence,gardien,club_id) values(u,btrim(p_nom),p_naissance,btrim(coalesce(p_licence,'')),coalesce(p_gardien,false),p_club) returning id into r; return r; end if;
  select * into o from joueurs where id=p_id and user_id=u; if o.id is null then perform interne.refus('Joueur introuvable'); end if;
  -- changer de club, de nom ou de date demande une nouvelle confirmation du club
  update joueurs set nom=btrim(p_nom),naissance=p_naissance,licence=btrim(coalesce(p_licence,'')),gardien=coalesce(p_gardien,false),club_id=p_club,statut=case when p_club is not distinct from o.club_id and p_naissance=o.naissance and btrim(p_nom)=o.nom and o.statut='ok' then 'ok' else 'attente' end where id=p_id; return p_id; end $$;
create or replace function public.joueur_supprimer(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not exists(select 1 from joueurs where id=p_id and user_id=interne.moi()) then perform interne.refus('Joueur introuvable'); end if;
  delete from inscrits i using equipes e, tournois t where i.joueur_id=p_id and e.id=i.equipe_id and t.id=e.tournoi_id and (i.statut='propose' or t.debut>interne.jour()); update inscrits set nom='Joueur retiré',licence='' where joueur_id=p_id; delete from joueurs where id=p_id; end $$;
create or replace function public.joueur_decision(p_id uuid, p_ok boolean) returns void language plpgsql security definer set search_path=public as $$ declare j joueurs; k text; begin select * into j from joueurs where id=p_id; k:=interne.categorie(j.naissance,interne.jour());
  if j.id is null or j.club_id is null or not interne.gere(j.club_id,case k when 'Seniors' then 'Loisir' else k end) then perform interne.refus('Demande introuvable'); end if; update joueurs set statut=case when p_ok then 'ok' else 'refuse' end where id=p_id; end $$;
create or replace function public.espace_participant() returns jsonb language plpgsql stable security definer set search_path=public as $$ begin perform interne.moi();
  return (select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'nom',j.nom,'naissance',j.naissance,'licence',j.licence,'gardien',j.gardien,'cat',interne.categorie(j.naissance,interne.jour()),'club_id',j.club_id,'club',c.nom,'logo',c.logo,'statut',j.statut,
   'tournois',(select coalesce(jsonb_agg(jsonb_build_object('equipe_id',e.id,'equipe',e.nom,'statut',e.statut,'regle',e.regle_recu,'inscrit',i.statut,'inscrit_id',i.id,'surclasse',i.surclasse,'renfort',i.renfort is not null,'tournoi',interne.fiche(t)) order by t.debut),'[]')
      from equipes e join tournois t on t.id=e.tournoi_id left join inscrits i on i.equipe_id=e.id and i.joueur_id=j.id
      where t.fin>=interne.jour() and t.annule_le is null and e.statut in('acceptee','demande') and (i.id is not null or (j.statut='ok' and e.club_id=j.club_id and interne.rang(interne.categorie(j.naissance,t.debut))=interne.rang(t.cat))))) order by j.cree_le),'[]')
   from joueurs j left join clubs c on c.id=j.club_id where j.user_id=auth.uid()); end $$;
create or replace function public.presence_proposer(p_equipe uuid, p_joueur uuid) returns void language plpgsql security definer set search_path=public as $$ declare j joueurs; e equipes; t tournois; begin
  select * into j from joueurs where id=p_joueur and user_id=interne.moi(); select * into e from equipes where id=p_equipe; select * into t from tournois where id=e.tournoi_id;
  if j.id is null or e.id is null or j.statut<>'ok' or j.club_id is distinct from e.club_id or e.statut<>'acceptee' or interne.rang(interne.categorie(j.naissance,t.debut))<>interne.rang(t.cat) or t.fin<interne.jour() then perform interne.refus('Cette équipe n’est pas ouverte à ce joueur'); end if;
  if exists(select 1 from inscrits where equipe_id=e.id and joueur_id=j.id) then return; end if;
  insert into inscrits(equipe_id,joueur_id,nom,licence,gardien,statut) values(e.id,j.id,j.nom,j.licence,j.gardien,'propose'); end $$;
create or replace function public.presence_retirer(p_inscrit uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  delete from inscrits i using joueurs j where i.id=p_inscrit and i.statut='propose' and j.id=i.joueur_id and j.user_id=interne.moi(); if not found then perform interne.refus('Contactez votre club pour retirer cette inscription'); end if; end $$;

-- ============ Tournois ============
create or replace function public.tournoi_enregistrer(p_id uuid, p_club uuid, p jsonb) returns uuid language plpgsql security definer set search_path=public as $$ declare t tournois; r uuid; g jsonb:=interne.lire_regles(p->'regles'); d date:=(p->>'debut')::date; f date:=coalesce((p->>'fin')::date,(p->>'debut')::date); n int:=(p->>'places')::int; begin perform interne.moi();
  if d is null then perform interne.refus('Indiquez la date du tournoi'); end if; if f<d then perform interne.refus('Le dernier jour doit suivre le premier'); end if; if f>d+9 then perform interne.refus('Un tournoi dure 10 jours au maximum'); end if;
  if (p->>'date_limite')::date>d or (p->>'date_desistement')::date>d then perform interne.refus('Les dates limites doivent précéder le tournoi'); end if;
  if p_id is null then
    if not interne.gere(p_club,p->>'cat') then perform interne.refus('Vous ne gérez pas cette catégorie'); end if; if d<interne.jour() then perform interne.refus('La date du tournoi est passée'); end if;
    if (select count(*) from tournois where club_id=p_club and fin>=interne.jour() and annule_le is null)>=60 then perform interne.refus('Trop de tournois en cours'); end if;
    insert into tournois(formule,club_id,nom,cat,debut,fin,lieu,places,validation,date_limite,date_desistement,regles,orga,cree_par) values(case when p->>'formule'='direct' then 'direct' else 'complet' end,p_club,btrim(p->>'nom'),p->>'cat',d,f,btrim(coalesce(p->>'lieu','')),n,coalesce((p->>'validation')::boolean,true),(p->>'date_limite')::date,(p->>'date_desistement')::date,g,coalesce(p->'orga','{}'),auth.uid()) returning id into r; return r; end if;
  t:=interne.tournoi(p_id); if interne.commence(p_id) then perform interne.refus('Le tournoi a commencé, ses règles ne changent plus'); end if;
  if n<interne.places_prises(p_id) then perform interne.refus(interne.places_prises(p_id)||' équipes ont déjà une place'); end if;
  -- la formule, la catégorie et le club ne changent pas après la création
  update tournois set nom=btrim(p->>'nom'),debut=d,fin=f,lieu=btrim(coalesce(p->>'lieu','')),places=n,validation=coalesce((p->>'validation')::boolean,true),date_limite=(p->>'date_limite')::date,date_desistement=(p->>'date_desistement')::date,regles=g where id=p_id; return p_id; end $$;
create or replace function public.tournoi_annuler(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_id); begin if interne.commence(p_id) then perform interne.refus('Un tournoi commencé ne peut pas être annulé'); end if; update tournois set annule_le=now(),fige=null where id=p_id; end $$;
create or replace function public.tournois_publics() returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(interne.fiche(t) order by t.debut,t.nom),'[]') from (select * from tournois where fin>=interne.jour()-40 and annule_le is null order by debut limit 400) t $$;
create or replace function public.tournoi_gestion(p_id uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_id); o boolean:=interne.ouvert(p_id); b boolean:=not interne.ouvert(p_id) and interne.jour()>=t.debut; begin
  return interne.fiche(t)||jsonb_build_object('ouvert',o,'bloque',b,'commence',interne.commence(p_id),'joueurs',interne.joueurs_inscrits(p_id),'dus',interne.frais_dus(p_id),'payes',t.frais_payes,'payes_par',to_jsonb(t.frais_par),
   'orga',case when b then null else t.orga end,'fige',case when b then null else t.fige end,'chrono',t.chrono,'retard',t.retard,
   'matchs',case when b then '[]' else (select coalesce(jsonb_agg(jsonb_build_object('i',i,'etat',etat) order by i),'[]') from matchs where tournoi_id=p_id) end,
   'equipes',(select coalesce(jsonb_agg(interne.resume(e)||jsonb_build_object('jeton',case when e.club_id is null then e.jeton end,'email',e.email,'inscrits',case when b then '[]' else (select coalesce(jsonb_agg(jsonb_build_object('nom',nom,'numero',numero,'licence',licence,'gardien',gardien,'surclasse',surclasse,'renfort',renfort) order by numero nulls last,nom),'[]') from inscrits where equipe_id=e.id and statut='inscrit') end,
      'encadrants',case when b then '[]' else (select coalesce(jsonb_agg(jsonb_build_object('nom',nom,'role',role,'licence',licence) order by role),'[]') from encadrants where equipe_id=e.id) end) order by e.cree_le),'[]') from equipes e where tournoi_id=p_id)); end $$;
create or replace function public.orga_enregistrer(p_id uuid, p_orga jsonb) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_id); begin
  if interne.commence(p_id) then perform interne.refus('Le tournoi a commencé, le planning est figé'); end if; if length(p_orga::text)>200000 then perform interne.refus('Planning trop volumineux'); end if; update tournois set orga=p_orga,fige=null where id=p_id; delete from matchs where tournoi_id=p_id; end $$;

-- ============ Équipes engagées ============
create or replace function public.equipe_engager(p_tournoi uuid, p_club uuid, p_nom text) returns uuid language plpgsql security definer set search_path=public as $$ declare t tournois; r uuid; begin perform interne.moi(); select * into t from tournois where id=p_tournoi for update;
  if t.id is null or t.annule_le is not null or t.debut<interne.jour() or t.formule='direct' then perform interne.refus('Ce tournoi n’accepte plus d’équipes'); end if; if not interne.gere(p_club,t.cat) then perform interne.refus('Vous ne gérez pas la catégorie '||t.cat||' de ce club'); end if;
  if interne.places_prises(t.id)>=t.places then perform interne.refus('Le tournoi est complet'); end if; if exists(select 1 from equipes where tournoi_id=t.id and lower(nom)=lower(btrim(p_nom)) and statut<>'refusee') then perform interne.refus('Une équipe porte déjà ce nom dans ce tournoi'); end if;
  if (select count(*) from equipes where tournoi_id=t.id and club_id=p_club and statut in('demande','acceptee'))>=4 then perform interne.refus('Un club engage 4 équipes au maximum'); end if;
  insert into equipes(tournoi_id,club_id,nom,statut) values(t.id,p_club,btrim(p_nom),case when t.validation and t.club_id<>p_club then 'demande' else 'acceptee' end) returning id into r; return r; end $$;
create or replace function public.equipe_inviter(p_tournoi uuid, p_nom text, p_email text) returns uuid language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_tournoi); j uuid; begin perform 1 from tournois where id=p_tournoi for update; if t.formule='direct' then perform interne.refus('Dans cette formule, saisissez directement le nom des équipes'); end if;
  if interne.places_prises(t.id)>=t.places then perform interne.refus('Toutes les places sont prises'); end if; if exists(select 1 from equipes where tournoi_id=t.id and lower(nom)=lower(btrim(p_nom)) and statut<>'refusee') then perform interne.refus('Une équipe porte déjà ce nom'); end if;
  insert into equipes(tournoi_id,nom,email,statut) values(t.id,btrim(p_nom),lower(btrim(coalesce(p_email,''))),'invitee') returning jeton into j; return j; end $$;
-- formule « direct » : l'organisateur saisit lui-même la liste des équipes, dans l'ordre
create or replace function public.equipes_saisir(p_tournoi uuid, p_noms text[]) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_tournoi); n text[]; begin perform 1 from tournois where id=p_tournoi for update;
  if t.formule<>'direct' then perform interne.refus('Dans la formule complète, les clubs s’inscrivent eux-mêmes'); end if; if interne.commence(t.id) then perform interne.refus('Le tournoi a commencé, les équipes ne changent plus'); end if;
  select coalesce(array_agg(btrim(x) order by o),'{}') into n from unnest(p_noms) with ordinality u(x,o) where btrim(x)<>'';
  if cardinality(n)>t.places then perform interne.refus('Le tournoi compte '||t.places||' équipes. Augmentez d’abord ce nombre.'); end if;
  if exists(select 1 from unnest(n) x where length(x) not between 2 and 60) then perform interne.refus('Un nom d’équipe contient de 2 à 60 caractères'); end if; if (select count(distinct lower(x)) from unnest(n) x)<cardinality(n) then perform interne.refus('Deux équipes portent le même nom'); end if;
  delete from equipes where tournoi_id=t.id; insert into equipes(tournoi_id,nom,statut,cree_le) select t.id,x,'acceptee',now()+o*interval '1 millisecond' from unnest(n) with ordinality u(x,o); end $$;
create or replace function public.engagement_voir(p_jeton uuid) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('nom',e.nom,'tournoi',interne.fiche(t)) from equipes e join tournois t on t.id=e.tournoi_id where e.jeton=p_jeton and e.club_id is null and e.statut='invitee' and t.annule_le is null and t.debut>=interne.jour() $$;
create or replace function public.engagement_accepter(p_jeton uuid, p_club uuid) returns uuid language plpgsql security definer set search_path=public as $$ declare e equipes; k text; begin perform interne.moi(); select * into e from equipes where jeton=p_jeton and club_id is null and statut='invitee' for update; select cat into k from tournois where id=e.tournoi_id;
  if e.id is null then perform interne.refus('Cette invitation n’est plus valable'); end if; if not interne.gere(p_club,k) then perform interne.refus('Vous ne gérez pas la catégorie '||k||' de ce club'); end if; update equipes set club_id=p_club,statut='acceptee' where id=e.id; return e.id; end $$;
create or replace function public.equipe_decision(p_id uuid, p_ok boolean) returns void language plpgsql security definer set search_path=public as $$ declare e equipes; t tournois; begin select * into e from equipes where id=p_id; t:=interne.tournoi(e.tournoi_id); perform 1 from tournois where id=t.id for update;
  if e.statut<>'demande' then perform interne.refus('Cette demande a déjà reçu une réponse'); end if; if p_ok and interne.places_prises(t.id)>=t.places then perform interne.refus('Le tournoi est complet'); end if; update equipes set statut=case when p_ok then 'acceptee' else 'refusee' end where id=p_id; end $$;
create or replace function public.equipe_pointer(p_id uuid, p_champ text, p_valeur boolean) returns void language plpgsql security definer set search_path=public as $$ declare e equipes; begin select * into e from equipes where id=p_id; perform interne.tournoi(e.tournoi_id);
  if p_champ='acompte' then update equipes set acompte_recu=p_valeur where id=p_id; elsif p_champ='regle' then update equipes set regle_recu=p_valeur,acompte_recu=acompte_recu or p_valeur where id=p_id; else perform interne.refus('Champ inconnu'); end if; end $$;
create or replace function public.equipe_retirer(p_id uuid, p_retrait jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$ declare e equipes; t tournois; o boolean; begin perform interne.moi(); select * into e from equipes where id=p_id; select * into t from tournois where id=e.tournoi_id;
  o:=t.id is not null and interne.gere(t.club_id,t.cat); if not o then e:=interne.equipe(p_id); end if; if interne.commence(t.id) then perform interne.refus('Le tournoi a commencé'); end if;
  if e.statut in('invitee','demande') then delete from equipes where id=p_id; else update equipes set statut='retiree',retrait=jsonb_build_object('par',case when o then 'orga' else 'club' end,'le',interne.jour()) where id=p_id; end if; end $$;
create or replace function public.equipe_reintegrer(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare e equipes; t tournois; begin select * into e from equipes where id=p_id; t:=interne.tournoi(e.tournoi_id); perform 1 from tournois where id=t.id for update; if e.statut<>'retiree' then return; end if; if interne.places_prises(t.id)>=t.places then perform interne.refus('Le tournoi est complet'); end if; update equipes set statut='acceptee',retrait=null where id=p_id; end $$;
create or replace function public.equipe_detail(p_id uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_id); t tournois; begin select * into t from tournois where id=e.tournoi_id;
  return jsonb_build_object('equipe',interne.resume(e),'tournoi',interne.fiche(t)||jsonb_build_object('commence',interne.commence(t.id)),
   'inscrits',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'numero',numero,'licence',licence,'gardien',gardien,'surclasse',surclasse,'renfort',renfort,'statut',statut,'relie',joueur_id is not null) order by cree_le),'[]') from inscrits where equipe_id=e.id),
   'encadrants',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'role',role,'licence',licence) order by nom),'[]') from encadrants where equipe_id=e.id),
   'choix',(select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'nom',j.nom,'cat',k,'gardien',j.gardien,'ecart',interne.rang(t.cat)-interne.rang(k)) order by interne.rang(k) desc,j.nom),'[]') from (select *,interne.categorie(naissance,t.debut) k from joueurs where club_id=e.club_id and statut='ok') j where interne.rang(t.cat)-interne.rang(k) in(0,1) and not exists(select 1 from inscrits i where i.equipe_id=e.id and i.joueur_id=j.id and i.statut='inscrit')),
   'precedentes',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'nom',tt.nom) order by tt.debut desc),'[]') from equipes x join tournois tt on tt.id=x.tournoi_id where x.club_id=e.club_id and x.id<>e.id and tt.cat=t.cat and exists(select 1 from inscrits where equipe_id=x.id and statut='inscrit'))); end $$;

-- contrôle unique pour tout ajout de joueur
create or replace function interne.inscrire(e public.equipes, j uuid, n text, num int, lic text, g boolean, sc text, rf text) returns uuid language plpgsql security definer set search_path=public as $$ declare t tournois; q int; r uuid; begin select * into t from tournois where id=e.tournoi_id for update;
  if e.statut<>'acceptee' then perform interne.refus('L’équipe n’a pas encore sa place dans le tournoi'); end if; if t.fin<interne.jour() then perform interne.refus('Le tournoi est terminé'); end if;
  if length(btrim(coalesce(n,'')))<2 then perform interne.refus('Indiquez le prénom et le nom'); end if;
  if exists(select 1 from inscrits where equipe_id=e.id and statut='inscrit' and (lower(nom)=lower(btrim(n)) or (j is not null and joueur_id=j))) then perform interne.refus(btrim(n)||' est déjà dans l’équipe'); end if;
  select count(*) into q from inscrits where equipe_id=e.id and statut='inscrit'; if q>=(t.regles->>'max')::int then perform interne.refus('La liste est complète, '||(t.regles->>'max')||' joueurs au maximum'); end if;
  if g and (select count(*) from inscrits where equipe_id=e.id and statut='inscrit' and gardien)>=(t.regles->>'gmax')::int then perform interne.refus('Le nombre maximum de gardiens est atteint'); end if;
  if rf is not null and t.regles->>'rf' is not null and (select count(*) from inscrits where equipe_id=e.id and statut='inscrit' and renfort is not null)>=(t.regles->>'rf')::int then perform interne.refus('L’organisateur accepte '||(t.regles->>'rf')||' renfort(s) au maximum par équipe'); end if;
  if j is not null then update inscrits set statut='inscrit',surclasse=sc,renfort=rf where equipe_id=e.id and joueur_id=j returning id into r; if r is not null then return r; end if; end if;
  insert into inscrits(equipe_id,joueur_id,nom,numero,licence,gardien,surclasse,renfort) values(e.id,j,btrim(n),num,btrim(coalesce(lic,'')),coalesce(g,false),sc,rf) returning id into r; return r; end $$;
create or replace function interne.verif_age(n date, t uuid) returns text language plpgsql stable security definer set search_path=public as $$ declare k text; c text; d int; begin select cat,interne.categorie(n,debut) into c,k from tournois where id=t; d:=interne.rang(c)-interne.rang(k);
  if d<0 then perform interne.refus('Trop âgé : ce joueur est '||k||', le tournoi est '||c); elsif d>1 then perform interne.refus('Trop jeune : ce joueur est '||k||', il ne peut monter que d’une catégorie'); end if; return case when d=1 then k end; end $$;
create or replace function public.inscrit_ajouter(p_equipe uuid, p_joueur uuid, p_nom text, p_gardien boolean) returns text language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_equipe); j joueurs; sc text; c text; begin
  if p_joueur is null then perform interne.inscrire(e,null,p_nom,null,'',p_gardien,null,null); return null; end if;
  select * into j from joueurs where id=p_joueur and club_id=e.club_id and statut='ok'; if j.id is null then perform interne.refus('Ce joueur n’est pas relié à votre club'); end if; sc:=interne.verif_age(j.naissance,e.tournoi_id); perform interne.inscrire(e,j.id,j.nom,null,j.licence,j.gardien,sc,null);
  select x.nom into c from inscrits i join equipes q on q.id=i.equipe_id join tournois x on x.id=q.tournoi_id, tournois t where t.id=e.tournoi_id and i.joueur_id=j.id and i.statut='inscrit' and q.id<>e.id and q.statut='acceptee' and x.annule_le is null and x.debut<=t.fin and x.fin>=t.debut limit 1; return c; end $$;
create or replace function public.renfort_ajouter(p_equipe uuid, p_nom text, p_naissance date, p_club text, p_gardien boolean, p_licence text) returns text language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_equipe); j joueurs; sc text; begin
  if p_naissance is null or p_naissance>interne.jour()-interval '3 years' then perform interne.refus('Vérifiez la date de naissance'); end if; if length(btrim(coalesce(p_club,'')))<2 then perform interne.refus('Indiquez son club'); end if;
  if exists(select 1 from clubs where id=e.club_id and lower(nom)=lower(btrim(p_club))) then perform interne.refus('Ce joueur est de votre club, choisissez-le parmi vos joueurs'); end if; sc:=interne.verif_age(p_naissance,e.tournoi_id);
  -- relié à son compte seulement si le nom, la date de naissance et le club concordent
  select x.* into j from joueurs x join clubs c on c.id=x.club_id where lower(x.nom)=lower(btrim(p_nom)) and x.naissance=p_naissance and lower(c.nom)=lower(btrim(p_club)) and x.statut='ok' limit 1;
  perform interne.inscrire(e,j.id,p_nom,null,coalesce(nullif(btrim(p_licence),''),''),p_gardien,sc,btrim(p_club)); return null; end $$;
create or replace function public.inscrits_coller(p_equipe uuid, p_liste jsonb) returns jsonb language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_equipe); x jsonb; a int:=0; m int:=0; ig text[]:='{}'; begin
  if jsonb_array_length(p_liste)>60 then perform interne.refus('60 lignes au maximum'); end if;
  for x in select * from jsonb_array_elements(p_liste) loop
    update inscrits set numero=coalesce(nullif(x->>'numero','')::int,numero),licence=coalesce(nullif(left(x->>'licence',20),''),licence) where equipe_id=e.id and statut='inscrit' and lower(nom)=lower(btrim(x->>'nom')); if found then m:=m+1; continue; end if;
    begin perform interne.inscrire(e,null,left(x->>'nom',60),nullif(x->>'numero','')::int,left(x->>'licence',20),coalesce((x->>'gardien')::boolean,false),null,null); a:=a+1; exception when others then ig:=ig||left(x->>'nom',60); end;
  end loop; return jsonb_build_object('ajoutes',a,'maj',m,'ignores',to_jsonb(ig)); end $$;
create or replace function public.effectif_reprendre(p_equipe uuid, p_source uuid) returns jsonb language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_equipe); s equipes:=interne.equipe(p_source); x inscrits; a int:=0; ig text[]:='{}'; sc text; begin if e.club_id<>s.club_id then perform interne.refus('Équipe d’un autre club'); end if;
  for x in select * from inscrits where equipe_id=s.id and statut='inscrit' order by cree_le loop begin sc:=x.surclasse; if x.joueur_id is not null then sc:=interne.verif_age((select naissance from joueurs where id=x.joueur_id),e.tournoi_id); end if; perform interne.inscrire(e,x.joueur_id,x.nom,x.numero,x.licence,x.gardien,sc,x.renfort); a:=a+1; exception when others then ig:=ig||x.nom; end; end loop; return jsonb_build_object('ajoutes',a,'maj',0,'ignores',to_jsonb(ig)); end $$;
create or replace function public.inscrit_modifier(p_id uuid, p_numero int, p_licence text) returns void language plpgsql security definer set search_path=public as $$ declare q uuid; begin select equipe_id into q from inscrits where id=p_id; perform interne.equipe(q); update inscrits set numero=p_numero,licence=btrim(coalesce(p_licence,'')) where id=p_id; end $$;
create or replace function public.inscrit_retirer(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare q uuid; e equipes; begin select equipe_id into q from inscrits where id=p_id; e:=interne.equipe(q); if interne.commence(e.tournoi_id) then perform interne.refus('Le tournoi a commencé'); end if; delete from inscrits where id=p_id; end $$;
create or replace function public.presence_decision(p_id uuid, p_ok boolean) returns void language plpgsql security definer set search_path=public as $$ declare i inscrits; e equipes; begin select * into i from inscrits where id=p_id and statut='propose'; e:=interne.equipe(i.equipe_id); if p_ok then perform interne.inscrire(e,i.joueur_id,i.nom,i.numero,i.licence,i.gardien,i.surclasse,i.renfort); else delete from inscrits where id=p_id; end if; end $$;
create or replace function public.encadrant_ajouter(p_equipe uuid, p_nom text, p_role text, p_licence text) returns void language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_equipe); begin perform 1 from equipes where id=e.id for update; if (select count(*) from encadrants where equipe_id=e.id)>=(select (regles->>'smax')::int from tournois where id=e.tournoi_id) then perform interne.refus('Le nombre maximum d’encadrants est atteint'); end if; insert into encadrants(equipe_id,nom,role,licence) values(e.id,btrim(p_nom),p_role,btrim(coalesce(p_licence,''))); end $$;
create or replace function public.encadrant_retirer(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare q uuid; begin select equipe_id into q from encadrants where id=p_id; perform interne.equipe(q); delete from encadrants where id=p_id; end $$;

-- ============ Direct ============
create or replace function public.direct_ouvrir(p_id uuid, p_fige jsonb, p_matchs jsonb) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_id); begin perform 1 from tournois where id=p_id for update; if t.annule_le is not null then perform interne.refus('Ce tournoi est annulé'); end if; if interne.commence(p_id) then perform interne.refus('Le tournoi a déjà commencé'); end if; if not interne.ouvert(p_id) then perform interne.refus('Réglez d’abord les frais Jour J'); end if;
  if length(p_fige::text)>300000 or jsonb_array_length(p_matchs)>1500 then perform interne.refus('Programme trop volumineux'); end if;
  update tournois set fige=p_fige,chrono='{}',retard=0 where id=p_id; delete from matchs where tournoi_id=p_id; insert into matchs(tournoi_id,i,etat) select p_id,(o-1)::int,m from jsonb_array_elements(p_matchs) with ordinality as x(m,o); end $$;
create or replace function public.match_enregistrer(p_tournoi uuid, p_matchs jsonb) returns void language plpgsql security definer set search_path=public as $$ begin perform interne.tournoi(p_tournoi); if not interne.ouvert(p_tournoi) then perform interne.refus('Réglez d’abord les frais Jour J'); end if;
  if exists(select 1 from jsonb_array_elements(p_matchs) x where length(x::text)>20000) then perform interne.refus('Match trop volumineux'); end if;
  update matchs m set etat=x->'etat',maj=now() from jsonb_array_elements(p_matchs) x where m.tournoi_id=p_tournoi and m.i=(x->>'i')::int; end $$;
create or replace function public.chrono_enregistrer(p_tournoi uuid, p_chrono jsonb, p_retard int) returns void language plpgsql security definer set search_path=public as $$ begin perform interne.tournoi(p_tournoi); if length(p_chrono::text)>2000 then perform interne.refus('Chrono invalide'); end if; update tournois set chrono=p_chrono,retard=greatest(-600,least(600,coalesce(p_retard,0))) where id=p_tournoi; end $$;
-- public : noms d'équipes et numéros de maillot seulement, jamais de nom de joueur
create or replace function public.direct_public(p_id uuid) returns jsonb language sql stable security definer set search_path=public as $$
  select case when t.annule_le is not null then null else interne.fiche(t)||case when t.fige is not null and interne.ouvert(t.id) then jsonb_build_object('publie',true,'fige',t.fige,'chrono',t.chrono,'retard',t.retard,'heure',now(),'logos',(select coalesce(jsonb_object_agg(e.nom,c.logo),'{}') from equipes e join clubs c on c.id=e.club_id where e.tournoi_id=t.id and e.statut='acceptee' and c.logo is not null),
   'matchs',(select coalesce(jsonb_agg(jsonb_build_object('i',i,'etat',etat) order by i),'[]') from matchs where tournoi_id=t.id)) else jsonb_build_object('publie',false) end end from tournois t where t.id=p_id $$;

-- ============ Frais Jour J (Stripe) ============
create or replace function public.frais_preparer(p_tournoi uuid) returns jsonb language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_tournoi); d int:=interne.frais_dus(p_tournoi); r uuid; begin if t.annule_le is not null then perform interne.refus('Ce tournoi est annulé'); end if; if d=0 then perform interne.refus('Rien à régler pour ce tournoi'); end if;
  d:=greatest(d,50); insert into paiements_frais(tournoi_id,centimes,joueurs,par,user_id) values(t.id,d,interne.joueurs_inscrits(t.id),interne.nom_membre(t.club_id),auth.uid()) returning id into r; return jsonb_build_object('id',r,'centimes',d,'nom',t.nom,'formule',t.formule,'places',t.places); end $$;
-- réservée au serveur (notification signée de Stripe) ; sans effet si elle arrive deux fois
create or replace function public.frais_encaisser(p_paiement uuid, p_session text, p_centimes int) returns boolean language plpgsql security definer set search_path=public as $$ declare p paiements_frais; begin select * into p from paiements_frais where id=p_paiement for update; if p.id is null or p.paye_le is not null then return false; end if; if p.centimes<>p_centimes then raise exception 'montant différent'; end if;
  update paiements_frais set paye_le=now(),session=p_session where id=p.id; update tournois set frais_payes=frais_payes+p.centimes,frais_par=case when p.par=any(frais_par) then frais_par else frais_par||p.par end where id=p.tournoi_id; return true; end $$;

-- ============ Droits d'appel ============
revoke all on schema interne from public, anon, authenticated;
revoke execute on all functions in schema interne from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.frais_encaisser(uuid,text,int) from authenticated;
grant execute on function public.frais_encaisser(uuid,text,int) to service_role;
grant execute on function public.clubs_liste(text), public.tournois_publics(), public.direct_public(uuid), public.invitation_voir(uuid), public.engagement_voir(uuid) to anon;
