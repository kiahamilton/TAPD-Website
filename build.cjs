const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.join(__dirname, 'dist');
const origin = 'https://www.staytapdin.com';
fs.rmSync(dist, {recursive:true, force:true});
fs.mkdirSync(dist, {recursive:true});
for (const name of ['styles.css','app.js','assets','tapd-social-preview.jpg','tapd-social-preview-v2.jpg','google1b4f115fa1ea209a.html']) {
  fs.cpSync(path.join(__dirname,name),path.join(dist,name),{recursive:true});
}
// Render the actual page templates at build time, without requiring a browser.
const elements = new Map(), shadow = {innerHTML:''};
let credentials = '';
function element(selector) {
  if (!elements.has(selector)) elements.set(selector,{
    innerHTML:'',querySelector:element,querySelectorAll:()=>[],addEventListener(){},
    insertAdjacentHTML(where,html){if(selector==='footer')credentials=html;},
    attachShadow(){return shadow;}
  });
  return elements.get(selector);
}
const sandbox = vm.createContext({
  __TAPD_PRERENDER__:true, console,
  document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){}},
  window:{addEventListener(){}}, localStorage:{getItem:()=> '3',setItem(){}}
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),sandbox,{filename:'app.js'});
const pages = vm.runInContext('SEO_PAGES',sandbox);
const navHtml = element('#nav').innerHTML;
const template = fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  .replace('Please enable JavaScript to view the website.','Interactive features require JavaScript.')
  .replace(/href="#([a-z]+)"/g,(match,id)=>pages[id]?'href="'+pages[id][0]+'"':match)
  .replace(/(src="|href=")(assets\/|styles\.css"|app\.js")/g,'$1/$2');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const org = {'@type':'Organization','@id':origin+'/#organization',name:'Tactical Accuracy and Precision Defensive Training, LLC',alternateName:'TAP’D IN',url:origin+'/',logo:origin+'/assets/logos/shield-01.png',telephone:'+1-224-245-2765',email:'info@staytapdin.com',areaServed:[{'@type':'State',name:'Illinois'},{'@type':'City',name:'Chicago'}],sameAs:['https://www.facebook.com/STAY.TAPD.IN','https://www.instagram.com/stay_tapd_in','https://www.tiktok.com/@stay_tapd_in']};
