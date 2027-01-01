import json,collections,math,re
d=json.load(open('new/data.json'));g=json.load(open('g28.json'));t=json.load(open('tmdb2.json'));M=t['m']
OUT=[dict(n) for n in g['nodes']];ex={n['id'] for n in OUT}
PD={p['id']:p for p in d['people']};FD={f['id']:f for f in d['films']}
inp=json.load(open('collect/input.json'));cand=[p for p in inp['cand'] if p in PD and PD[p].get('pf') and PD[p]['k']]
havep={int(n['id'][1:]) for n in OUT if n['t']=='person' and n['id'][1:].isdigit()}
RN={'d':'director','w':'screenwriter','p':'producer','c':'cinematographer','m':'composer'};RO={'director':0,'screenwriter':1,'cast':2,'cinematographer':3,'composer':4,'producer':5}
WT={'director':1.2,'screenwriter':.9,'cinematographer':.8,'composer':.75,'producer':.44}
norm=lambda s:re.sub(r'\W+',' ',(s or '').lower()).strip()
def credits(fid):
    """person -> role, only verified credits"""
    r={}
    f=FD.get(fid)
    if f and f.get('cr') is not None:
        cr=[(c[0],c[1]) for c in f['cr']];ca=[(c[0],c[3]) for c in f['ca']]
    elif str(fid) in M:
        cr=[(c[0],c[1]) for c in M[str(fid)]['cr']];ca=[(c[0] if isinstance(c,list) else c,0) for c in M[str(fid)]['ca']]
    else: return {}
    for k,p in cr:
        if k in RN and (p not in r or RO[RN[k]]<RO[r[p][0]]): r[p]=(RN[k],WT[RN[k]])
    for k,(p,u) in enumerate(ca[:40]):
        if not u:
            w=1 if k<4 else .6 if k<7 else .45 if k<18 else .2
            if p not in r or RO['cast']<RO[r[p][0]]: r[p]=('cast',w)
    return r
CR={f:credits(f) for f in set(FD)|{n['id'] for n in OUT if isinstance(n['id'],int)}}

# ---------- which clusters are cut off
idx={n['id']:i for i,n in enumerate(OUT)};adj=collections.defaultdict(set)
for a,b,_ in g['links']: adj[a].add(b);adj[b].add(a)
comp={}
for i in range(len(OUT)):
    if i in comp: continue
    q=[i];comp[i]=i
    for x in q:
        for y in adj[x]:
            if y not in comp: comp[y]=i;q.append(y)
main=collections.Counter(comp.values()).most_common(1)[0][0]
lone={n['id'] for i,n in enumerate(OUT) if comp[i]!=main}
hot={int(OUT[j]['id'][1:]) for i,n in enumerate(OUT) if n['t']=='anchor' for j in adj[i] if OUT[j]['t']=='person' and OUT[j]['id'][1:].isdigit()}

