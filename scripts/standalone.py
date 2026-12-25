"""Build a self-contained offline game from the production assets."""
import base64
import json
from pathlib import Path
import mimetypes
import re

dist=Path("dist")
def encode(file):
    mime=mimetypes.guess_type(file)[0] or "application/octet-stream"
    return "data:"+mime+";base64,"+base64.b64encode(file.read_bytes()).decode()

html=(dist/"index.html").read_text()
css=next((dist/"assets").glob("*.css")).read_text()
js=next((dist/"assets").glob("*.js")).read_text()
assets={"./"+f.relative_to(dist).as_posix():encode(f)
        for path in ("sfx/*.wav","art/*.webp","*.json","soundtrack/flash.mp3")
        for f in dist.glob(path)}
assert len(assets)==53 and "./soundtrack/flash.mp3" in assets
js,n=re.subn(r'\.src=("\./art/"\+\w+\+"\.webp")',r'.src=embedded[\1]',js)
assert n==1
# No network requests are required, including when opened with file://.
js="const embedded="+json.dumps(assets)+""";
const fetch=async(path)=>{
  const data=embedded[path];
  if(!data) throw Error("Missing file "+path);
  const split=data.indexOf(',');
  const raw=atob(data.slice(split+1));
  const bytes=new Uint8Array(raw.length);
  for(let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i);
  return new Response(bytes,{headers:{'Content-Type':data.slice(5,data.indexOf(';'))}});
};
""" +js
css=re.sub(r'url\((.*?)\)',lambda m:"url("+encode(dist/'assets'/m[1])+")",css)
html=re.sub(r'\s*<link rel="preload".*?>','',html)
html=re.sub(r'<script type="module".*?</script>','',html)
html=re.sub(r'<link rel="stylesheet".*?>',lambda m:'<style>'+css+'</style>',html)
for name in ('logotype.webp','favicon.png'):
    html=html.replace('./ui/'+name,encode(dist/'ui'/name))
credits=(dist/'CREDITS.md').read_text()+'\n'+'\n'.join(f.read_text() for f in sorted((dist/'licenses').glob('*.txt')))
html=html.replace('</body>','<script type="text/plain" id="credits">'+credits+'</script>\n<script type="module">'+js+'</script></body>')
out=Path('Flash-of-the-Blade-with-Music.html')
out.write_text(html)
print(out.name, out.stat().st_size, 'bytes')
