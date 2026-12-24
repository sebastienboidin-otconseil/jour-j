-- Données de démonstration dans la vraie base. Toutes les lignes ont un identifiant « de300000-… ».
--   select interne.demo_charger();   (re)crée les tournois fictifs autour de la date du jour ; garde les clubs, leurs responsables et les autres données
--   select interne.demo_effacer();   retire tout ce qui est fictif, clubs compris. À faire avant l'ouverture au public.
create or replace function interne.did(k text) returns uuid language sql immutable set search_path='' as $f$ select ('de300000-0000-4000-8000-'||substr(md5(k),1,12))::uuid $f$;
create or replace function interne.dnom(i int) returns text language sql immutable set search_path='' as $f$
  select (string_to_array('Tom,Hugo,Noah,Lina,Adam,Jules,Maël,Emma,Nolan,Sacha,Axel,Eliott,Chloé,Robin,Théo,Inès,Malo,Timéo,Louis,Gabin,Lucie,Ethan,Naël,Rayan,Alix,Oscar,Martin,Paul,Simon,Enzo',','))[1+(i*7)%30]||' '||
  (string_to_array('Garnier,Faure,Blanc,Morel,Fabre,Roche,Vidal,Colin,Meyer,Perrin,Lopez,Rey,Masson,Brun,Leroy,Aubert,Giraud,Renaud,Carpentier,Dupuis,Marchand,Picard,Barbier,Moulin,Caron,Guérin,Boyer,Royer,Gauthier,Arnaud,Olivier',','))[1+(i*11+i/30)%31] $f$;
create or replace function interne.dsam(j int) returns date language sql stable set search_path='' as $f$ select interne.jour()+j+(6-extract(isodow from interne.jour()+j)::int+7)%7 $f$;

