# Filme un vrai QR code avec une fausse caméra : python3 tests/scanner.py (l'appli tourne sur le port 4180)
import asyncio,subprocess,sys
from playwright.async_api import async_playwright
ID='0b8f6a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b'
async def essai(url,attendu):
    subprocess.run(['node','-e',"const q=require('qrcode-generator')(0,'M');q.addData(process.argv[1]);q.make();const n=q.getModuleCount(),z=8,o=(640-n*z)>>1,o2=(480-n*z)>>1,b=Buffer.alloc(640*480,235);for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))for(let y=0;y<z;y++)for(let x=0;x<z;x++)b[(o2+r*z+y)*640+o+c*z+x]=16;const f=Buffer.concat([Buffer.from('FRAME\\n'),b,Buffer.alloc(640*480/2,128)]);require('fs').writeFileSync('/tmp/qr.y4m',Buffer.concat([Buffer.from('YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\\n'),...Array(10).fill(f)]))",url],check=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/qr.y4m']);c=await b.new_context(viewport={'width':390,'height':844},permissions=['camera'],locale='fr-FR');g=await c.new_page()
        await g.goto('http://localhost:4180/live/scanner')
        if attendu:await g.wait_for_url('**'+attendu,timeout=8000)
        else:await g.get_by_text('ne vient pas de').wait_for(timeout=8000)
        await b.close();print('scan OK',url)
async def main():
    await essai('http://localhost:4180/live/'+ID,'/live/'+ID);await essai('http://localhost:4180/direct/'+ID,'/live/'+ID);await essai('https://exemple.fr/live/'+ID,None)
asyncio.run(main())