# ---------- curated relations
SRC={ # hub: (blurb, [title|year])
'William Shakespeare':("Plays by Shakespeare, filmed straight, moved to another world or quietly borrowed.","Throne of Blood|1957;Ran|1985;West Side Story|2021;West Side Story|1961;Macbeth|1971;Macbeth|2015;The Tragedy of Macbeth|2021;Hamlet|1996;Hamlet|1948;Romeo + Juliet|1996;Romeo and Juliet|1968;10 Things I Hate About You|1999;King Lear|1987;The Merchant of Venice|2004;Much Ado About Nothing|1993;Henry V|1989;Chimes at Midnight|1965;Othello|1951;My Own Private Idaho|1991;The Lion King|1994;The Lion King|2019;Forbidden Planet|1956;Prospero's Books|1991;The Bad Sleep Well|1960;Hamnet|2025;Shakespeare in Love|1998"),
'Fyodor Dostoevsky':("Films drawn from Dostoevsky, from faithful adaptations to loose echoes.","Pickpocket|1959;A Gentle Woman|1969;Four Nights of a Dreamer|1971;Four Nights of a Dreamer|1972;White Nights|1957;The Idiot|1951;Crime and Punishment|1935;Crime and Punishment|1983;The Double|2013;The Double|2014;The Brothers Karamazov|1958;Two Lovers|2008;Two Lovers|2009;Au Hasard Balthazar|1966"),
'Émile Zola':("Films from Zola's novels, and one about the man himself.","La Bête Humaine|1938;Human Desire|1954;Nana|1926;Thérèse Raquin|1953;Thirst|2009;The Life of Emile Zola|1937;In Secret|2013;In Secret|2014"),
'Joseph Conrad':("Films from Conrad's novels and stories.","Apocalypse Now|1979;Almayer's Folly|2011;Almayer's Folly|2012;Lord Jim|1965;The Duellists|1977;Sabotage|1936;Sabotage|1937"),
'Joan of Arc':("The trial and the legend, told again in every era of film.","The Trial of Joan of Arc|1962;The Trial of Joan of Arc|1963;The Passion of Joan of Arc|1928;The Messenger: The Story of Joan of Arc|1999;Joan of Arc|1948;Saint Joan|1957;Joan the Maid: The Battles|1994;Jeannette: The Childhood of Joan of Arc|2017;Joan of Arc|2019"),
'Marcel Proust':("Films from In Search of Lost Time.","The Captive|2000;Time Regained|1999;Swann in Love|1984"),
'The Odessa Steps':("Battleship Potemkin's staircase scene, and films that restaged or spoofed it.","Battleship Potemkin|1925;The Untouchables|1987;Brazil|1985;Naked Gun 33⅓: The Final Insult|1994"),
"Dracula":("Bram Stoker's novel and the films it has fed.","AUTHOR:1544;Shadow of the Vampire|2000;Dracula Untold|2014;Van Helsing|2004"),
}
AUTH={3027:'Stephen King',584:'Philip K. Dick',2235:'Elmore Leonard',12491:'Patricia Highsmith',11060:'John Grisham',3557:'Charles Dickens',4722:'Dennis Lehane',47562:'Agatha Christie',32982:'Jane Austen',39013:'Henry James',38233:'Ernest Hemingway',20422:'John le Carré',51736:'Cormac McCarthy',1299:'Roald Dahl',38568:'Tom Clancy',4782:'Michael Crichton'}
REL=[ # film|year, film|year, kind   (direct film to film)
"Seven Samurai|1954>The Magnificent Seven|1960","Seven Samurai|1954>The Magnificent Seven|2016","Seven Samurai|1954>Battle Beyond the Stars|1980","Seven Samurai|1954>A Bug's Life|1998","Yojimbo|1961>A Fistful of Dollars|1964","Yojimbo|1961>Last Man Standing|1996","Rashomon|1950>The Outrage|1964","Ikiru|1952>Living|2022","The Hidden Fortress|1958>Star Wars|1977","High and Low|1963>Highest 2 Lowest|2025",
"The Shop Around the Corner|1940>You've Got Mail|1998","To Be or Not to Be|1942>To Be or Not to Be|1983","La Chienne|1931>Scarlet Street|1945","La Bête Humaine|1938>Human Desire|1954","Boudu Saved from Drowning|1932>Down and Out in Beverly Hills|1986","M|1931>M|1951","Nosferatu|1922>Nosferatu the Vampyre|1979","Nosferatu|1922>Nosferatu|2024","Gloria|1980>Gloria|1999","Opening Night|1977>All About My Mother|1999",
"Pickpocket|1959>American Gigolo|1980","Pickpocket|1959>Light Sleeper|1992","Pickpocket|1959>The Card Counter|2021","Diary of a Country Priest|1951>First Reformed|2017","Diary of a Country Priest|1951>First Reformed|2018","The Day the Earth Stood Still|1951>The Day the Earth Stood Still|2008","The Day the Earth Stood Still|1951>Army of Darkness|1992","Guess Who's Coming to Dinner|1967>Guess Who|2005","The Mummy|1932>The Mummy|1999","RoboCop|1987>RoboCop|2014","Godzilla|1954>Godzilla|1998","Godzilla|1954>Godzilla|2014",
"Suspiria|1977>Suspiria|2018","Rear Window|1954>Disturbia|2007","Blow-Up|1966>Blow Out|1981","Sunset Boulevard|1950>Mulholland Drive|2001","Vertigo|1958>La Jetée|1962","8½|1963>Nine|2009","8½|1963>Stardust Memories|1980","La Dolce Vita|1960>The Great Beauty|2013","Infernal Affairs|2002>The Departed|2006","The Wages of Fear|1953>Sorcerer|1977","Open Your Eyes|1997>Vanilla Sky|2001","Breathless|1960>Breathless|1983","Solaris|1972>Solaris|2002","Metropolis|1927>Blade Runner|1982","The Wizard of Oz|1939>Wild at Heart|1990","Grand Illusion|1937>The Great Escape|1963","The Umbrellas of Cherbourg|1964>La La Land|2016","A Star Is Born|1937>A Star Is Born|1954","A Star Is Born|1954>A Star Is Born|2018","Scarface|1932>Scarface|1983","Ocean's Eleven|1960>Ocean's Eleven|2001","Cape Fear|1962>Cape Fear|1991","The Manchurian Candidate|1962>The Manchurian Candidate|2004","Insomnia|1997>Insomnia|2002","The Fly|1958>The Fly|1986","The Thing from Another World|1951>The Thing|1982","Dawn of the Dead|1978>Dawn of the Dead|2004","True Grit|1969>True Grit|2010","3:10 to Yuma|1957>3:10 to Yuma|2007"]
KEY=collections.defaultdict(list)
def titles(i):
    f=FD.get(i,{});return {norm(f.get('t')),norm(f.get('o')),norm(M.get(str(i),{}).get('t')),norm(M.get(str(i),{}).get('o'))}-{''}
