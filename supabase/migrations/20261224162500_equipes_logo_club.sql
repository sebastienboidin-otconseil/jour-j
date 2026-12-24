-- L'organisateur peut donner un logo à une équipe et la relier à un club qui a déjà son espace :
-- l'engagement apparaît alors dans l'espace de ce club et chez ses joueurs.
alter table public.equipes add column if not exists logo text check (logo is null or (logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and length(logo) < 90000));
alter table public.equipes add column if not exists par_orga boolean not null default false;
create or replace function interne.resume(e public.equipes) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('id',e.id,'nom',e.nom,'statut',e.statut,'club_id',e.club_id,'club',(select nom from clubs where id=e.club_id),'logo',coalesce((select logo from clubs where id=e.club_id),e.logo),'par_orga',e.par_orga,'acompte',e.acompte_recu,'regle',e.regle_recu,'retrait',e.retrait,
   'n',count(*) filter(where i.statut='inscrit'),'g',count(*) filter(where i.statut='inscrit' and i.gardien),'lic',count(*) filter(where i.statut='inscrit' and i.licence<>''),'sc',count(*) filter(where i.statut='inscrit' and i.surclasse is not null),
   'rf',count(*) filter(where i.statut='inscrit' and i.renfort is not null),'dispo',count(*) filter(where i.statut='propose'),'st',(select count(*) from encadrants where equipe_id=e.id)) from inscrits i where i.equipe_id=e.id $$;
-- p_equipes : [{nom, club, logo}]. Formule Direct : remplace la liste, dans l'ordre. Formule complète : ajoute les équipes (club relié = inscrit, sinon = invité).
create or replace function public.equipes_poser(p_tournoi uuid, p_equipes jsonb) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_tournoi); n text[]; d boolean; x record; begin perform 1 from tournois where id=t.id for update; d:=t.formule='direct';
  if t.annule_le is not null then perform interne.refus('Ce tournoi est annulé'); end if; if interne.commence(t.id) then perform interne.refus('Le tournoi a commencé, les équipes ne changent plus'); end if;
  if jsonb_typeof(p_equipes)<>'array' or jsonb_array_length(p_equipes)>64 then perform interne.refus('64 équipes au maximum'); end if;
  select coalesce(array_agg(btrim(v->>'nom') order by o),'{}') into n from jsonb_array_elements(p_equipes) with ordinality u(v,o);
  if exists(select 1 from unnest(n) y where y is null or length(y) not between 2 and 60) then perform interne.refus('Un nom d’équipe contient de 2 à 60 caractères'); end if;
  if (select count(distinct lower(y)) from unnest(n) y)<cardinality(n) then perform interne.refus('Deux équipes portent le même nom'); end if;
  if d then if cardinality(n)>t.places then perform interne.refus('Le tournoi compte '||t.places||' équipes. Augmentez d’abord ce nombre.'); end if; delete from equipes where tournoi_id=t.id and not lower(nom)=any(select lower(y) from unnest(n) y);
  elsif interne.places_prises(t.id)+cardinality(n)>t.places then perform interne.refus('Il ne reste pas assez de places'); end if;
  for x in select btrim(v->>'nom') nom,(select id from clubs where id=nullif(v->>'club','')::uuid) club,nullif(v->>'logo','') logo,o from jsonb_array_elements(p_equipes) with ordinality u(v,o) order by o loop
    if d then update equipes set nom=x.nom,club_id=x.club,par_orga=x.club is not null,logo=x.logo,statut='acceptee',cree_le=now()+x.o*interval '1 ms' where tournoi_id=t.id and lower(nom)=lower(x.nom); if found then continue; end if;
    elsif exists(select 1 from equipes where tournoi_id=t.id and lower(nom)=lower(x.nom) and statut<>'refusee') then perform interne.refus('Une équipe porte déjà le nom '||x.nom); end if;
    insert into equipes(tournoi_id,nom,club_id,par_orga,logo,statut,cree_le) values(t.id,x.nom,x.club,x.club is not null,x.logo,case when d or x.club is not null then 'acceptee' else 'invitee' end,now()+x.o*interval '1 ms'); end loop; end $$;
