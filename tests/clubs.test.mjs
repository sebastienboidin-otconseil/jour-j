import assert from'node:assert/strict';import{existsSync}from'node:fs';import{CLUBS,logoConnu}from'../src/moteur/clubs.js';
const v={'Hockey Club Avignon':'avignon','Les Castors 2':'avignon','AVIGNON U11 A':'avignon','Briançon':'briancon','Rapaces de Gap':'gap','Nîmes 1':'nimes','Ours de Villard-de-Lans':'villard','Toulouse-Blagnac':'toulouse','TBHC':'toulouse','HC Aire Toulonnaise':'toulon','Lynx':'valence','Nice Hockey Côte d’Azur':'nice','Marseille':'marseille'};
for(const[n,k]of Object.entries(v))assert.equal(logoConnu(n),`/clubs/${k}.webp`,n);
for(const n of['Entente Avignon-Nîmes','Équipe 3','Valenciennes','Venice','Ours blancs de Lyon','','Nicetown','Lynx de Lyon'])assert.equal(logoConnu(n),null,n);
for(const[k]of CLUBS)assert.ok(existsSync(new URL(`../public/clubs/${k}.webp`,import.meta.url)),k);console.log('logos des clubs : OK');