for i in CR:
    y=((FD.get(i) or {}).get('d') or M.get(str(i),{}).get('d') or '')[:4]
    for a in titles(i): KEY[a,y].append(i)
def find(s):
    a,y=s.rsplit('|',1)
    for dy in (0,1,-1):
        c=KEY.get((norm(a),str(int(y)+dy)))
        if c: return max(c,key=lambda i:((i in ex),(FD.get(i) or {}).get('vc') or 0))
auth=collections.defaultdict(set)
for i in CR:
    f=FD.get(i)
    for c in (f.get('cr') if f and f.get('cr') is not None else M.get(str(i),{}).get('cr') or []):
        if c[0]=='n': auth[c[1]].add(i)
srcM={}
for k,(b,l) in SRC.items():
    s=set()
    for q in l.split(';'):
        if q.startswith('AUTHOR:'): s|=auth[int(q[7:])];continue
        i=find(q)
        if i: s.add(i)
    srcM[k]=(b,s)
srcM['William Shakespeare'][1].discard(None);srcM['Fyodor Dostoevsky'][1].update(auth[223230]);srcM['Émile Zola'][1].update(auth[87667])
for a,n in AUTH.items():
    s=set(auth[a])
    if len(s)>=3: srcM[n]=(f"Films adapted from the work of {n}.",s)
rel=[]
for q in REL:
    a,b=map(find,q.split('>'))
    if a and b and a!=b and (a,b) not in rel: rel.append((a,b))
wish={w['id'] for w in d['wished'] if any(norm(w['t'])==x for x in titles(w['id'])) or w['title'] in ('A Gentle Woman','White Nights','Jacquot','Happiness','Theorem','The Meetings of Anna','Five Broken Cameras','Jackass Presents: Bad Grandpa')}
curated=set().union(*(s for _,s in srcM.values()))|{i for p in rel for i in p}|wish

# ---------- choose films: useful bridges first, no person or series crowding the map
NF=850
known=havep|set(cand)
pool={}
SRCSET=set().union(*(s for _,s in srcM.values()))|{i for p in rel for i in p}
for i,f in FD.items():
    if i in ex or not f.get('ps') or not f.get('d') or f['d']>'2026-12-31': continue
    if {'Documentary','TV Movie'}&set(f['g']) and i not in curated: continue
    if (f.get('rt') or 90)<40 and i not in wish: continue
    ps={p:w for p,(r,w) in CR[i].items() if p in known and w>=.44}
    if len(ps)<2 and i not in curated or norm(f['t'])+f['d'][:4] in ('therese raquin1953','the mummy1932','crime and punishment1983','crime and punishment1935','thérèse raquin1953'): continue
    pool[i]=ps
need=collections.Counter();series=collections.Counter()
def score(i):
    f=FD[i];s=0
    for p,w in pool[i].items(): s+=w*(1/(1+.45*need[p]))*(1.5 if 'p%d'%p in lone else 1)*(1.15 if p in hot else 1)
    s+=min(2.2,math.log10((f['vc'] or 0)+1)*.45)+max(0,(f['v'] or 6)-6)*.45
    if f['ol']!='en': s+=.5
    if f['d']<'1980': s+=.6
    if i in curated: s+=5
    if f['col']: s-=.9*series[f['col'][0]]
    if 'Animation' in f['g']: s-=.6
    if len(pool[i])<2: s-=9 if i not in SRCSET else 3.5
    return s
