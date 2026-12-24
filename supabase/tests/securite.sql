-- Lancement : bash supabase/tests/base.sh jourj_test && psql jourj_test -f supabase/tests/securite.sql
\set ON_ERROR_STOP 1
\set QUIET 1
create schema t; grant usage on schema t to public;
create table t.v(k text primary key, id uuid); grant all on t.v to public;
create function t.je(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub',coalesce((select id::text from t.v where k=u),''),false) $$;
create function t.id(x text) returns uuid language sql as $$ select id from t.v where k=x $$;
create function t.refuse(q text, motif text) returns void language plpgsql as $$ begin begin execute q; exception when others then if sqlerrm ilike '%'||motif||'%' then return; end if; raise exception 'motif inattendu : % (attendu %)',sqlerrm,motif; end; raise exception 'AURAIT DÛ ÊTRE REFUSÉ : %',q; end $$;
create function t.vrai(b boolean, m text) returns void language plpgsql as $$ begin if b is not true then raise exception 'ÉCHEC : %',m; end if; end $$;
create function t.note(k text, i uuid) returns void language sql as $$ insert into t.v values(k,i) on conflict(k) do update set id=excluded.id $$;
grant execute on all functions in schema t to public;
insert into auth.users(email) values('ana'),('bob'),('cat'),('dan'),('eve'); insert into t.v select email,id from auth.users;
set role authenticated;
-- clubs et responsables
select t.je('ana'); select t.note('A',club_creer('Trois Lacs','Annecy','Ana')); select t.je('bob'); select t.note('B',club_creer('Narvals','Brest','Bob'));
select t.refuse(format('select club_detail(%L)',t.id('A')),'introuvable'); select t.refuse(format('select membre_inviter(%L,null,''X'',''x@y.fr'')',t.id('A')),'administrateur'); select t.refuse(format('select club_modifier(%L,''Volé'','''',null)',t.id('A')),'administrateur');
select t.je('ana'); select t.note('inv',membre_inviter(t.id('A'),'U13','Cat','cat@x.fr')); select t.je('cat'); select invitation_accepter(t.id('inv'),'Cat'); select t.refuse(format('select invitation_accepter(%L,''Dan'')',t.id('inv')),'plus valable');
select t.refuse(format('select club_modifier(%L,''Non'','''',null)',t.id('A')),'administrateur');
-- tournoi U11 créé par l'admin ; la responsable U13 n'y touche pas
select t.je('ana');
select t.note('T',tournoi_enregistrer(null,t.id('A'),jsonb_build_object('nom','Coupe U11','cat','U11','debut',current_date+30,'fin',current_date+31,'places',3,'validation',true,'date_limite',current_date+20,'date_desistement',current_date+20,'regles','{"price":25,"min":2,"max":8,"gmin":0,"gmax":2,"smin":0,"smax":1,"rf":1,"ac":50}'::jsonb)));
select t.refuse(format('select tournoi_enregistrer(null,%L,%L)',t.id('A'),jsonb_build_object('nom','X','cat','U11','debut',current_date+3,'places',3,'date_limite',current_date+9,'date_desistement',current_date,'regles','{"min":1,"max":2}'::jsonb)),'précéder');
select t.je('cat'); select t.refuse(format('select tournoi_gestion(%L)',t.id('T')),'introuvable'); select t.refuse(format('select tournoi_enregistrer(null,%L,%L)',t.id('A'),jsonb_build_object('nom','X','cat','U9','debut',current_date+3,'places',3,'date_limite',current_date,'date_desistement',current_date,'regles','{"min":1,"max":2}'::jsonb)),'gérez pas');
select t.vrai(jsonb_array_length(club_detail(t.id('A'))->'organises')=0,'la responsable U13 ne voit pas le tournoi U11');
-- engagement
select t.je('bob'); select t.note('E',equipe_engager(t.id('T'),t.id('B'),'Narvals 1')); select t.refuse(format('select inscrit_ajouter(%L,null,''Léo Garnier'',false)',t.id('E')),'pas encore sa place'); select t.refuse(format('select equipe_decision(%L,true)',t.id('E')),'introuvable'); select t.refuse(format('select equipe_pointer(%L,''regle'',true)',t.id('E')),'introuvable'); select t.refuse(format('select equipe_engager(%L,%L,''Faux'')',t.id('T'),t.id('A')),'gérez pas');
select t.je('ana'); select equipe_decision(t.id('E'),true); select t.refuse(format('select equipe_detail(%L)',t.id('E')),'introuvable'); select t.note('E2',equipe_engager(t.id('T'),t.id('A'),'Trois Lacs')); select t.note('J3',equipe_inviter(t.id('T'),'Renards','')); select t.refuse(format('select equipe_inviter(%L,''Quatre'','''')',t.id('T')),'places sont prises');
-- participant : catégorie, rattachement, présence
select t.vrai(interne_ok is null,'') from (select null::text interne_ok) x where false;
select t.je('dan'); select t.note('H',joueur_enregistrer(null,'Hugo Martin',make_date(extract(year from current_date+30)::int-case when extract(month from current_date+30)<7 then 11 else 10 end,5,14),'','f',t.id('B')));
select t.refuse(format('select presence_proposer(%L,%L)',t.id('E'),t.id('H')),'pas ouverte'); select t.refuse(format('select joueur_decision(%L,true)',t.id('H')),'introuvable'); select t.refuse($q$select joueur_enregistrer(null,'Petit',current_date-3000,'',false,null,true)$q$,'15 ans');
select t.je('ana'); select t.refuse(format('select joueur_decision(%L,true)',t.id('H')),'introuvable'); select t.je('bob'); select joueur_decision(t.id('H'),true);
select t.je('dan'); select t.vrai(espace_participant()->0->>'cat'='U11','catégorie U11'); select t.vrai(jsonb_array_length(espace_participant()->0->'tournois')=1,'voit le tournoi de son club'); select presence_proposer(t.id('E'),t.id('H'));
select t.je('eve'); select t.vrai(espace_participant()='[]','un autre compte ne voit rien'); select t.refuse(format('select joueur_supprimer(%L)',t.id('H')),'introuvable'); select t.refuse(format('select presence_proposer(%L,%L)',t.id('E'),t.id('H')),'pas ouverte');
select t.je('bob'); select presence_decision((equipe_detail(t.id('E'))->'inscrits'->0->>'id')::uuid,true); select t.vrai(tournoi_ok='inscrit','inscrit par le club') from (select equipe_detail(t.id('E'))->'inscrits'->0->>'statut' tournoi_ok) x;
-- renforts : maximum 1, âge contrôlé
select renfort_ajouter(t.id('E'),'Ana Roy',make_date(extract(year from current_date+30)::int-case when extract(month from current_date+30)<7 then 9 else 8 end,1,1),'Aurochs',false,''); select t.vrai(equipe_detail(t.id('E'))->'inscrits'->1->>'surclasse'='U9','renfort surclassé');
select t.refuse(format('select renfort_ajouter(%L,''Max Roy'',''%s'',''Aurochs'',false,'''')',t.id('E'),make_date(extract(year from current_date+30)::int-10,12,1)),'renfort(s) au maximum'); select t.refuse(format('select renfort_ajouter(%L,''Vieux Roy'',''2009-01-01'',''Aurochs'',false,'''')',t.id('E')),'Trop âgé');
select t.vrai((inscrits_coller(t.id('E'),'[{"nom":"Léo Garnier","numero":"1","gardien":true},{"nom":"Emma Morel","numero":"7"},{"nom":"Noah P"},{"nom":"Lina D"},{"nom":"Tom V"},{"nom":"Zoé L"},{"nom":"En Trop"}]')->>'ajoutes')::int=6,'liste collée'); select t.vrai((equipe_detail(t.id('E'))->'equipe'->>'n')::int=8,'8 joueurs, maximum respecté');
select t.refuse(format('select inscrit_ajouter(%L,null,''Encore Un'',false)',t.id('E')),'complète');
-- frais, blocage et direct
select t.je('ana'); select t.vrai((tournoi_gestion(t.id('T'))->>'dus')::int=160,'8 × 0,20 €'); select t.refuse(format('select direct_ouvrir(%L,''{}'',''[]'')',t.id('T')),'frais'); select t.vrai((direct_public(t.id('T'))->>'publie')='false','rien de public avant règlement'); select t.vrai(not direct_public(t.id('T'))::text ilike '%garnier%','aucun nom de joueur');
select t.note('P',(frais_preparer(t.id('T'))->>'id')::uuid); select t.refuse(format('select frais_encaisser(%L,''s'',160)',t.id('P')),'permission'); select t.refuse('select * from joueurs','permission'); select t.refuse('update tournois set frais_payes=9999','permission'); select t.refuse(format('select interne.frais_dus(%L)',t.id('T')),'permission');
reset role; set role service_role; select t.refuse(format('select frais_encaisser(%L,''s1'',20)',t.id('P')),'montant'); select t.vrai(frais_encaisser(t.id('P'),'s1',160),'encaissé'); select t.vrai(not frais_encaisser(t.id('P'),'s1',160),'une notification reçue deux fois ne compte qu’une fois'); reset role; set role authenticated;
select t.je('ana'); select t.vrai((tournoi_gestion(t.id('T'))->>'ouvert')='true','ouvert'); select direct_ouvrir(t.id('T'),'{"teams":["Narvals 1","Trois Lacs"]}','[{"st":"next"},{"st":"next"}]');
select t.je('bob'); select t.refuse(format('select match_enregistrer(%L,''[]'')',t.id('T')),'introuvable'); select t.refuse(format('select chrono_enregistrer(%L,''{}'',0)',t.id('T')),'introuvable');
-- 5 ajouts offerts, le 6e rend tout dû
select t.je('ana'); select inscrit_ajouter(t.id('E2'),null,'Joueur '||g,false) from generate_series(1,5) g; select t.vrai((tournoi_gestion(t.id('T'))->>'dus')::int=0,'5 ajouts offerts'); select inscrit_ajouter(t.id('E2'),null,'Joueur 6',false); select t.vrai((tournoi_gestion(t.id('T'))->>'dus')::int=120,'6 ajouts dus');
reset role; update tournois set debut=current_date,fin=current_date+1,date_limite=current_date,date_desistement=current_date; set role authenticated; select t.je('ana');
select t.vrai(tournoi_gestion(t.id('T'))->>'bloque'='true' and tournoi_gestion(t.id('T'))->>'orga' is null and not tournoi_gestion(t.id('T'))::text ilike '%garnier%','jour J bloqué : ni programme ni listes'); select t.refuse(format('select match_enregistrer(%L,''[]'')',t.id('T')),'frais');
reset role; update matchs set etat='{"st":"live"}' where i=0; set role authenticated; select t.je('ana'); select t.vrai(tournoi_gestion(t.id('T'))->>'bloque'='false','un tournoi commencé n’est jamais coupé'); select match_enregistrer(t.id('T'),'[{"i":0,"etat":{"st":"done"}}]'); select t.refuse(format('select orga_enregistrer(%L,''{}'')',t.id('T')),'commencé');
-- formule « direct » : 6 € jusqu'à 8 équipes, puis 2 € par équipe supplémentaire, 30 € au plus, sans joueur
select t.note('S',tournoi_enregistrer(null,t.id('A'),jsonb_build_object('formule','direct','nom','Express','cat','U11','debut',current_date+30,'places',8,'date_limite',current_date+30,'date_desistement',current_date+30,'regles','{"min":1,"max":30,"gmax":4,"smax":10}'::jsonb)));
select t.vrai((tournoi_gestion(t.id('S'))->>'dus')::int=600,'8 équipes, 6 €'); select t.vrai(tournoi_gestion(t.id('S'))->>'ouvert'='false','fermé avant règlement'); select equipes_saisir(t.id('S'),array['Lynx',' Ours ','','Aigles']); select t.vrai(tournoi_gestion(t.id('S'))->'equipes'->1->>'nom'='Ours','équipes dans l’ordre');
select t.refuse(format('select equipes_saisir(%L,array[''Lynx'',''lynx''])',t.id('S')),'même nom'); select t.refuse(format('select equipes_saisir(%L,array[''A1'',''A2'',''A3'',''A4'',''A5'',''A6'',''A7'',''A8'',''A9''])',t.id('S')),'compte 8'); select t.refuse(format('select equipe_inviter(%L,''Loups'','''')',t.id('S')),'saisissez'); select t.refuse(format('select equipes_saisir(%L,array[''Lynx''])',t.id('T')),'formule complète');
select t.je('bob'); select t.refuse(format('select equipe_engager(%L,%L,''Narvals'')',t.id('S'),t.id('B')),'plus d’équipes'); select t.refuse(format('select equipes_saisir(%L,array[''Pirates''])',t.id('S')),'introuvable'); select t.je('ana');
select t.note('PS',(frais_preparer(t.id('S'))->>'id')::uuid); reset role; set role service_role; select frais_encaisser(t.id('PS'),'s9',600); reset role; set role authenticated; select t.vrai(tournoi_gestion(t.id('S'))->>'ouvert'='true','ouvert après 6 €');
reset role; update tournois set places=12 where id=t.id('S'); set role authenticated; select t.vrai((tournoi_gestion(t.id('S'))->>'dus')::int=800,'12 équipes : 14 € moins 6 € déjà réglés'); reset role; select t.vrai(interne.prix_direct(2)=600 and interne.prix_direct(9)=800 and interne.prix_direct(19)=2800 and interne.prix_direct(20)=3000 and interne.prix_direct(64)=3000,'plafond de 30 €'); delete from paiements_frais where tournoi_id=t.id('S'); delete from tournois where id=t.id('S');
-- visiteur sans compte
reset role; set role anon; select t.je(''); select t.vrai(jsonb_array_length(tournois_publics())=1,'liste publique'); select t.vrai(direct_public(t.id('T'))->>'publie'='true','direct public'); select t.refuse('select mon_compte()','permission'); select t.refuse(format('select tournoi_gestion(%L)',t.id('T')),'permission'); select t.refuse('select * from clubs','permission');
-- suppression de compte
reset role; set role authenticated; select t.je('ana'); select t.refuse('select compte_supprimer()','seul administrateur'); select t.je('dan'); select compte_supprimer(); reset role; select t.vrai(not exists(select 1 from joueurs) and not exists(select 1 from inscrits where nom='Hugo Martin'),'données du joueur effacées');
\echo 'SÉCURITÉ : tous les contrôles passent'
