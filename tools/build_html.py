import re,json,hashlib,os,glob
os.chdir(os.path.dirname(os.path.abspath(__file__)))
old=open('shell.html',encoding='utf8').read()
css=re.search(r'<style>(.*?)</style>',old,re.S).group(1)
# drop the script that had been pasted inside the stylesheet (it silently disabled the rule after it)
css=re.sub(r'/\* ---- hover hint: press Z.*?\}\)\(\);\n','',css,flags=re.S)
css,_n=re.subn(r'  /\* touch devices have no hover.*?\n  \}\n','',css,flags=re.S); assert _n==1
for a,b in ((r'  #gate \{.*?#gate \.err \{[^}]*\}\n',''),(r'  #graph \{[^}]*\}\n',''),(r'  /\* editors: suppress.*?\n  body\.editor-hide-ads .*?\}\n','')):
    css,n=re.subn(a,b,css,flags=re.S); assert n,a
css=css.replace('--muted: #64748b','--muted: #8494ab')
css+='''
  /* ===== v0.60 ===== */
  #galaxy, #dots { position: fixed; inset: 0; width: 100%; height: 100%; display: block; }
  #galaxy { touch-action: none; cursor: grab; outline: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  #dots { pointer-events: none; }
  header::before { content: ''; position: fixed; inset: 0 0 auto 0; height: 135px; z-index: -1; background: linear-gradient(#080c14f2 45%, #080c1400); pointer-events: none; }
  header { pointer-events: none; max-width: calc(100vw - 150px); }
  header p { line-height: 1.5; }
  #viewerSearch, .searchRow, #vsPathBox, #vsPathBox input, #vsResults { width: 250px; max-width: 250px; }
  #vsInput { min-width: 0; }
  #vsResults { top: 36px; }
  .vsItem.at { background: #16213a; } .vsItem.none { color: var(--muted); cursor: default; }
  #vsPathMsg { max-width: 250px; max-height: 30vh; overflow: auto; }
  #hoverCard { max-width: min(640px, 50vw); }
  @media (pointer: coarse) {
    #hoverCard { top: auto; bottom: 62px; left: 12px; right: 66px; max-width: 460px; margin: 0 auto; transform: none; padding: 9px 14px; }
    #hoverCard.atTop { top: 92px; bottom: auto; right: 12px; }
    #hoverCard .s { font-size: 10px; line-height: 1.5; letter-spacing: 0.05em; }
    #zHint { bottom: 20px; white-space: nowrap; }
  }
  #hoverCard .t #hcTitle { font: inherit; color: var(--text); margin: 0; }
  #legend { max-height: calc(100vh - 190px); max-height: calc(100dvh - 190px); padding-right: 14px; }
  #legend li { cursor: pointer; user-select: none; }
  #legend li:hover { color: #fff; }
  #legend li.off { opacity: 0.4; text-decoration: line-through; }
  #legend .n { margin-left: auto; padding-left: 14px; color: #64748b; font-size: 10px; }
  #legend .dash { width: 14px; height: 2px; border-radius: 1px; flex-shrink: 0; }
  #edgeReset { display: none; margin-top: 8px; font: 10px "DM Mono", monospace; color: #60a5fa; cursor: pointer; background: none; border: 0; padding: 0; }
  body.legend-collapsed #legend { display: none !important; }
  #zoomBar { position: fixed; right: 24px; bottom: 34px; z-index: 9; display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: rgba(15,23,42,0.85); }
  #zoomBar button { width: 34px; height: 34px; border: 0; background: none; color: #94a3b8; font: 400 17px "DM Mono", monospace; cursor: pointer; }
  #zoomBar button + button { border-top: 1px solid var(--line); }
  #zoomBar button:hover { color: var(--amber); }
  button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }

  #visitorGate { background: rgba(5,7,12,0.62); backdrop-filter: blur(7px); }
  #visitorPanel { background: rgba(11,17,28,0.96); }
  #status { display: flex; }
  #status.bad .filmload { display: none; }
  @media (prefers-reduced-motion: reduce) { .reel, .filmstrip .frames { animation: none !important; } }

  #modalBody { overscroll-behavior: contain; }
  #mShow { margin-top: 14px; padding: 9px 14px; border: 1px solid var(--line); border-radius: 6px; background: none; color: #cbd5e1; font: 500 12px "DM Mono", monospace; cursor: pointer; }
  #mShow:hover { border-color: var(--amber); color: var(--amber); }
  #mImdb { display: none; margin: 14px 8px 0 0; padding: 9px 14px; border: 1px solid #f5c518; border-radius: 6px; color: #f5c518; font: 500 12px "DM Mono", monospace; text-decoration: none; }
  .cardHead { margin: 24px 0 8px; font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--muted); }
  .lg { margin-top: 8px; font-size: 11px; line-height: 1; }
  .lg b { display: block; font-weight: 500; margin: 12px 0 6px; }
  .chip { margin: 0 6px 6px 0; padding: 6px 9px; border: 1px solid color-mix(in srgb, var(--c) 45%, transparent); border-radius: 5px; background: none; color: #dbe3ee; font: 11px "DM Mono", monospace; cursor: pointer; text-align: left; line-height: 1.35; }
  .chip:hover { background: color-mix(in srgb, var(--c) 18%, transparent); }
  .chip i, .ride i { font-style: normal; color: var(--muted); }
  #mRides { margin-top: 22px; border: 1px solid rgba(245,158,11,0.3); border-radius: 6px; background: rgba(245,158,11,0.05); padding: 16px 16px 8px; }
  #mRides .label { font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--amber); }
  #mRides p { margin: 6px 0 8px; font-size: 11px; line-height: 1.5; color: #94a3b8; }
  .ride { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; width: 100%; padding: 9px 0; border: 0; border-top: 1px solid rgba(245,158,11,0.16); background: none; color: var(--text); font: 12px "DM Mono", monospace; text-align: left; cursor: pointer; }
  .ride em { grid-column: 1; font-style: normal; font-size: 10.5px; color: var(--muted); }
  .ride b { grid-column: 2; grid-row: 1; font-weight: 500; color: #fcd34d; }
  .ride:hover span { color: var(--amber); }

  #editorLogin { margin: 0; }
  #syncStatus { color: #4ade80; } #syncStatus.bad { color: #f87171; }
  #edPersonResults .pbtn i { display: block; font-style: normal; color: var(--muted); font-size: 10px; margin-top: 2px; }
  #historyList { max-height: 170px; overflow-y: auto; }
  #historyList .pbtn { text-align: left; }
  #aboutBox .tmdb { margin-top: 14px; font-size: 10.5px; color: var(--muted); }
  #ver { color: #475569; } body.editor-authed #seedVer { display: none; }

  @media (max-width: 768px) {
    header { max-width: none; right: 14px; }
    header .titleRow { max-width: calc(100% - 90px); }
    #kbdBtn { display: none; }
    #viewerSearch, .searchRow, #vsPathBox, #vsPathBox input, #vsResults { width: 230px; max-width: 230px; }
    #vsInput, #vsPathB, #visitorPanel input { font-size: 16px !important; }
    #vsResults { top: 40px; }
    #legend { display: block; bottom: 14px; left: 12px; right: 12px; max-height: 58vh; z-index: 12; }
    #legendMin { display: block !important; font-size: 18px; padding: 4px 12px; }
    #legend ul { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 16px; }
    #legend li { font-size: 11px; padding: 4px 0; margin: 0; }
    #legendToggle { display: none; }
    #zoomBar { right: 14px; bottom: 26px; } #zoomBar button { width: 40px; height: 40px; }
    #modal { max-height: 90dvh; }
  }
  @media (max-width: 639px) {
    #modal { position: relative; flex-direction: column; overflow-y: auto; }
    #modalPoster.has { display: block; width: 118px; margin: 18px 0 0 18px; }
    #modalBody { overflow: visible; }
    #modalClose { position: absolute; float: none; top: 14px; right: 14px; border: 1px solid var(--line); padding: 8px 12px; font-size: 12px; background: var(--panel); }
  }
  @media (max-width: 640px) and (max-height: 700px) { #visitorPanel { padding: 22px 20px; } }
'''
body=re.search(r'<body>(.*?)<script>',old,re.S).group(1)
def sub(a,b,flags=re.S):
    global body
    body,n=re.subn(a,lambda m:b,body,count=1,flags=flags); assert n,a[:60]