chosen=[]
import heapq
h=[(-score(i),i) for i in pool];heapq.heapify(h)
while h and len(chosen)<NF:
    s,i=heapq.heappop(h);n=score(i)
    if h and n<-h[0][0]-1e-9: heapq.heappush(h,(-n,i));continue
    chosen.append(i)
    for p in pool[i]: need[p]+=1
    if FD[i]['col']: series[FD[i]['col'][0]]+=1
films=[n['id'] for n in OUT if isinstance(n['id'],int)]+chosen

# ---------- hubs
THEME=[('Dinosaurs','dinosaur','Dinosaurs, cloned, lost or stop-motion.'),('Zombies','zombie|zombie apocalypse','The dead get up and the living get worse.'),('Space travel','space travel|space mission|astronaut','Crews, probes and lone survivors, far from Earth.'),('Dystopia','dystopia','Futures that went wrong.'),('Multiverse','multiverse|parallel universe','More than one world at a time.'),('Martial arts','martial arts','Films built around the fight.'),('Christmas','christmas','Set at Christmas, not always kindly.'),('Greek mythology','greek mythology','Gods, monsters and heroes of ancient Greece.'),('Movies about movies','filmmaking|movie business|film director|film in film|movie set','Cinema looking at itself.'),('Silent cinema','silent film','Films made without spoken dialogue, or about that era.'),('Giant monsters','kaiju|giant monster','Something very large is coming.'),('Spoofs','spoof|parody','Films that live off other films.'),('Video game adaptations','based on video game','From the console to the screen.'),('Fashion world','fashion|fashion designer|fashion show|supermodel','Runways, ateliers and magazines.'),('Body horror','body horror','The body as the monster.'),('Possession','demonic possession|possession|exorcism','Someone else is in there.'),('Heist','heist','A plan, a crew and a complication.'),('Film noir','film noir','Shadows, bad luck and worse choices.'),('Time travel','time travel|time loop','Back, forward and around again.'),('Road movies','road movie|road trip','The journey is the plot.'),('Vampires','vampire','The undead with better manners.'),('World War II','world war ii','Fought, survived or remembered.'),('Whodunit','whodunit','Someone in this room did it.'),('Table tennis to boxing: sport','boxing|sports|baseball|basketball|table tennis|football (soccer)','Win, lose or fix the match.'),('Artificial intelligence','artificial intelligence (a.i.)|android|humanoid robot','Machines that think, or seem to.'),('Priests and faith','priest|catholic priest|catholicism|nun|christianity','Faith tested, on and off the altar.'),('Prison break','prison escape|escape from prison|prisoner of war','Getting out is the whole film.'),('Pickpockets and con artists','pickpocket|con artist|con man','Light fingers and long cons.'),('Musicals','musical','They sing when words run out.'),('Moon and Mars','moon landing|mars','Our nearest neighbors, on film.'),('Holocaust','holocaust (shoah)|concentration camp','The Holocaust, witnessed and remembered.'),('Political satire','political satire','Power, laughed at.'),('Russian Revolution','russian revolution (1917)|russian revolution','1905, 1917 and what followed.'),('Documentary','GENRE:Documentary','Real people, places and archives.'),('French New Wave','nouvelle vague|french new wave','Paris, handheld cameras and new rules.'),('Found footage','found footage','Whoever filmed this did not come back.'),('Haunted houses','haunted house|haunted mansion|haunting','The house remembers.'),('Israeli-Palestinian conflict','israeli-palestinian conflict|palestinian-israeli conflict|israel palestine conflict|west bank|palestine|palestinian|gaza strip','Lives on both sides of the conflict.'),('Jazz','jazz|jazz musician|jazz singer or musician','Clubs, horns and late nights.'),('German Expressionism','german expressionism|expressionism','Painted shadows and crooked streets.')]
PLACE=[('San Francisco','san francisco, california'),('Boston','boston, massachusetts'),('Philadelphia','philadelphia, pennsylvania'),('Texas','texas'),('Mexico','mexico|mexico city, mexico'),('Israel','israel|tel aviv, israel|jerusalem, israel|jerusalem'),('Berlin','berlin, germany'),('Venice','venice, italy'),('Hong Kong','hong kong'),('Moscow','moscow, russia'),('Vienna','vienna, austria'),('New Orleans','new orleans, louisiana'),('Korea','south korea|seoul, south korea|korea'),('Belgium','belgium|brussels, belgium')]
OLDP={'loc_nyc':'new york city','loc_la':'los angeles, california','loc_dc':'washington dc, usa','loc_tokyo':'tokyo, japan','loc_paris':'paris, france','loc_rome':'rome, italy','loc_london':'london, england','loc_vegas':'las vegas','loc_nj':'new jersey','loc_japan':'japan','loc_chicago':'chicago, illinois','loc_miami':'miami, florida'}
OLDT={'topic_westerns':'western|gunslinger|outlaw|american frontier','topic_slasher_films':'slasher'}
FS=set(films);KW=collections.defaultdict(set)
for i in FS:
    for k in (FD.get(i) or {}).get('kw',[]): KW[k].add(i)
