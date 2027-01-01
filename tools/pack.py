import json,base64,io,hashlib,gzip,glob,os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
# data/cells.png holds every small poster (20x30, 60 per row); new ones come from collect/pictures.bin
src=Image.open('data/cells.png').convert('RGB'); pos=json.load(open('data/cells.json'))
g=json.load(open('data/graph.json')); XY=json.load(open('data/positions.json')); N=g['nodes']
W,H,C=20,30,60
PIC={}
if os.path.exists('collect/pictures.bin'):
    BIN=open('collect/pictures.bin','rb').read();PIC={k:(a,n) for k,a,n in json.load(open('collect/pictures.json'))}
def fresh(k):
    a,z=PIC[k];im=Image.open(io.BytesIO(BIN[a:a+z])).convert('RGB');w,h=im.size;t=min(w,h/1.5);im=im.crop((int((w-t)/2),0,int((w+t)/2),int(t*1.5)));return im.resize((W,H),Image.LANCZOS)
withp=[i for i,n in enumerate(N) if n.get('poster')]
R=-(-len(withp)//C); at=Image.new('RGB',(W*C,H*R),(17,24,39))
TY=['anchor','tier_1_classic','tier_2_catalogue','tier_3_mockbuster','person','franchise_hub','location_hub','topic_hub','book_hub','source_hub']
RS=['director','screenwriter','producer','cinematographer','composer','cast','location','franchise','topic','topical','algo','book','source']
slot={}
for j,i in enumerate(withp):
    n=N[i]; k=n['id'] if str(n['id']).startswith(('p','tv')) else 'm%d'%n['id']
    if str(n['id']) in pos: s=pos[str(n['id'])]; x,y=(s%C)*W,(s//C)*H; im=src.crop((x,y,x+W,y+H))
    elif k in PIC: im=fresh(k)
    else: print('no picture',n['title']); continue
    at.paste(im,((j%C)*W,(j//C)*H)); slot[i]=j
buf=io.BytesIO(); at.save('data/cells.png',optimize=True); json.dump({str(N[i]['id']):j for i,j in slot.items()},open('data/cells.json','w'),separators=(',',':'))
at.save(buf,'WEBP',quality=60,method=6); atlas=buf.getvalue()
n=[];det={}
for i,o in enumerate(N):
    p=(o.get('poster') or '')
    n.append([o['id'],TY.index(o['t']),o['title'],o['year'] or 0,p[1:-4] if p.endswith('.jpg') else p,slot.get(i,-1),XY[i][0],XY[i][1],
      o.get('pop',0),o.get('vote',0),o.get('star',0),o.get('budget',0),(o.get('date') or 0) if o['t']=='anchor' else (o.get('role') or o.get('author') or 0)])
    if o['t']=='person':
        bio=o['bio'][:600].rsplit(' ',1)[0]+'…' if len(o['bio'])>=600 else o['bio']
        det[o['id']]=[bio or ((o.get('dept') or 'Film')+' — no biography on file.'),o.get('imdb') or 0]
    elif 'cast' in o: det[o['id']]=[o['ov'] or 'No overview on file.',o['cast'],o['cc'],o['dir']]
    else: det[o['id']]=[o['ov']]
l=[]
for a,b_,r in g['links']: l+= [a,b_,RS.index(r)]
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
files={'graph.json':J({'v':'directors-v29','types':TY,'reasons':RS,'n':n,'l':l}),'details.json':J(det),'atlas.webp':atlas}
for f in glob.glob('../public/data/*'): os.remove(f)
names={}
for k,v in files.items():
    h=hashlib.sha256(v).hexdigest()[:10]; a,e=k.split('.'); nm=f'{a}.{h}.{e}'; names[a]='/data/'+nm
    open('../public/data/'+nm,'wb').write(v); print(nm,len(v),'gz',len(gzip.compress(v)))
json.dump(names,open('data/names.json','w'))
