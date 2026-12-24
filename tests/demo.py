# Parcourt la démonstration : python3 tests/demo.py page.html [largeur]
import asyncio,sys,os
from playwright.async_api import async_playwright
W=int(sys.argv[2]) if len(sys.argv)>2 else 1280;err=[]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();c=await b.new_context(viewport={'width':W,'height':900},locale='fr-FR');g=await c.new_page();g.set_default_timeout(6000)
    g.on('pageerror',lambda e:err.append('JS '+str(e)[:200]));g.on('console',lambda m:err.append('console '+m.text[:200]) if m.type=='error' else None)
    async def shot(n):
        await g.wait_for_timeout(350);s=await g.evaluate("()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth,/undefined|NaN|\\[object/.test(document.body.innerText),!!document.querySelector('.err')]")
        if s[0]>s[1] or s[2] or s[3]:err.append(f'{n} {s}')
        await g.screenshot(path=f'captures/demo-{n}-{W}.png',full_page=True)
    async def role(n):await g.locator('.dmr button',has_text=n).click()
    k=lambda r,n:g.get_by_role(r,name=n).first.click()
    async def t(x):await g.get_by_text(x).first.wait_for()
    async def tour(nom):await role('Club');await k('tab','Organiser');await g.locator('.tcd',has_text=nom).get_by_role('link',name='Ouvrir le tournoi').click()
    await g.goto('file://'+os.path.abspath(sys.argv[1]));await t('Prochains tournois');await shot('01-accueil')
    await role('Club');await t('Nos équipes engagées');await shot('02-club');await k('tab','Joueurs');await k('button','Accepter');await shot('03-joueurs')
    await tour('Tournoi U11 des Castors');await shot('04-u11');await k('tab','Organisation');await shot('05-orga');await g.get_by_role('tab',name='Direct',exact=True).click();await g.locator('.act button.b').first.click();await k('button','Sans numéro');await shot('06-table')
    await k('button','Terminer');await shot('07-suite')
    await tour('Trophée du Pont');await k('button','Accepter');await shot('08-u13');await k('button','Payer');await t('Frais Jour J réglés');await shot('09-paye')
    await tour('Plateau des Petits Castors');await shot('10-direct');await k('button','Payer');await t('Frais Jour J réglés')
    await role('Club');await g.locator('.tcd',has_text='Trophée des Ours').get_by_role('link').click();await t('Trophée des Ours');await shot('11-equipe')
    await role('Club');await k('link','Organiser un tournoi');await g.locator('.fml label').first.click();s=g.locator('.wnav .b:not([type=button])');await s.click();await g.fill('#w-nom','Essai');await s.click();await g.fill('#w-noms','Avignon\nLes Krokos\nMarseille 2\nEssai\nAngers');await t('2 logos inconnus');await shot('12-creation');await s.click();await t('Tout est bon');await s.click();await t('Tournoi créé');await shot('13-cree')
    await role('Parent');await t('Léo Martin');await shot('14-parent')
    await role('Appli');await t('En ce moment');await shot('30-appli');await g.locator('.apd button').nth(1).click();await g.locator('.apx li').first.wait_for();await shot('34-samedi');await g.locator('.apd button').nth(2).click();await t('Vainqueur demi 1');await shot('35-dimanche');await k('link','Tout le programme');await t('Mon équipe');await shot('36-programme');await g.locator('.apn a',has_text='Matchs').click();await t('Suivre en direct');await g.locator('.apn a',has_text='Scanner').click();await shot('31-scanner');await k('button','Simuler un scan');await t('Mon équipe');await shot('32-suivi');await g.locator('.apn a',has_text='Mon espace').click();await t('Léo Martin');await shot('33-espace')
    await role('Public');await shot('15-public');await k('link','Suivre en direct')
    for x,o in(('16','Maintenant'),('17','Programme'),('18','Classement'),('19','Finales')):await g.locator('.tabs button,[role=tablist] button,[role=tab]',has_text=o).first.click();await shot(x+'-'+o.replace(' ','').lower())
    await k('link','Espace participant');await k('link','Espace club');await shot('20-connexion')
    await k('button','Recommencer');await t('Prochains tournois');await b.close()
try:asyncio.run(main())
finally:print(W,'erreurs :',err)