def members(q):
    if q.startswith('GENRE:'): return {i for i in FS if q[6:] in (FD.get(i) or {}).get('g',[])}
    return set().union(*(KW[k] for k in q.split('|')))

# ---------- choose people: whoever connects the loneliest films
NH_guess=62;TOTAL=1500
links=[];have=set()
def add(a,b,r):
    k=(a,b) if str(a)<str(b) else (b,a)
    if k in have or a==b: return False
    have.add(k);links.append((a,b,r));return True
dep=find('The Departed|2006')
for a,b,r in g['links']:
    if {OUT[a]['id'],OUT[b]['id']}=={dep,'topic_slasher_films'}: print('cut old wrong link: The Departed / Slasher films');continue
    add(OUT[a]['id'],OUT[b]['id'],r)
FP={i:CR.get(i,{}) for i in films}
deg=collections.Counter()
for a,b,r in links: deg[a]+=1;deg[b]+=1
fresh=0
for i in films:
    for p,(r,w) in FP[i].items():
        if p in havep and w>=.7 and add('p%d'%p,i,r): deg[i]+=1;fresh+=1
def pick_people(n):
    dg=collections.Counter({i:deg[i] for i in films});W=collections.defaultdict(dict)
    for i in films:
        for p,(r,w) in FP[i].items():
            if p in C0: W[p][i]=w
    gain=lambda p:sum(w*(3 if dg[i]<=1 else 1.5 if dg[i]==2 else .8 if dg[i]==3 else .3)*(1.5 if i in lone else 1) for i,w in W[p].items()) if len(W[p])>1 else -1
    h=[(-gain(p),p) for p in W];heapq.heapify(h);res=[]
    while h and len(res)<n:
        s,p=heapq.heappop(h);v=gain(p)
        if h and v<-h[0][0]-1e-9: heapq.heappush(h,(-v,p));continue
        if v<=0: break
        res.append(p)
        for i in W[p]: dg[i]+=1
    return res
C0=set(cand)
colhub={n['id'][1:]:n['id'] for n in OUT if n['t']=='franchise_hub'}
cols=collections.defaultdict(set);cname={}
for i in films:
    c=(FD.get(i) or {}).get('col')
    if c: cols[str(c[0])].add(i);cname[str(c[0])]={'The Hannibal Lecter':'Hannibal Lecter','The Jack Ryan':'Jack Ryan','The Bourne':'Bourne','Mexico':'Mexico Trilogy','Hercule Poirot (Kenneth Branagh)':'Hercule Poirot (Branagh)'}.get(re.sub(r' Collection$','',c[1]),re.sub(r' Collection$','',c[1]))