create or replace function public.equipe_logo(p_id uuid, p_logo text) returns void language plpgsql security definer set search_path=public as $$ declare e equipes; begin select * into e from equipes where id=p_id; perform interne.tournoi(e.tournoi_id); update equipes set logo=nullif(p_logo,'') where id=p_id; end $$;
-- formule Direct : le club retire de son espace une équipe qui n'est pas la sienne ; l'équipe reste dans le tournoi
create or replace function public.equipe_delier(p_id uuid) returns void language plpgsql security definer set search_path=public as $$ declare e equipes:=interne.equipe(p_id); begin
  if (select formule from tournois where id=e.tournoi_id)<>'direct' then perform interne.refus('Désistez plutôt l’équipe'); end if; update equipes set club_id=null,par_orga=false where id=p_id; end $$;
-- ancienne saisie, gardée pour les pages déjà ouvertes
create or replace function public.equipes_saisir(p_tournoi uuid, p_noms text[]) returns void language plpgsql security definer set search_path=public as $$ declare t tournois:=interne.tournoi(p_tournoi); begin
  if t.formule<>'direct' then perform interne.refus('Dans la formule complète, les clubs s’inscrivent eux-mêmes'); end if;
  perform equipes_poser(p_tournoi,(select coalesce(jsonb_agg(jsonb_build_object('nom',btrim(x),'club',e.club_id,'logo',e.logo) order by o),'[]') from unnest(p_noms) with ordinality u(x,o) left join equipes e on e.tournoi_id=p_tournoi and lower(e.nom)=lower(btrim(x)) where btrim(x)<>'')); end $$;
create or replace function public.presence_proposer(p_equipe uuid, p_joueur uuid) returns void language plpgsql security definer set search_path=public as $$ declare j joueurs; e equipes; t tournois; begin
  select * into j from joueurs where id=p_joueur and user_id=interne.moi(); select * into e from equipes where id=p_equipe; select * into t from tournois where id=e.tournoi_id;
  if j.id is null or e.id is null or t.formule='direct' or j.statut<>'ok' or j.club_id is distinct from e.club_id or e.statut<>'acceptee' or interne.rang(interne.categorie(j.naissance,t.debut))<>interne.rang(t.cat) or t.fin<interne.jour() then perform interne.refus('Cette équipe n’est pas ouverte à ce joueur'); end if;
  if exists(select 1 from inscrits where equipe_id=e.id and joueur_id=j.id) then return; end if;
  insert into inscrits(equipe_id,joueur_id,nom,licence,gardien,statut) values(e.id,j.id,j.nom,j.licence,j.gardien,'propose'); end $$;
create or replace function public.direct_public(p_id uuid) returns jsonb language sql stable security definer set search_path=public as $$
  select case when t.annule_le is not null then null else interne.fiche(t)||case when t.fige is not null and interne.ouvert(t.id) then jsonb_build_object('publie',true,'fige',t.fige,'chrono',t.chrono,'retard',t.retard,'heure',now(),'logos',(select coalesce(jsonb_object_agg(e.nom,coalesce(c.logo,e.logo)),'{}') from equipes e left join clubs c on c.id=e.club_id where e.tournoi_id=t.id and e.statut='acceptee' and coalesce(c.logo,e.logo) is not null),
   'matchs',(select coalesce(jsonb_agg(jsonb_build_object('i',i,'etat',etat) order by i),'[]') from matchs where tournoi_id=t.id)) else jsonb_build_object('publie',false) end end from tournois t where t.id=p_id $$;
revoke execute on function public.equipes_poser(uuid,jsonb), public.equipe_logo(uuid,text), public.equipe_delier(uuid) from public, anon;
grant execute on function public.equipes_poser(uuid,jsonb), public.equipe_logo(uuid,text), public.equipe_delier(uuid) to authenticated;