sub(r'<div id="graph"></div>','<canvas id="galaxy" aria-label="Interactive map of films and the people who connect them"></canvas>\n<canvas id="dots" aria-hidden="true"></canvas>')
sub(r'<div id="visitorPanel">','<form id="visitorPanel" novalidate>'); sub(r'(<p class="vgnote">.*?</p>)\s*</div>','<p class="vgnote">Your details are logged for access purposes only.</p>\n  </form>')
sub(r'<div id="kbdOverlay">','<div id="kbdOverlay" class="overlay">'); sub(r'<button class="kclose" id="kbdClose">','<button class="kclose" data-close>')
sub(r'Find a film in the network…','Find a film or person…')
sub(r'<!-- login \(client-side.*?-->\s*<div id="editorLogin">','<form id="editorLogin">')
sub(r'<input id="edUser"[^>]*/>','<input id="edUser" type="text" placeholder="username" autocomplete="username" />')
sub(r'<input id="edPass"[^>]*/>','<input id="edPass" type="password" placeholder="password" autocomplete="current-password" />')
sub(r'<button id="edLogin" class="primary">Sign in</button>\s*</div>','<button class="primary">Sign in</button>\n  </form>')
sub(r'<div class="hint">Link by person:.*?</div>','<div class="hint">Link by person: type a name and tick their films, each with its true role. Link mode: click two nodes to connect them, or click a line to change its reason to the one selected above. Unlink mode: click a line to remove it. Open any node to remove it from the graph.</div>')
sub(r'<option value="director">Same director</option>.*?</select>','''<option value="director">Directed by</option>
        <option value="screenwriter">Written by</option>
        <option value="producer">Produced by</option>
        <option value="cinematographer">Shot by</option>
        <option value="composer">Scored by</option>
        <option value="cast">Stars</option>
        <option value="location">Set in</option>
        <option value="topic" selected>Genre / topic</option>
        <option value="franchise">Part of franchise</option>
        <option value="topical">Topical / news-driven relevance</option>
        <option value="algo">Catalogue adjacency (generic)</option>
      </select>''')
