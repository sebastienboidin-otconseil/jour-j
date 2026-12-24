-- Formule Direct : 5 € jusqu'à 8 équipes, puis 2 € par équipe, 30 € au maximum par événement.
create or replace function interne.prix_direct(n int) returns int language sql immutable as $$ select case when n<=8 then 500 else least(n*200,3000) end $$;
