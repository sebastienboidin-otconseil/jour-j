# Parcours complet dans un vrai navigateur : python3 tests/parcours.py [largeur]
import asyncio,sys,re,datetime
from playwright.async_api import async_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 1280;B='http://localhost:4180';AN=datetime.date.today().year+(1 if datetime.date.today().month>10 else 0)
D=(datetime.date.today()+datetime.timedelta(days=60));SA=D.year-(1 if D.month<7 else 0);err=[];PG=[]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    try:await corps(b)
    except Exception:
        for i,g in enumerate(PG):await g.screenshot(path=f'captures/echec-{i}.png')
        raise
async def corps(b):
  if 1:
    async def ctx():
        c=await b.new_context(viewport={'width':W,'height':900},locale='fr-FR',permissions=['clipboard-read','clipboard-write']);g=await c.new_page();g.set_default_timeout(8000);PG.append(g)
        g.on('pageerror',lambda e:err.append('JS '+str(e)[:200]));g.on('console',lambda m:err.append('console '+m.text[:200]) if m.type=='error' and '400' not in m.text else None);return g
    async def shot(g,n):
        await g.wait_for_timeout(250);s=await g.evaluate("()=>{const w=document.documentElement.clientWidth;return [document.documentElement.scrollWidth,w,/undefined|NaN|\\[object/.test(document.body.innerText)]}")
        if s[0]>s[1]:err.append(f'{n} déborde {s}')
        if s[2]:err.append(f'{n} texte cassé')
        await g.screenshot(path=f'captures/{n}-{W}.png',full_page=True)
    async def compte(g,url,mail,vue='Espace club'):
        await g.goto(B+url);await g.get_by_role('button',name='Créer mon compte').first.click();await g.fill('#mail',mail);await g.fill('#mdp','motdepasse8');await g.locator('form button.b').click()
    async def tst(g,t):await g.get_by_text(t).first.wait_for(timeout=6000)
    # --- organisateur
    A=await ctx();await A.goto(B);await shot(A,'01-accueil');await compte(A,'/club','ana@x.fr');L=A.get_by_label
    await L('Nom du club').fill('HC Trois Lacs');await L('Commune').fill('Annecy');await L('Votre prénom et votre nom').fill('Ana Roy');await A.get_by_role('button',name='Ouvrir l’espace').click();await tst(A,'Aucune équipe');await shot(A,'02-club')
    await A.get_by_role('link',name='Organiser un tournoi').click();await shot(A,'03-formule');suiv=A.locator('.wnav .b:not([type=button])');await suiv.click();await tst(A,'Choisissez une formule');await A.locator('.fml label').nth(1).click();await suiv.click();await A.fill('#w-nom','Coupe des Neiges');await A.fill('#w-places','4');await A.fill('#w-lieu','Patinoire des Lacs');suiv=A.locator('.wnav .b:not([type=button])')
    await shot(A,'03-creation1');await suiv.click();await suiv.click();await suiv.click();await A.fill('#w-min','2');await A.fill('#w-max','8');await A.click('#w-rfm-max');await A.fill('#w-rf','1');await shot(A,'04-creation4');await suiv.click();await tst(A,'acompte dépasse') if False else None
    await suiv.click()
    if await A.locator('.err').count():
        await A.fill('#w-min','4');await suiv.click();await suiv.click()
    await tst(A,'Vous connaissez déjà des équipes');await suiv.click()
    await tst(A,'Tout est bon');await shot(A,'05-verifier');await suiv.click();await tst(A,'Aucune équipe pour l’instant');tid=re.search('tournoi/([^?]+)',A.url)[1]
    await A.fill('#nc','Renards');await A.get_by_role('button',name='Créer l’invitation').click();await A.locator('.tm>button').first.click();lien=await A.locator('.det .link').inner_text()
    # --- club engagé par la liste publique
    C=await ctx();await C.goto(B+'/engager');await C.locator('.hi>button').first.click();await C.get_by_role('link',name='Engager mon équipe').click();await C.get_by_role('button',name='Créer mon compte').first.click();await C.fill('#mail','bob@x.fr');await C.fill('#mdp','motdepasse8');await C.locator('form button.b').click()
    await C.get_by_label('Nom du club').fill('Narvals');await C.get_by_label('Commune').fill('Brest');await C.get_by_label('Votre prénom et votre nom').fill('Bob');await C.get_by_role('button',name='Ouvrir l’espace').click();await C.wait_for_url('**/engager?t=*');await C.get_by_role('button',name='Envoyer la demande').click();await tst(C,'Demande envoyée');await shot(C,'06-demande')
    # --- club invité par lien
    I=await ctx();await I.goto(lien.replace('http://localhost:4180',B));await I.get_by_role('button',name='Créer mon compte').first.click();await I.fill('#mail','zoe@x.fr');await I.fill('#mdp','motdepasse8');await I.locator('form button.b').click();await I.get_by_role('link',name='Créer l’espace de mon club').click();await I.get_by_label('Nom du club').fill('Renards');await I.get_by_label('Commune').fill('Gap');await I.get_by_label('Votre prénom et votre nom').fill('Zoé');await I.get_by_role('button',name='Ouvrir l’espace').click();await tst(I,'Aucune équipe');await I.goto(lien);await I.get_by_role('button',name='Accepter l’invitation').click();await tst(I,'0 sur')
    # --- validation, et l'organisateur engage aussi son équipe
    await A.reload();await A.get_by_role('button',name='Accepter').click();await tst(A,'inscription acceptée');await A.goto(B+'/engager?t='+tid);await A.get_by_role('button',name='Inscrire l’équipe').click();await tst(A,'0 sur')
    # --- parent
    P=await ctx();await compte(P,'/participant','dan@x.fr');await P.fill('#j-nom','Hugo Martin');await P.fill('#j-date',f'{SA-10}-05-14');await tst(P,'U11');await P.wait_for_timeout(300);v=await P.locator('#j-club option',has_text='Narvals').get_attribute('value');await P.select_option('#j-club',v);await shot(P,'07-joueur');await P.get_by_role('button',name='Ajouter ce joueur').click();await tst(P,'Demande envoyée au club')
    await P.get_by_role('button',name='Ajouter un joueur').click();await P.fill('#j-nom','Léa Martin');await P.fill('#j-date',f'{SA-8}-02-01');await P.wait_for_timeout(300);await P.select_option('#j-club',v);await P.get_by_role('button',name='Ajouter ce joueur').click();await tst(P,'U9')
    await C.goto(B+'/club?vue=jou')
    for _ in range(2):await C.get_by_role('button',name='Accepter').first.click();await C.wait_for_timeout(500)
    await shot(C,'08-joueurs');await P.reload();await P.get_by_role('button',name='Hugo Martin').click();await P.get_by_role('button',name='Proposer sa présence').click();await tst(P,'Présence proposée')
    # --- effectif des Narvals : présence, surclassement, renfort, liste
    await C.goto(B+'/club');await C.get_by_role('link',name='Gérer l’équipe').click();await C.get_by_role('button',name='Inscrire',exact=True).click();await tst(C,'Hugo Martin est inscrit');await C.get_by_role('button',name='Choisir parmi nos joueurs').click();await C.get_by_role('button',name='Surclasser et ajouter').click();await tst(C,'surclassement, U9')
    await C.get_by_role('button',name='Renfort d’un autre club').click();f=C.locator('form.pan').last;await f.get_by_label('Prénom et nom').fill('Marius Petit');await f.get_by_label('Date de naissance').fill(f'{SA-13}-05-02');await f.get_by_label('Son club').fill('Aurochs');await C.get_by_role('button',name='Ajouter ce renfort').click();await tst(C,'Trop âgé');await f.get_by_label('Date de naissance').fill(f'{SA-10}-05-02');await C.get_by_role('button',name='Ajouter ce renfort').click();await tst(C,'renfort, Aurochs');await C.get_by_role('button',name='Renfort d’un autre club').click();await tst(C,'Maximum atteint')
    await C.get_by_role('button',name='Coller une liste').click();await C.locator('textarea').fill('1 Léo Garnier gardien 700123\n7 Emma Morel 700124');await C.get_by_role('button',name='Ajouter ces joueurs').click();await tst(C,'Léo Garnier');await C.get_by_label('Prénom et nom de l’encadrant').fill('Julie M.');await C.locator('form',has=C.get_by_label('Rôle')).get_by_role('button').click();await tst(C,'Julie M., coach');await shot(C,'09-equipe')
    for g in(A,I):
        await g.get_by_role('button',name='Coller une liste').click();await g.locator('textarea').fill('\n'.join(f'{i+1} Joueur{"ABCDE"[i]} Test{" gardien" if i==0 else ""}' for i in range(5)));await g.get_by_role('button',name='Ajouter ces joueurs').click();await tst(g,'JoueurE Test')
    await P.reload();await tst(P,'Inscrit avec Narvals');await shot(P,'10-participant')
    # --- organisation
    await A.goto(B+f'/tournoi/{tid}?vue=orga');await tst(A,'Programme provisoire');txt=await A.locator('#tl').inner_text();assert 'Narvals' not in txt,'noms visibles avant paiement'
    n0=await A.locator('.mc:not(.vide)').all_inner_texts();await A.fill('#g-dur','6');await A.locator('#g-dur').blur();await tst(A,'Enregistré');await A.locator('.mc').nth(0).click();await A.locator('.mc').nth(3).click();await A.wait_for_timeout(1500);n1=await A.locator('.mc:not(.vide)').all_inner_texts();assert n0!=n1,'le match n’a pas bougé'
    await A.locator('.mc').nth(1).drag_to(A.locator('.mc').nth(2));await A.wait_for_timeout(1500);n2=await A.locator('.mc:not(.vide)').all_inner_texts();assert n1!=n2,'glisser sans effet';h=await A.locator('.tl .hd').all_inner_texts();await A.get_by_role('button',name='Surfaçage 15 min').click();await A.wait_for_timeout(300);await A.get_by_label('Monter').last.click();await A.wait_for_timeout(1600)
    await A.reload();await A.wait_for_timeout(600);n3=await A.locator('.mc:not(.vide)').all_inner_texts();assert n3==n2,'planning perdu au rechargement'
    await shot(A,'11-organisation')
    # --- frais puis direct
    await A.goto(B+f'/tournoi/{tid}?vue=direct');await tst(A,'après le règlement');await A.goto(B+f'/tournoi/{tid}');await tst(A,'à régler pour débloquer');await A.locator('.tm>button').first.click();await shot(A,'12-inscriptions');await A.get_by_role('button',name=re.compile('Payer .* par carte')).click();await tst(A,'Frais Jour J réglés');await tst(A,'par Ana Roy, administrateur du club')
    await A.goto(B+f'/tournoi/{tid}?vue=direct');await tst(A,'Il manque 1 équipe');await A.get_by_role('button',name='Publier le programme').click();await tst(A,'Replacez d’abord');await A.goto(B+f'/tournoi/{tid}?vue=orga');await A.get_by_role('button',name='Tout recalculer').click();await tst(A,'Enregistré');await A.goto(B+f'/tournoi/{tid}?vue=direct');await A.get_by_role('button',name='Publier le programme').click();await tst(A,'Lancer le créneau')
    U=await ctx();await U.goto(B+'/direct/'+tid);await tst(U,'Mon équipe');assert await U.get_by_role('tab',name='Programme').get_attribute('aria-selected')=='true';await A.get_by_role('button',name=re.compile('Lancer le créneau')).click();await A.get_by_role('button',name='Lancer le chrono').click();await A.locator('.act .b').first.click();await A.locator('.chips button').first.click();await A.wait_for_timeout(2500);ck=await A.locator('.ck').first.inner_text();assert ck!='6:00',ck;await shot(A,'13-marque')
    await U.reload();await tst(U,'1');await U.wait_for_timeout(600);s=await U.locator('.lvc em').all_inner_texts();assert '1' in s,s;assert 'Garnier' not in await U.content(),'nom de joueur public';await shot(U,'14-direct')
    # réseau coupé : le but est gardé puis envoyé
    await A.route('**/rpc/**',lambda r:r.abort());await A.locator('.act .b').first.click();await tst(A,'Réseau absent');await A.unroute('**/rpc/**');await A.wait_for_timeout(7000);assert not await A.get_by_text('Réseau absent').count();await U.reload();await U.wait_for_timeout(800);s=await U.locator('.lvc em').all_inner_texts();assert '2' in s,s
    # jouer tout le tournoi
    for k in range(60):
        if await A.get_by_role('button',name=re.compile('^Terminer')).count():
            if not await A.locator('.scb').count():break
            for i in range(await A.locator('.scb').count()):await A.locator('.scb').nth(i).locator('.act .b').first.click()
            await A.get_by_role('button',name=re.compile('^Terminer')).click();await A.wait_for_timeout(120)
            while await A.get_by_text('Égalité : qui gagne').count():await A.locator('.scb .row .b').first.click();await A.wait_for_timeout(80)
        elif await A.get_by_role('button',name=re.compile('Lancer le créneau')).count():await A.get_by_role('button',name=re.compile('Lancer le créneau')).click();await A.wait_for_timeout(120)
        else:break
    await tst(A,'Vainqueur du tournoi');await A.wait_for_timeout(1500);await U.reload();await tst(U,'Vainqueur du tournoi')
    for t,n in(('Programme','15-programme'),('Classement','16-classement'),('Finales','17-finales')):await U.get_by_role('tab',name=t).click();await shot(U,n)
    for u,n in(('/guide','18-guide'),('/legal/mentions','19-mentions'),('/legal/cgv','20-cgv'),('/legal/confidentialite','21-conf'),('/direct','22-directs')):await U.goto(B+u);await shot(U,n)
    # formule Direct : du choix au premier match
    await A.goto(B+'/club');await A.get_by_role('link',name='Organiser un tournoi').click();await A.locator('.fml label').nth(0).click();await suiv.click();await A.fill('#w-nom','Tournoi Express');await suiv.click();await A.fill('#w-noms','Lynx\nNarvals 2\nAigles Royaux\nLoups\nBisons\nPumas\nCerfs\nOrques');await tst(A,'logos inconnus');k=A.locator('.ptc li');assert await k.nth(1).locator('select').evaluate('e=>e.selectedOptions[0].text')=='Narvals';await k.nth(2).locator('input[type=file]').set_input_files('public/icone-192.png');await k.nth(2).get_by_text('Retirer').wait_for();await shot(A,'24-direct-noms');await suiv.click();await tst(A,'jusqu’à 8 équipes');await shot(A,'25-direct-verifier');await suiv.click();await tst(A,'6 € à régler');assert await A.locator('#noms').input_value()=='Lynx\nNarvals 2\nAigles Royaux\nLoups\nBisons\nPumas\nCerfs\nOrques';await shot(A,'26-direct-equipes')
    await A.get_by_role('button',name=re.compile('Payer .* par carte')).click();await tst(A,'Frais Jour J réglés, 6 €');await A.get_by_role('tab',name='Direct').click();await A.get_by_role('button',name='Publier le programme').click();await A.get_by_role('button',name=re.compile('Lancer le créneau')).click();await A.locator('.act .b').first.click();await tst(A,'Qui a marqué');await shot(A,'27-direct-marque')
    # le club déjà inscrit et ses joueurs voient le tournoi arriver ; le logo ajouté est public
    page=C.url;await C.goto(B+'/club');x=C.locator('.tcd',has_text='Tournoi Express');await x.get_by_text('inscrite par l’organisateur').wait_for();await x.get_by_role('link',name='Programme et scores').click();await tst(C,'Tournoi Express');assert await C.locator('img.lg[src^="data:image/png"]').count()>0 or await C.get_by_role('tab',name='Programme').click() or await C.locator('img.lg[src^="data:image/png"]').count()>0;await C.goto(B+'/club');await shot(C,'28-club-relie')
    await P.goto(B+'/participant');await P.get_by_role('button',name='Hugo Martin').click();await P.locator('.tcd',has_text='Tournoi Express').get_by_role('link',name='Programme et scores').wait_for();assert not await P.locator('.tcd',has_text='Tournoi Express').get_by_role('button',name='Proposer').count()
    # inviter un club qui a déjà son espace l'inscrit directement
    await C.locator('.tcd',has_text='Tournoi Express').get_by_role('button',name='Ce n’est pas notre équipe').click();await C.wait_for_timeout(700);assert not await C.locator('.tcd',has_text='Tournoi Express').count()
    # invitation d'un responsable
    await A.goto(B+'/club');await A.get_by_role('button',name='Inviter un responsable').click();await A.get_by_label('Prénom et nom').fill('Cat');await A.get_by_label('Son e-mail').fill('cat@x.fr');await A.get_by_role('button',name='Créer le lien d’invitation').click();l2=await A.locator('.link').inner_text();R=await ctx();await R.goto(l2);await R.get_by_role('button',name='Créer mon compte').first.click();await R.fill('#mail','cat@x.fr');await R.fill('#mdp','motdepasse8');await R.locator('form button.b').click();await R.get_by_role('button',name='Accepter l’invitation').click();await tst(R,'Coupe des Neiges');await shot(R,'23-responsable')
    await P.goto(B+'/compte');await P.get_by_role('button',name='Supprimer mon compte').click();await P.get_by_role('button',name='Supprimer définitivement').click();await P.wait_for_timeout(900);await C.goto(page);await tst(C,'Joueur retiré')
    print('PARCOURS COMPLET OK',W);print('\n'.join(dict.fromkeys(err)) or 'aucune erreur');await b.close()
async def go():
    try:await main()
    except Exception as e:
        import traceback;print([l.strip() for l in traceback.format_exc().split('\n') if 'in corps' in l][-1]);print(str(e)[:500]);print(err[:6])
asyncio.run(go())