sub(r'<select id="edLinkReason"[^>]*>','<select id="edLinkReason" title="Why are these two connected?">')
sub(r'<div class="sec">\s*<h3>Sync across devices</h3>.*?<h3>Data</h3>.*?<button id="edLogout">Sign out</button>\s*</div>','''<div class="sec">
      <h3>Saving</h3>
      <div id="syncStatus" class="hint"></div>
      <button id="edHistory">Earlier versions</button>
      <div id="historyList"></div>
    </div>

    <div class="sec">
      <h3>Data</h3>
      <button id="edExport">Export seed JSON</button>
      <button id="edReset" class="danger">Reset to built-in data</button>
      <button id="edLogout">Sign out</button>
    </div>''')
sub(r'<div class="t"><span id="hcTitle"></span>','<div class="t"><span id="hcTitle"></span>')
sub(r'<div id="edgeReset"[^>]*>(.*?)</div>','<button id="edgeReset">↺ show everything</button>')
sub(r'<button id="legendMin" title="Minimize legend">','<button id="legendMin" title="Minimize legend" aria-label="Minimize legend">')
sub(r'<div class="overlay" id="modalOverlay">','''<div id="zoomBar">
  <button id="zoomIn" title="Zoom in" aria-label="Zoom in">+</button>
  <button id="zoomOut" title="Zoom out" aria-label="Zoom out">−</button>
  <button id="zoomFit" title="Show the whole galaxy" aria-label="Show the whole galaxy">⛶</button>
</div>
<div id="zHint">Z zoom in · X out · C jump a link</div>
<div id="cHint"></div>

<div class="overlay" id="modalOverlay">''')
sub(r'<button class="xBtn" id="modalClose">ESC</button>','<button class="xBtn" id="modalClose" data-close aria-label="Close">✕ ESC</button>')
sub(r'<button class="xBtn" id="aboutClose">ESC</button>','<button class="xBtn" data-close aria-label="Close">✕ ESC</button>')
sub(r'<dl>\s*<div><dt>Production','<dl id="modalFacts">\n        <div><dt>Production')
sub(r'<a id="mImdb".*?</a>','''<a id="mImdb" target="_blank" rel="noopener">Open IMDb profile ↗</a>
      <div id="mRides">
        <div class="label">Moneyball picks</div>
        <p>Affordable titles that can ride this film's hype, ranked by how closely they are tied to it, their rating and their estimated cost.</p>
        <div id="mRidesList"></div>
      </div>''')
