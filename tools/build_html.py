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
css=css.replace('#editor input, #editor select, #gate input ','').replace('#vsInput, {','#vsInput {')
css=re.sub(r'^[ \t]*(?:/\*[^*]*\*/\s*)?(?:#(?:editor|visitor|vg|ed[A-Z])|body\.editor|body:not\(\.editor)[^{}]*\{[^}]*\}[ \t]*\n','',css,flags=re.M)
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

  #aboutBox .tmdb { margin-top: 14px; font-size: 10.5px; color: var(--muted); }
  #ver { color: #475569; }
  #lists { display: flex; gap: 8px; width: max-content; margin-top: 8px; pointer-events: none; }
  #risingBtn { display: none; padding: 7px 12px; border: 1px solid rgba(74,222,128,0.45); border-radius: 6px; background: rgba(11,17,28,0.85); color: #86efac; font: 500 12px "DM Mono", monospace; cursor: pointer; pointer-events: auto; }
  #pdBtn { padding: 7px 12px; border: 1px solid rgba(125,211,252,0.45); border-radius: 6px; background: rgba(11,17,28,0.85); color: #bae6fd; font: 500 12px "DM Mono", monospace; cursor: pointer; pointer-events: auto; } #pdBtn:hover { border-color: #7dd3fc; color: #e0f2fe; }
  #pdList .ride b { color: #bae6fd !important; } #costBox.free .value { color: #7dd3fc; } #costBox.free .label { color: #7dd3fc; } #costBox.free .disclaimer { display: none; }
  #risingBtn:hover { border-color: #4ade80; color: #bbf7d0; }
  .listBox { position: relative; width: min(560px, calc(100vw - 28px)); max-height: 86vh; max-height: 86dvh; overflow-y: auto; overscroll-behavior: contain; padding: 26px 28px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); }
  .listBox h2 { margin: 0 0 8px; font-size: 24px; font-weight: 700; }
  .listBox p { margin: 0; font-size: 12px; line-height: 1.65; color: #94a3b8; }
  .listBox .ride { border-top-color: var(--line); } .listBox .ride b { color: #86efac; white-space: nowrap; }
  body:has(.overlay.open) #zHint, body:has(.overlay.open) #cHint { display: none !important; }
  #risingWhen { margin-top: 16px !important; font-size: 10.5px !important; }
  #costBox .scope { margin-top: 2px; font-size: 10.5px; line-height: 1.5; color: #a7b4c6; }
  html { color-scheme: dark; } .overlay * { scrollbar-width: thin; scrollbar-color: #334155 transparent; }
  #mUp { margin-top: 18px; padding: 12px 14px; border: 1px solid rgba(74,222,128,0.35); border-radius: 6px; background: rgba(74,222,128,0.06); font-size: 11.5px; line-height: 1.55; }
  #mUp b { display: block; font-weight: 500; color: #86efac; } #mUp span { color: #a7b4c6; }

  @media (max-width: 768px) {
    header { max-width: none; right: 14px; }
    header .titleRow { max-width: calc(100% - 90px); }
    #kbdBtn { display: none; }
    #viewerSearch, .searchRow, #vsPathBox, #vsPathBox input, #vsResults { width: 230px; max-width: 230px; }
    #vsInput, #vsPathB { font-size: 16px !important; }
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
'''
body=re.search(r'<body>(.*?)<script>',old,re.S).group(1)
def sub(a,b,flags=re.S):
    global body
    body,n=re.subn(a,lambda m:b,body,count=1,flags=flags); assert n,a[:60]
sub(r'<div id="graph"></div>','<canvas id="galaxy" aria-label="Interactive map of films and the people who connect them"></canvas>\n<canvas id="dots" aria-hidden="true"></canvas>')
sub(r'<div id="visitorGate">.*?(?=<div id="kbdOverlay">)','')                    # anyone may walk in
sub(r'<div id="kbdOverlay">','<div id="kbdOverlay" class="overlay">'); sub(r'<button class="kclose" id="kbdClose">','<button class="kclose" data-close>')
sub(r'Find a film in the network…','Find a film or person…')
sub(r'<button id="editorToggle">.*?(?=<div id="hoverCard">)','')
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
sub(r'(<div class="disclaimer">.*?</div>\s*</div>)\s*<button id="modalRemove">.*?</button>',re.search(r'<div class="disclaimer">.*?</div>\s*</div>',body,re.S).group(0)+'''
      <div class="cardHead">Connections</div>
      <div id="mLinks"></div>
      <button id="mShow">Show on the map</button>''')

sub(r'(<p class="aboutCredit">.*?</p>)',re.search(r'<p class="aboutCredit">.*?</p>',body,re.S).group(0)+'\n      <p class="tmdb">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>')
sub(r'<div id="gate">.*?(?=<div id="status">)',''); sub(r'<div id="statusPct">0%</div>',''); sub(r'<div id="statusSub"></div>','')
sub(r'<div class="fill" id="filmFill"></div>','')
sub(r'<div id="ver">v0.58</div>\s*<div id="seedVer"></div>','<div id="ver">v0.74</div>')
sub(r'<div id="vsResults"></div>','<div id="vsResults"></div>\n    <div id="lists"><button id="risingBtn">▲ Rising now</button><button id="pdBtn">Public domain</button></div>')
sub(r'(<div class="value" id="mCost"></div>)','<div class="value" id="mCost"></div>\n        <div class="scope">Assumes a non-exclusive license for 1 year in one small market, such as Israel</div>')
sub(r'(<div><dt>Star power ★</dt><dd id="mStar"></dd></div>)','<div><dt>Star power ★</dt><dd id="mStar"></dd></div>\n        <div id="mAwardsRow" style="grid-column:1/-1"><dt>Major awards</dt><dd id="mAwards"></dd></div>')
sub(r'<div id="costBox">','<div id="mUp"></div>\n      <div id="costBox">')
sub(r'\(which has no public API\)\.</div>','(which has no public API). Relevance compares the last week of Wikipedia readers with the usual level.</div>')
sub(r'<dt>Adjusted to 2026 \(3%/yr\)</dt>','<dt>In today\'s money (3%/yr)</dt>')
sub(r'(<div class="overlay" id="aboutOverlay">)','''<div class="overlay" id="risingOverlay">
  <div class="listBox" id="risingBox">
    <button class="xBtn" data-close aria-label="Close">✕ ESC</button>
    <h2 class="display">Rising now</h2>
    <p>When people suddenly read about someone, competition for their films is likely to grow. This is our estimate of what that does to a price, not market data. Each day the map compares the last week of Wikipedia readers with the usual level: twice the readers adds 30%, ten times the readers doubles the estimate.</p>
    <div id="risingList"></div>
    <p id="risingWhen"></p>
  </div>
</div>

<div class="overlay" id="pdOverlay">
  <div class="listBox">
    <button class="xBtn" data-close aria-label="Close">✕ ESC</button>
    <h2 class="display">Public domain</h2>
    <p>These films are free to show, copy and adapt in the United States: no license, no fee. The list grows every January 1. Other countries have their own rules, and a restoration, a new score or new subtitles can have rights of their own, so check each film before using it.</p>
    <div id="pdList"></div>
  </div>
</div>

<div class="overlay" id="aboutOverlay">''')
names=json.load(open('data/names.json'))
names={k:v.lstrip('/') for k,v in names.items() if k!='editor'}; names['relevance']='data/relevance.json'; names['awards']='data/awards.json'
app=open('app.js',encoding='utf8').read()
html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>MoneyBall Films</title>
<meta name="description" content="An interactive galaxy of 2,500+ films showing how affordable catalogue titles can ride the hype of the year's blockbusters." />
<meta name="theme-color" content="#080c14" />
<link rel="canonical" href="https://moneyballfilms.com/" />
<meta property="og:title" content="MoneyBall Films" />
<meta property="og:description" content="An interactive galaxy of 2,500+ films showing how affordable catalogue titles can ride the hype of the year's blockbusters." />
<meta property="og:url" content="https://moneyballfilms.com/" />
<meta property="og:type" content="website" />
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
