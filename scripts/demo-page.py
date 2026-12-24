"""Assemble dist/demo en une seule page HTML autonome : python3 scripts/demo-page.py sortie.html"""
import base64,glob,sys
j=open(glob.glob('dist/demo/assets/*.js')[0]).read().replace('</script','<\\/script').replace('/palet.webp','data:image/webp;base64,'+base64.b64encode(open('public/palet.webp','rb').read()).decode())
c=open(glob.glob('dist/demo/assets/*.css')[0]).read()
open(sys.argv[1],'w').write('<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jour J, démonstration</title>\n<meta name="claude:search" content="Démonstration cliquable de Jour J, un service de gestion de tournois de hockey sur glace. On y change de point de vue (club, parent, public) pour voir les inscriptions, le planning de la glace, la table de marque et les scores en direct. Joueurs, tournois et scores inventés.">\n<style>'+c+'</style></head><body><div id="root"></div><script type="module">'+j+'</script></body></html>')
