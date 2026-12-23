const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.join(__dirname, 'dist');
const origin = 'https://www.staytapdin.com';
// Phase 6.3: live measurement on approved production builds only; previews remain simulated.
const analyticsMode = process.env.VERCEL_ENV === 'production' ? 'live' : process.env.VERCEL_ENV === 'preview' ? 'preview' : 'off';
fs.rmSync(dist, {recursive:true, force:true});
fs.mkdirSync(dist, {recursive:true});
for (const name of ['styles.css','app.js','analytics.js','assets','tapd-social-preview.jpg','tapd-social-preview-v2.jpg','google1b4f115fa1ea209a.html']) {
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
  __TAPD_PRERENDER__:true, __TAPD_ANALYTICS_MODE__:analyticsMode, console,
  document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){}},
  window:{addEventListener(){}}, localStorage:{getItem:()=> '3',setItem(){}}
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),sandbox,{filename:'app.js'});
const pages = vm.runInContext('SEO_PAGES',sandbox);
const navHtml = element('#nav').innerHTML;
const template = fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  .replace('</head>', '<meta name="tapd-analytics-mode" content="'+analyticsMode+'">\n</head>')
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
if (analyticsMode==='preview') fs.copyFileSync(path.join(__dirname,'qa-consent.html'),path.join(dist,'qa-consent.html'));
console.log('Prerendered '+Object.keys(pages).length+' pages; generated sitemap.xml and robots.txt.');
