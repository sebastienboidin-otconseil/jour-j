/* Logos fournis pour les clubs connus. Le logo ajouté par un club dans son espace passe toujours avant.
   Reconnaissance : la ville dans le nom (« Avignon 2 »), ou le surnom seul (« Les Castors »). Deux clubs dans un même nom : aucun logo. */
const CLUBS=[['avignon',['avignon'],['castors']],['briancon',['briancon'],['diables rouges']],['gap',['gap'],['rapaces']],['marseille',['marseille'],['spartiates']],['nice',['nice'],[]],['nimes',['nimes'],['krokos']],['toulon',['toulon','toulonnaise'],['boucaniers','hcat']],['toulouse',['toulouse','blagnac','tbhc'],['belougas']],['valence',['valence'],['lynx']],['villard',['villard'],['ours']]];
const VIDE=/^(les?|la|l|hc|hockey|club|sur|glace|equipe|u?\d{1,2}|[a-h])$/;
let IMG={};const poserLogos=o=>{IMG=o};
const logoConnu=n=>{const w=String(n??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),s=w.filter(x=>!VIDE.test(x)).join(' '),t=CLUBS.filter(([,v,m])=>v.some(x=>w.includes(x))||m.includes(s));return t.length===1?IMG[t[0][0]]??`/clubs/${t[0][0]}.webp`:null};
export{CLUBS,poserLogos,logoConnu};