create or replace function interne.demo_charger() returns text language plpgsql set search_path=public as $f$
declare u uuid:=interne.did('compte'); j date:=interne.jour(); an int:=extract(year from j)::int-(case when extract(month from j)<7 then 1 else 0 end); x record; r jsonb; q int; no int[]:='{1,4,8,9,12,14,15,18,20,21,24,26,27,30}'; e uuid; t uuid; s int; ph int; ev jsonb; ps jsonb; b int; st text; d date;
begin
  if not exists(select 1 from auth.users where id=u) then raise exception 'compte de démonstration absent'; end if;
  delete from tournois where id::text like 'de300000-%' and not exists(select 1 from paiements_frais p where p.tournoi_id=tournois.id);
  delete from joueurs where user_id=u and id::text like 'de300000-%';
  insert into clubs(id,nom,commune) select interne.did(k),n,c from (values('avi','Castors d’Avignon','Avignon'),('nim','Krokos de Nîmes','Nîmes'),('mar','Spartiates de Marseille','Marseille'),('tln','Boucaniers de Toulon','Toulon'),('nic','Aigles de Nice','Nice'),('gap','Rapaces de Gap','Gap'),('bri','Diables Rouges de Briançon','Briançon'),('val','Lynx de Valence','Valence'),('tls','Bélougas de Toulouse-Blagnac','Toulouse'),('vil','Ours de Villard-de-Lans','Villard-de-Lans')) v(k,n,c) on conflict do nothing;
  insert into membres(id,club_id,user_id,categorie,nom) values(interne.did('m1'),interne.did('avi'),u,null,'Camille Roux'),(interne.did('m2'),interne.did('avi'),u,'U9','Marc Vidal'),(interne.did('m3'),interne.did('avi'),u,'U13','Sonia Perrin') on conflict do nothing;
  insert into invitations(id,club_id,categorie,nom,email) values(interne.did('i0'),interne.did('avi'),null,'Sébastien Boidin','a-remplir@exemple.fr'),(interne.did('i1'),interne.did('avi'),'U15','Karim Benali','karim@exemple.fr') on conflict do nothing;
  -- joueurs du club d'Avignon
  insert into joueurs(id,user_id,nom,naissance,licence,gardien,club_id,statut,cree_le) select interne.did('j'||k||i),u,interne.dnom(o+i),make_date(an-a-(i%2),1+i%9,10+i%9),(410000+(o+i)*37)::text,i<g,interne.did('avi'),'ok',now()+i*interval '1 ms' from (values('U11',9,12,0,2),('U13',11,13,20,2),('U9',7,5,40,1)) v(k,a,n,o,g), generate_series(0,n-1) i on conflict(id) do nothing;
  insert into joueurs(id,user_id,nom,naissance,licence,club_id,statut) values(interne.did('leo'),u,'Léo Martin',make_date(an-10,4,13),'410037',interne.did('avi'),'ok'),(interne.did('zoe'),u,'Zoé Martin',make_date(an-7,5,14),'410074',interne.did('avi'),'ok'),(interne.did('a1'),u,interne.dnom(60),make_date(an-9,6,15),'',interne.did('avi'),'attente'),(interne.did('a2'),u,interne.dnom(61),make_date(an-7,7,16),'',interne.did('avi'),'attente') on conflict(id) do nothing;
  -- tournois : clé, club, nom, catégorie, date, durée, places, formule
  for x in select * from (values
    ('live','avi','Tournoi U11 des Castors','U11',j,0,8,'complet','avi,nim,mar,tln,nic,gap,bri,val'),('pont','avi','Trophée du Pont','U13',interne.dsam(38),1,8,'complet','avi,nim,gap,mar,tln?,vil?,val!'),
    ('petits','avi','Plateau des Petits Castors','U9',interne.dsam(24),0,6,'direct','avi,nim,val,mar,tln,nic'),('ours','vil','Trophée des Ours','U11',interne.dsam(17),0,8,'complet','avi,gap,bri,val,tls'),
    ('rap','gap','Challenge des Rapaces','U18',interne.dsam(31),0,6,'complet','gap,bri,nic,vil,mar,tls'),('bel','tls','Challenge du Béluga','U15',interne.dsam(52),0,10,'complet','tls,mar,nim'),('spa','mar','Coupe des Spartiates','U11',interne.dsam(66),0,12,'complet','mar,nic,tln,nim,gap,val'),
    ('aig','nic','Tournoi des Aigles','U13',interne.dsam(80),0,8,'complet','nic,mar,tln'),('bou','tln','Coupe des Boucaniers','U9',interne.dsam(45),0,8,'complet','tln,nic,mar,nim'),('lyn','val','Nuit du Lynx','Loisir',interne.dsam(59),0,6,'complet','val,gap,vil'),
    ('kro','nim','Tournoi des Krokos','U13',interne.dsam(10),0,6,'complet','nim,val,tls,mar,vil,tln'),('dia','bri','Coupe des Diables Rouges','U11',interne.dsam(-26),0,6,'complet','bri,avi,gap,nic,mar,vil')) v(k,c,n,cat,deb,dur,pl,f,eq)
  loop t:=interne.did('t'||x.k); if exists(select 1 from tournois where id=t) then continue; end if;
    r:=case when x.f='direct' then '{"min":1,"max":30,"gmax":4,"smax":10}' else '{"price":25,"min":10,"max":16,"gmin":1,"gmax":2,"smin":1,"smax":3,"ac":100,"rf":3}' end::jsonb; d:=case when x.deb>j then greatest(x.deb-14,j) else x.deb-14 end;
    insert into tournois(id,formule,club_id,nom,cat,debut,fin,lieu,places,date_limite,date_desistement,regles) values(t,x.f,interne.did(x.c),x.n,x.cat,x.deb,x.deb+x.dur,'Patinoire de '||(select commune from clubs where id=interne.did(x.c)),x.pl,d,d,interne.lire_regles(r));
    update tournois set lieu=replace(lieu,'de Avignon','d’Avignon') where id=t;
    insert into equipes(id,tournoi_id,club_id,nom,statut,acompte_recu,regle_recu,email,cree_le) select interne.did('e'||x.k||left(k,3)),t,case when x.f<>'direct' and k not like '%!' then c.id end,c.commune,case right(k,1) when '?' then 'demande' when '!' then 'invitee' else 'acceptee' end,length(k)=3,length(k)=3 and not(x.k='pont' and k in('nim','mar')) and not(x.k='ours' and k='avi'),case when k like '%!' then 'hockey@exemple.fr' else '' end,now()+o*interval '1 ms' from unnest(string_to_array(x.eq,',')) with ordinality z(k,o) join clubs c on c.id=interne.did(left(k,3));
  end loop;
  -- effectifs
  for x in select t0,k,n,s0 from (select 'live' t0,k,12 n,70+12*o s0 from unnest(string_to_array('nim,mar,tln,nic,gap,bri,val',',')) with ordinality z(k,o) union all select 'dia',k,11,170+11*o from unnest(string_to_array('bri,gap,nic,mar,vil',',')) with ordinality z(k,o) union all values('pont','nim',12,240),('pont','gap',14,255),('pont','mar',7,272)) v(t0,k,n,s0)
  loop e:=interne.did('e'||x.t0||x.k); insert into inscrits(equipe_id,nom,numero,licence,gardien,cree_le) select e,interne.dnom(x.s0::int+i),no[i+1],(410000+(x.s0::int+i)*37)::text,i=0,now()+i*interval '1 ms' from generate_series(0,x.n-1) i where exists(select 1 from equipes where id=e) and not exists(select 1 from inscrits where equipe_id=e); insert into encadrants(equipe_id,nom,role) select e,interne.dnom(x.s0::int+15),'Coach' where exists(select 1 from equipes where id=e) and not exists(select 1 from encadrants where equipe_id=e); end loop;
  for x in select * from (values('live','U11',12),('dia','U11',10),('pont','U13',13),('ours','U11',8)) v(t0,c,n) loop e:=interne.did('e'||x.t0||'avi'); if exists(select 1 from inscrits where equipe_id=e) or not exists(select 1 from equipes where id=e) then continue; end if;
    insert into inscrits(equipe_id,joueur_id,nom,numero,licence,gardien,cree_le) select e,p.id,p.nom,no[i+1],p.licence,p.gardien,now()+i*interval '1 ms' from generate_series(0,x.n-1) i join joueurs p on p.id=interne.did('j'||x.c||i); insert into encadrants(equipe_id,nom,role) values(e,'Camille Roux','Coach'); end loop;
  insert into inscrits(equipe_id,joueur_id,nom,licence,statut) select interne.did('eoursavi'),id,nom,licence,'propose' from joueurs where id=interne.did('jU119') and not exists(select 1 from inscrits where equipe_id=interne.did('eoursavi') and joueur_id=interne.did('jU119'));
  -- scores : un tournoi en cours aujourd'hui, un tournoi terminé
  for x in select * from (values('live',18,8,12,5),('dia',11,4,6,99)) v(k,n,pairs,poules,encours) loop t:=interne.did('t'||x.k); if exists(select 1 from matchs where tournoi_id=t) then continue; end if;
    update tournois set orga='{"ice":"tiers"}',fige=jsonb_build_object('c','{"ice":"tiers"}'::jsonb,'equipes',(select jsonb_agg(nom order by cree_le) from equipes where tournoi_id=t),'nums',(select jsonb_agg((select jsonb_agg(numero order by cree_le) from inscrits where equipe_id=q0.id) order by cree_le) from equipes q0 where tournoi_id=t)),chrono=case when x.k='live' then '{"per":2,"s":400,"run":false,"depuis":0}' else '{}' end::jsonb,frais_payes=interne.joueurs_inscrits(t)*20,frais_par='{"Camille Roux, administrateur du club"}' where id=t;
    for i in 0..x.n-1 loop s:=case when i<2*x.pairs then i/2 else x.pairs+(i-2*x.pairs) end; st:=case when s<x.encours then 'done' when s=x.encours then 'live' else 'next' end; ps:='[[0,0],[0,0]]'; ev:='[]';
      if st<>'next' then for p in 0..(case when st='live' then 0 else 1 end) loop for k in 0..1 loop q:=get_byte(decode(md5(x.k||i||p||k),'hex'),0); b:=(array[0,1,1,2,3,1,2,0])[1+q%8]; ps:=jsonb_set(ps,array[p::text,k::text],to_jsonb(b));
        for g in 1..b loop ph:=get_byte(decode(md5(x.k||i||p||k||g),'hex'),1); ev:=ev||jsonb_build_object('t','but','s',k,'no',no[2+ph%10],'min',p*8+1+(ph/10)%7,'p',p,'q',1); end loop; end loop; end loop; end if;
      select coalesce(jsonb_agg(v order by (v->>'min')::int),'[]') into ev from jsonb_array_elements(ev) v;
      insert into matchs(tournoi_id,i,etat) values(t,i,jsonb_build_object('st',st,'so',case when st='done' and i>=x.poules and (ps#>>'{0,0}')::int+(ps#>>'{1,0}')::int=(ps#>>'{0,1}')::int+(ps#>>'{1,1}')::int then 'h' end,'tie',false,'ps',ps,'ev',ev)); end loop; end loop;
  return (select count(*) from tournois where id::text like 'de300000-%')||' tournois, '||(select count(*) from equipes where id::text like 'de300000-%')||' équipes';
end $f$;

create or replace function interne.demo_effacer() returns void language plpgsql set search_path=public as $f$ begin
  delete from paiements_frais where tournoi_id::text like 'de300000-%'; delete from tournois where id::text like 'de300000-%'; delete from joueurs where id::text like 'de300000-%';
  delete from clubs c where id::text like 'de300000-%' and not exists(select 1 from tournois t where t.club_id=c.id); delete from membres where user_id=interne.did('compte'); delete from invitations where id::text like 'de300000-%'; delete from auth.users where id=interne.did('compte'); end $f$;
revoke execute on all functions in schema interne from public, anon, authenticated;

-- Deux programmes publiés d'avance (week-end prochain sur deux jours, puis plus tard), pour voir les matchs à venir dans l'appli.
--   select interne.demo();   recharge tout, programmes à venir compris
create or replace function interne.demo_publier() returns void language plpgsql set search_path=public as $f$ declare x record; t uuid; begin
  for x in select * from (values('kro',interne.dsam(1),1,'nim,avi,val,tls,mar,tln',11),('rap',interne.dsam(31),0,'gap,avi,bri,nic,vil,mar',11)) v(k,d,dur,eq,n) loop t:=interne.did('t'||x.k); if not exists(select 1 from tournois where id=t) or interne.commence(t) then continue; end if;
    update equipes e set nom=c.commune,club_id=null,cree_le=now()+o*interval '1 ms' from (select row_number() over(order by cree_le) o,id from equipes where tournoi_id=t) r join unnest(string_to_array(x.eq,',')) with ordinality z(k,o2) on o2=r.o join clubs c on c.id=interne.did(z.k) where e.id=r.id;
    update tournois set formule='direct',debut=x.d,fin=x.d+x.dur,date_limite=least(date_limite,interne.jour(),x.d),date_desistement=least(date_desistement,interne.jour(),x.d),regles=interne.lire_regles('{"min":1,"max":30,"gmax":4,"smax":10}'),orga='{"ice":"pleine"}',chrono='{}',frais_payes=600,frais_par='{"Club organisateur"}',
      fige=jsonb_build_object('c','{"ice":"pleine"}'::jsonb,'equipes',(select jsonb_agg(nom order by cree_le) from equipes where tournoi_id=t),'nums','[]'::jsonb) where id=t;
    insert into matchs(tournoi_id,i,etat) select t,i,'{"st":"next","so":null,"tie":false,"ps":[[0,0],[0,0]],"ev":[]}' from generate_series(0,x.n-1) i on conflict do nothing; end loop; end $f$;
create or replace function interne.demo() returns text language plpgsql set search_path=public as $f$ declare r text; begin r:=interne.demo_charger(); perform interne.demo_publier(); return r; end $f$;
revoke execute on all functions in schema interne from public, anon, authenticated;