newfr=[c for c in sorted(cols,key=lambda c:-len(cols[c])) if c not in colhub and len(cols[c])>=3 and c not in('729425',)][:24]
hubs=[]
BADT={(a,norm(b)) for a,b in [('Martial arts','Dick Tracy'),('Found footage','Husbands and Wives'),('Found footage','Zelig'),('Moon and Mars','Ladyhawke'),('Moon and Mars','Bruce Almighty'),('Documentary','Rabin, the Last Day'),('Holocaust','Freedom Writers'),('Haunted houses','Scary Movie 4'),('Body horror','Poor Things'),('Fashion world','The Hunger Games'),('Fashion world','Sweet Home Alabama'),('Heist','Die Hard'),('Artificial intelligence','City Lights'),('Slasher films','The Departed'),('Slasher films','Alien'),("Jazz","Paris Je T'aime"),('Whodunit','The Man Who Knew Too Much')]}
for c in newfr: hubs.append(dict(id='c'+c,t='franchise_hub',title=cname[c],year=None,poster=None,ov='Franchise collection.',author=None))
slug=lambda s:re.sub(r'[^a-z0-9]+','_',norm(s).encode('ascii','ignore').decode()).strip('_')
mem={}
for n,(b,s) in srcM.items():
    s=s&FS
    if len(s)>=3: h=dict(id='src_'+slug(n),t='source_hub',title=n,year=None,poster=None,ov=b,author=None);hubs.append(h);mem[h['id']]=(s,'source')
    else: print('dropped source',n,len(s))
anchors={n['id'] for n in OUT if n['t']=='anchor'}
def cap(s,n):  # the loneliest films and the anchors first, then the best known
    return set(sorted(s,key=lambda i:(i not in anchors,i not in lone,min(deg[i],4),-((FD.get(i) or {}).get('vc') or 0)))[:n])
for n,q,b in THEME:
    s=members(q)
    if n.startswith('Table'): n='Sports'
    if n=='Russian Revolution': s|={i for q in ('Strike|1925','Battleship Potemkin|1925','October (Ten Days that Shook the World)|1927','Reds|1981','Doctor Zhivago|1965','Nicholas and Alexandra|1971','Anastasia|1997') for i in [find(q)] if i in FS}
    if n=='Moon and Mars': s|={i for q in ('Woman in the Moon|1929','2001: A Space Odyssey|1968','Apollo 13|1995','First Man|2018','The Martian|2015','Moon|2009') for i in [find(q)] if i in FS}
    if n=='Road movies': s.add(find('Vagabond|1985'))
    s={i for i in s if (n,norm((FD.get(i) or {}).get('t'))) not in BADT}
    if n=='French New Wave': s|={i for q in ('La Pointe Courte|1955','Cléo from 5 to 7|1962','Breathless|1960','The 400 Blows|1959','Jules and Jim|1962','Le Bonheur|1965') for i in [find(q)] if i in FS}
    if n=='German Expressionism': s|={i for q in ('The Cabinet of Dr. Caligari|1920','Nosferatu|1922','Metropolis|1927','Dr. Mabuse, the Gambler|1922','M|1931') for i in [find(q)] if i in FS}
    if len(s)<4: print('dropped theme',n,len(s));continue
    h=dict(id='topic_'+slug(n),t='topic_hub',title=n,year=None,poster=None,ov=b,author=None);hubs.append(h);mem[h['id']]=(cap(s,22),'topic')
for n,q in PLACE:
    s=members(q)
    if len(s)<4: print('dropped place',n,len(s));continue
    if n=='Israel': s|={i for i in [find('Asia|2020')] if i in FS}
    h=dict(id='loc_'+slug(n),t='location_hub',title=n,year=None,poster=None,ov=f'Films set in {n}.' if 'and' not in n.split() else f'Films set in {n.split()[-1]}.',author=None);hubs.append(h);mem[h['id']]=(cap(s,18),'location')
for k,q in OLDP.items(): mem[k]=({i for i in cap(members(q),24)},'location')
for k,q in OLDT.items(): mem[k]=(cap({i for i in members(q) if (('Slasher films' if 'slasher' in k else ''),norm(FD[i]['t'])) not in BADT},24),'topic')
np_=TOTAL-len(chosen)-len(hubs)
people=pick_people(np_)
# fill any shortfall with the next best films
print('films',len(chosen),'hubs',len(hubs),collections.Counter(h['t'] for h in hubs),'people wanted',np_,'got',len(people))
for p in people:
    x=PD[p]
    OUT.append(dict(id='p%d'%p,t='person',title=x['n'],year=None,poster=x['pf'],role='',bio=x['bio'] or '',imdb=x['im'],dept=x['k']))