sub(r'(<div class="disclaimer">.*?</div>\s*</div>)\s*<button id="modalRemove">',re.search(r'<div class="disclaimer">.*?</div>\s*</div>',body,re.S).group(0)+'''
      <div class="cardHead">Connections</div>
      <div id="mLinks"></div>
      <button id="mShow">Show on the map</button>
      <button id="modalRemove">''')
sub(r'(<p class="aboutCredit">.*?</p>)',re.search(r'<p class="aboutCredit">.*?</p>',body,re.S).group(0)+'\n      <p class="tmdb">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>')
sub(r'<div id="gate">.*?(?=<div id="status">)',''); sub(r'<div id="statusPct">0%</div>',''); sub(r'<div id="statusSub"></div>','')
sub(r'<div class="fill" id="filmFill"></div>','')
sub(r'<div id="ver">v0.58</div>\s*<div id="seedVer"></div>','<div id="ver">v0.62</div>')
names=json.load(open('data/names.json'))
for f in glob.glob('../public/data/editor.*'): os.remove(f)
ed=open('editor.js','rb').read(); names['editor']='/data/editor.%s.js'%hashlib.sha256(ed).hexdigest()[:10]
open('../public'+names['editor'],'wb').write(ed)
app=open('app.js',encoding='utf8').read()
html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>MoneyBall Films</title>
<meta name="description" content="An interactive galaxy of 1,600+ films showing how affordable catalogue titles can ride the hype of the year's blockbusters." />
<meta name="theme-color" content="#080c14" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23080c14'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23f59e0b' stroke-width='2.5'/%3E%3Cg fill='%23f59e0b'%3E%3Ccircle cx='16' cy='10.5' r='1.8'/%3E%3Ccircle cx='21' cy='14' r='1.8'/%3E%3Ccircle cx='19' cy='20' r='1.8'/%3E%3Ccircle cx='13' cy='20' r='1.8'/%3E%3Ccircle cx='11' cy='14' r='1.8'/%3E%3C/g%3E%3C/svg%3E" />
<script>const FILES={json.dumps(names)};const GRAPH=fetch(FILES.graph);</script>
<link rel="preload" as="image" href="{names['atlas']}" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="preconnect" href="https://image.tmdb.org" />
<link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,500;0,700;1,500&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
<style>{css}</style>
</head>
<body>
{body}
<script>
{app}</script>
</body>
</html>
'''
open('../public/index.html','w',encoding='utf8').write(html); print('index',len(html))