const draftIds = new Set(['storageguide','familyguide','responsibilityguide']);
// Draft guides are excluded from sitemap and index until actual editorial approval.
const previewBuild = process.env.VERCEL_ENV === 'preview';
const person = {'@type':'Person','@id':origin+'/about-the-instructor#person',name:'Damon R. Jones',url:origin+'/about-the-instructor',jobTitle:'Owner & Chief Firearms Instructor',worksFor:{'@id':org['@id']}};
const website={'@type':'WebSite','@id':origin+'/#website',url:origin+'/',name:'TAP’D IN',publisher:{'@id':org['@id']}};
for (const [id,[route,title,description]] of Object.entries(pages)) {
  const canonical=origin+route;
  let content=vm.runInContext('routes['+JSON.stringify(id)+']()',sandbox);
  if(id==='about'){
    vm.runInContext('mountInstructor()',sandbox);
    content=content.replace('<div id="instructor-page"></div>','<div id="instructor-page"><template shadowrootmode="open">'+shadow.innerHTML+'</template></div>');
  }
  // The live schedule and seasonal offer retain their existing client-side expiry checks.
  const isDraft = draftIds.has(id);
  const webPage = {'@type':id==='knowledge'?'CollectionPage':id==='about'?'ProfilePage':'WebPage','@id':canonical+'#webpage',url:canonical,name:title,description,isPartOf:{'@id':website['@id']},about:{'@id':org['@id']}};
  const graph = [org,website,webPage];
  if(id==='about'){webPage.mainEntity={'@id':person['@id']};graph.push(person);}
  if(id==='knowledge' || isDraft){
    const crumbs=[{name:'Home',item:origin+'/'},{name:'Knowledge Center',item:origin+'/knowledge-center'}];
    if(isDraft)crumbs.push({name:vm.runInContext('knowledgeGuides.find(g=>g.id==='+JSON.stringify(id)+').topic',sandbox),item:canonical});
    const crumb={'@type':'BreadcrumbList','@id':canonical+'#breadcrumb',itemListElement:crumbs.map((v,i)=>({'@type':'ListItem',position:i+1,...v}))};
    webPage.breadcrumb={'@id':crumb['@id']};graph.push(crumb);
  }
  // Article authorship/review/date markup is intentionally withheld until the drafts are approved.
  const structured={'@context':'https://schema.org','@graph':graph};
  const pageNav=navHtml.replace('href="'+route+'"','href="'+route+'" aria-current="page"');
  const html=template
    .replace(/<title>[^<]*<\/title>/,'<title>'+esc(title)+'</title>')
    .replace(/(<meta name="description" content=")[^"]*(")/,(_,p,q)=>p+esc(description)+q)
    .replace(/(<meta property="og:title" content=")[^"]*(")/,(_,p,q)=>p+esc(title)+q)
    .replace(/(<meta property="og:description" content=")[^"]*(")/,(_,p,q)=>p+esc(description)+q)
    .replace(/(<meta property="og:url" content=")[^"]*(")/,(_,p,q)=>p+canonical+q)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/,(_,p,q)=>p+esc(title)+q)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/,(_,p,q)=>p+esc(description)+q)
    .replace('</head>',((isDraft||previewBuild)?'<meta name="robots" content="noindex, follow">\n':'')+'<link rel="canonical" href="'+canonical+'">\n<script type="application/ld+json">'+JSON.stringify(structured).replace(/</g,'\\u003c')+'</script>\n</head>')
    .replace('<nav class="nav" id="nav" aria-label="Main navigation"></nav>',()=>'<nav class="nav" id="nav" aria-label="Main navigation">'+pageNav+'</nav>')
    .replace('<main id="main" tabindex="-1" class="page"></main>',()=>'<main id="main" tabindex="-1" class="page">'+content+'</main>')
    .replace('<footer class="footer footer-v32">',()=>credentials+'<footer class="footer footer-v32">');
  if(!content||!html.includes('rel="canonical"')||!html.includes(content))throw Error('Render failed: '+id);
  const file=route==='/'?'index.html':route.slice(1)+'.html';
  fs.mkdirSync(path.dirname(path.join(dist,file)),{recursive:true});
  fs.writeFileSync(path.join(dist,file),html);
}
fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.entries(pages).filter(([id])=>!draftIds.has(id)).map(([, [route]])=>'  <url><loc>'+origin+route+'</loc></url>').join('\n')+'\n</urlset>\n');
fs.writeFileSync(path.join(dist,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
console.log('Prerendered '+Object.keys(pages).length+' pages; generated sitemap.xml and robots.txt.');

// Temporary viewport QA page, isolated to the dedicated test branch.
fs.writeFileSync(path.join(dist,'qa-viewport.html'),"<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>Phase 5 Responsive QA (test branch only)</title><style>body{margin:20px;font:15px Arial;background:#f3f4f6;color:#161719}table{border-collapse:collapse;background:white;width:100%}td,th{text-align:left;padding:6px;border:1px solid #ddd}button,select{font:inherit;padding:8px;margin:4px}iframe{border:1px solid #aaa;background:white}#frames{position:absolute;left:-10000px;top:0}#view{display:block;margin-top:12px} .pass{color:#18793c}.fail{color:#b91c1c}</style><h1>Phase 5 Responsive QA</h1><p>Test-only branch. Content and styles are identical to final preview; this page is not intended for production.</p><p id=\"status\">Waiting for tests</p><button id=\"run\">Run all viewport checks</button><label>Page <select id=\"route\"></select></label><label>Width <select id=\"width\"><option>390</option><option>320</option><option>768</option><option>1440</option></select></label><button id=\"show\">Show page</button><iframe id=\"view\" title=\"Website at selected viewport\" width=\"390\" height=\"844\"></iframe><table><thead><tr><th>Page</th><th>Width</th><th>Horizontal overflow</th><th>Heading/canonical</th><th>Interaction</th><th>Status</th></tr></thead><tbody id=\"results\"></tbody></table><div id=\"frames\"></div><script>\nconst routes=['/','/firearms-training','/illinois-foid-concealed-carry','/range-experiences','/private-events','/gallery','/uscca-resources','/firearm-safety','/frequently-asked-questions','/about-the-instructor','/contact','/knowledge-center','/knowledge-center/safe-storage','/knowledge-center/family-safety','/knowledge-center/responsible-ownership'];\nconst widths=[320,390,768,1440], q=s=>document.querySelector(s);routes.forEach(r=>q('#route').add(new Option(r,r)));q('#route').value='/knowledge-center';function show(){q('#view').width=q('#width').value;q('#view').src=q('#route').value}q('#show').onclick=show;show();\nasync function test(route,width){let f=document.createElement('iframe');f.width=width;f.height=844;f.title=route;let p=new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('Load timeout')),19000);f.onload=()=>{clearTimeout(t);resolve()};});f.src=route;q('#frames').append(f);try{await p;let d=f.contentDocument,w=f.contentWindow;await new Promise(r=>setTimeout(r,100));let overflow=d.documentElement.scrollWidth-d.documentElement.clientWidth;let headings=d.querySelectorAll('h1').length;let canonical=d.querySelectorAll('link[rel=canonical]').length;let interaction='—',ok=true;if(route==='/frequently-asked-questions'){let a=[...d.querySelectorAll('main details')];ok=a.length===14;for(let el of a){el.querySelector('summary').click();ok=ok&&el.open;el.querySelector('summary').click();ok=ok&&!el.open}interaction='14 accordion items '+(ok?'OK':'FAIL')}if(route==='/'){let b=width<1000?d.querySelector('.menu'):d.querySelector('.nav-trigger');b.click();ok=b.getAttribute('aria-expanded')==='true';b.click();ok=ok&&b.getAttribute('aria-expanded')==='false';interaction='Navigation '+(ok?'OK':'FAIL')}if(route==='/firearms-training'){let b=d.querySelector('#found-toggle'),info=d.querySelector('#found-info');b.click();ok=!info.hidden;b.click();ok=ok&&info.hidden;interaction='Program accordion '+(ok?'OK':'FAIL')}if(route==='/contact'){let form=d.querySelector('#contact-form');ok=!!form&&!form.checkValidity()&&form.querySelectorAll('[required]').length>=4;interaction='Required field validation '+(ok?'OK':'FAIL')}if(route==='/firearm-safety'){let cards=[...d.querySelectorAll('main .resource-card')];ok=cards.length===4&&cards.every(c=>c.querySelector('a.resource-link')?.href.startsWith('https://'))&&!!d.querySelector('main a[href=\"/about-the-instructor\"]')&&!!d.querySelector('main a[href=\"/uscca-resources\"]');interaction='4 safety cards and cross-links '+(ok?'OK':'FAIL')}if(route==='/uscca-resources'){ok=!!d.querySelector('main a[href=\"/firearm-safety\"]');interaction='Independent safety reference '+(ok?'OK':'FAIL')}if(route==='/about-the-instructor'){let shadow=d.querySelector('#instructor-page')?.shadowRoot;ok=!!shadow&&shadow.textContent.includes('Certified since March 2023')&&!!shadow.querySelector('a[href=\"/firearm-safety\"]')&&!!shadow.querySelector('a[href*=\"usconcealedcarry.com/firearms-training/instructors\"]');interaction='Instructor credentials and safety link '+(ok?'OK':'FAIL')}if(route==='/knowledge-center'){let cards=[...d.querySelectorAll('.kc-guide')],links=cards.map(c=>c.querySelector('a.resource-link'));ok=cards.length===3&&links.every(l=>l&&l.href.includes('/knowledge-center/')&&l.getAttribute('aria-label'))&&d.querySelectorAll('.kc-topic').length===3&&!!d.querySelector('.kc-hero .eyebrow')&&!!d.querySelector('.kc-uscca a[href=\"/uscca-resources\"]')&&d.querySelector('.kc-uscca').nextElementSibling?.id==='educational-guides';interaction='USCCA priority, 3 guide cards and topics '+(ok?'OK':'FAIL')+' | hero '+Math.round(d.querySelector('.kc-hero').getBoundingClientRect().height)+'px'}if(route.startsWith('/knowledge-center/')){ok=!!d.querySelector('.kc-draft')&&d.querySelectorAll('.kc-sources a').length>=2&&d.querySelectorAll('.kc-related a').length===4;if(route.endsWith('responsible-ownership'))ok=ok&&d.querySelectorAll('.kc-copy>section ul li').length===5;interaction='Draft, references, related guides '+(ok?'OK':'FAIL')}let themed=d.querySelector('main > .page-intro[data-hero-theme]');if(themed){let value=themed.getAttribute('data-hero-theme'),h1=themed.getBoundingClientRect().height,paint=w.getComputedStyle(themed).backgroundImage;themed.removeAttribute('data-hero-theme');let h0=themed.getBoundingClientRect().height;themed.setAttribute('data-hero-theme',value);let img=paint.match(/url\\(\\\"?([^\\\"\\)]+)\\\"?\\)/);let loaded=false;if(img){loaded=await new Promise(resolve=>{let im=new w.Image();im.onload=()=>resolve(!!im.naturalWidth);im.onerror=()=>resolve(false);im.src=img[1];setTimeout(()=>resolve(false),5000)})}ok=ok&&Math.abs(h1-h0)<0.01&&loaded;interaction+=' | hero '+Math.round(h1)+'px vs '+Math.round(h0)+'px; art '+(loaded?'OK':'FAIL')}if(route==='/'){ok=ok&&!d.querySelector('[data-hero-theme]');interaction+=' | homepage unaffected'}let bad=[...d.images].filter(im=>im.getAttribute('src')&&im.complete&&!im.naturalWidth);let pass=overflow<=1&&headings===1&&canonical===1&&ok&&!bad.length;return [route,width,overflow,headings+'/'+canonical,interaction+(bad.length?' | broken images '+bad.length:''),pass?'PASS':'FAIL']}catch(e){return [route,width,'—','—',e.message,'FAIL']}finally{f.remove()}}\nq('#run').onclick=async()=>{q('#run').disabled=true;q('#results').replaceChildren();let jobs=widths.flatMap(w=>routes.map(r=>[r,w])),done=0,passed=0;async function worker(){while(jobs.length){let [route,width]=jobs.shift(),a=await test(route,width);let tr=document.createElement('tr');a.forEach((x,i)=>{let td=document.createElement('td');td.textContent=x;if(i===5)td.className=x==='PASS'?'pass':'fail';tr.append(td)});q('#results').append(tr);done++;passed+=a[5]==='PASS';q('#status').textContent=done+'/60 completed · '+passed+' passed'}}await Promise.all([worker(),worker(),worker(),worker()]);q('#run').disabled=false;q('#status').textContent='Complete: '+passed+'/60 passed.'};\n</script></html>");