for i in chosen:
    f=FD[i];top=f['ca'][:3];cl=f['d'][:4]<'2000' or ((f['v'] or 0)>=7.7 and (f['vc'] or 0)>=400)
    OUT.append(dict(id=i,t='tier_1_classic' if cl else 'tier_2_catalogue',title=f['t'],year=int(f['d'][:4]),date=f['d'],poster=f['ps'],pop=round(f['pop'] or 0,2),vote=round(f['v'] or 0,1),
      star=round(sum(c[2] or 0 for c in top)/len(top),2) if top else 0,budget=f['b'] or 0,cast=[c[1] for c in top],cc=f['cc'],dir=', '.join(c[2] for c in f['cr'] if c[0]=='d')[:120],ov=f.get('ov') or ''))
OUT+=hubs
allp=havep|set(people)
for h,(s,r) in mem.items():
    for i in s: add(h,i,r)
def cnt():
    c=collections.Counter()
    for a,b,r in links: c[a]+=1;c[b]+=1
    return c
for i in films:
    for p,(r,w) in FP[i].items():
        if p in allp and w>=.7: add('p%d'%p,i,r)
c=cnt();anc={n['id'] for n in OUT if n['t']=='anchor'}
for i in films:                                        # short of connections: supporting roles and producers too
    want=(9 if i in anc else 6 if i in lone else 4)
    for p,(r,w) in sorted(FP[i].items(),key=lambda x:-x[1][1]):
        if c[i]>=want: break
        if p in allp and add('p%d'%p,i,r): c[i]+=1;c['p%d'%p]+=1
for p in people:                                        # nobody new with fewer than three films, when more are on record
    k='p%d'%p
    if c[k]<3:
        for i,(r,w) in sorted(((i,FP[i][p]) for i in films if p in FP[i]),key=lambda x:-x[1][1]):
            if c[k]>=3: break
            if add(k,i,r): c[k]+=1
for c,s in cols.items():
    h='c'+c
    if h in {x['id'] for x in OUT if x['t']=='franchise_hub'}:
        for i in s: add(h,i,'franchise')
for h,(s,r) in mem.items():
    for i in s: add(h,i,r)
nrel=0
for a,b in rel:
    if a in FS and b in FS: nrel+=add(a,b,'source')
# roles of people
rc=collections.defaultdict(collections.Counter)
for a,b,r in links:
    for z in(a,b):
        if str(z).startswith('p'): rc[z][r]+=1
for n in OUT:
    if n['t']=='person' and rc[n['id']]: n['role']=rc[n['id']].most_common(1)[0][0]
I={n['id']:i for i,n in enumerate(OUT)};assert len(I)==len(OUT)
L=[[I[a],I[b],r] for a,b,r in links]
json.dump({'nodes':OUT,'links':L},open('g29.json','w'),ensure_ascii=False)
json.dump({'new':[n['id'] for n in OUT[len(g['nodes']):]]},open('new29.json','w'))
# ---------- report
adj=collections.defaultdict(set)
for a,b,r in L: adj[a].add(b);adj[b].add(a)
seen=set();cs=[]
for i in range(len(OUT)):
    if i in seen: continue
    q=[i];seen.add(i)
    for x in q:
        for y in adj[x]:
            if y not in seen: seen.add(y);q.append(y)
    cs.append(q)
cs.sort(key=len,reverse=True)
F=[I[i] for i in films]
print('nodes',len(OUT),'+',len(OUT)-len(g['nodes']),'links',len(L),collections.Counter(r for *_,r in L));print('film-film',nrel,'of',len(rel))
print('components',[len(c) for c in cs][:12],[[OUT[i]['title'] for i in c][:4] for c in cs[1:]])
dd=collections.Counter(min(len(adj[i]),6) for i in F);print('film degrees',sorted(dd.items()),'single:',[OUT[i]['title'] for i in F if len(adj[i])<2][:40])
print('new people w<2',sum(len(adj[I['p%d'%p]])<2 for p in people),'biggest',[(OUT[i]['title'],len(adj[i])) for i in sorted(range(len(OUT)),key=lambda i:-len(adj[i]))[:12]])
old=collections.defaultdict(set)
for a,b,_ in g['links']: old[a].add(b);old[b].add(a)
oc=collections.defaultdict(list)
for i,c in comp.items(): oc[c].append(i)
for c,m in sorted(oc.items(),key=lambda x:-len(x[1]))[1:]:
    ms=set(m);br=sum(1 for i in m for j in adj[i] if j not in ms);print(len(m),OUT[max(m,key=lambda i:len(old[i]))]['title'],'bridges now',br)
