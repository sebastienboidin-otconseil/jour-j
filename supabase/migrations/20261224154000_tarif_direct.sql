-- Formule Direct : 6 € jusqu'à 8 équipes, puis 2 € par équipe supplémentaire, 30 € au maximum par événement.
create or replace function interne.prix_direct(n int) returns int language sql immutable as $$ select least(600+greatest(n-8,0)*200,3000) $$;
