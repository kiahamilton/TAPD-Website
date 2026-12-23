/* TAP'D IN: privacy-first measurement. Preview mode never contacts Google. */
(() => {
  'use strict';
  const mode = document.querySelector('meta[name="tapd-analytics-mode"]')?.content;
  const preview = mode === 'preview';
  const live = mode === 'live' && location.hostname === 'www.staytapdin.com';
  if (!preview && !live) return;
  const measurement = 'G-7GXTQBT20C';
  const key = 'tapd_analytics_consent_v1_' + mode;
  const allowed = new Set(['page_view','contact_success','resource_visit']);
  const routes = new Set(['/', '/firearms-training','/illinois-foid-concealed-carry','/range-experiences','/private-events','/gallery','/privacy-policy','/knowledge-center','/knowledge-center/safe-storage','/knowledge-center/family-safety','/knowledge-center/responsible-ownership','/uscca-resources','/firearm-safety','/frequently-asked-questions','/about-the-instructor','/contact']);
  const page = routes.has(location.pathname.replace(/\/$/,'') || '/') ? (location.pathname.replace(/\/$/,'') || '/') : '/';
  let choice = null, loaded = false, logged = [], openedFromSettings = false;
  // Avoid collecting arbitrary URL parameters or fragments even if a tag defaults to the browser URL.
  const cleanUrl = !location.search && !location.hash;
  try { choice = localStorage.getItem(key); } catch {}
  if (choice !== 'allow' && choice !== 'decline') choice = null;
  const origin = 'https://www.staytapdin.com';
  function referral() {
    try {
      const host = new URL(document.referrer).hostname.toLowerCase();
      if (host === 'usconcealedcarry.com' || host.endsWith('.usconcealedcarry.com') || host === 'uscca.co') return 'https://www.usconcealedcarry.com/';
      if (host === 'google.com' || host === 'www.google.com') return 'https://www.google.com/';
      if (host === 'www.bing.com' || host === 'bing.com') return 'https://www.bing.com/';
    } catch {}
    return '';
  }
  function loadTag() {
    if (!live || !cleanUrl || choice !== 'allow' || loaded) return;
    loaded = true;
    window['ga-disable-' + measurement] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    window.gtag('js', new Date());
    window.gtag('set',{page_location:origin+page,page_referrer:referral(),page_title:document.title});
    window.gtag('config',measurement,{send_page_view:true,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:7776000,cookie_update:false,page_location:origin+page,page_referrer:referral(),page_title:document.title});
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id='+measurement;
    document.head.appendChild(script);
  }
  function record(name) {
    if(choice !== 'allow' || !allowed.has(name)) return;
    const params = {page_location:origin+page,page_referrer:referral(),page_title:'TAP’D IN'};
    if (preview) {
      logged.push({name,...params});
      console.info('[TAPD analytics preview]', name, params);
      updateReport();
      return;
    }
    // The Google tag sends one standard page_view on initialization. Do not emit a duplicate manual view.
    if (!cleanUrl) return;
    loadTag();
    if(name !== 'page_view') window.gtag?.('event',name,params);
  }
  function clearCookies() {
    for (const item of document.cookie.split(';')) {
      const name = item.trim().split('=')[0];
      if (!/^_ga(?:_|$)/.test(name)) continue;
      for (const domain of ['', '; domain='+location.hostname, '; domain=.staytapdin.com']) document.cookie=name+'=; Max-Age=0; path=/'+domain+'; SameSite=Lax; Secure';
    }
  }
  const style = document.createElement('style');
  style.textContent = '#tapd-privacy-panel{position:fixed;z-index:10000;right:20px;bottom:20px;width:min(420px,calc(100% - 40px));max-height:calc(100dvh - 40px);overflow:auto;box-sizing:border-box;background:#fff;color:#161719;border:1px solid #d5d5d5;border-radius:12px;padding:20px;box-shadow:0 8px 30px #0003;font:inherit}#tapd-privacy-panel[hidden]{display:none!important}#tapd-privacy-panel h2{font-size:1.25rem;margin:0 0 8px}#tapd-privacy-panel p{font-size:.9rem;line-height:1.5;margin:0 0 12px}#tapd-privacy-panel .tapd-choices{display:flex;gap:10px;flex-wrap:wrap}#tapd-privacy-panel button{flex:1;min-height:44px;padding:8px 12px;cursor:pointer;font:inherit;font-weight:600;border:2px solid #161719;border-radius:5px;background:white;color:#161719}#tapd-privacy-panel button:focus-visible,.tapd-settings:focus-visible{outline:3px solid #b8202e;outline-offset:3px}#tapd-privacy-panel a{color:#a51d2d;text-decoration:underline}#tapd-privacy-panel .tapd-preview{font-size:.78rem;color:#444;border-top:1px solid #ddd;margin-top:14px;padding-top:10px;overflow-wrap:anywhere}.tapd-settings{font:inherit;color:inherit;text-decoration:underline;background:none;border:0;padding:0;cursor:pointer;text-align:left;align-self:flex-start}';
  document.head.appendChild(style);
  const panel = document.createElement('section');
  panel.id='tapd-privacy-panel'; panel.setAttribute('aria-labelledby','tapd-privacy-title');panel.hidden=true;
  panel.innerHTML='<h2 id="tapd-privacy-title">Your privacy choices</h2><p>Help us understand how our website is used by allowing optional analytics. You can decline and still use every feature. <a href="/privacy-policy">Privacy Policy</a>.</p><p id="tapd-choice-status" role="status"></p><div class="tapd-choices"><button type="button" data-choice="decline">Decline analytics</button><button type="button" data-choice="allow">Allow analytics</button></div>'+ (preview?'<p class="tapd-preview" id="tapd-test-results" aria-live="polite"></p>':'');
  document.body.appendChild(panel);
  function updateReport() {
    const status = panel.querySelector('#tapd-choice-status');
    status.textContent = choice==='allow'?'Analytics allowed.':choice==='decline'?'Analytics declined.':'No choice selected.';
    const test = panel.querySelector('#tapd-test-results');
    if(test) test.textContent='Preview only — no data sent to Google. Events on this page: '+(logged.map(x=>x.name).join(', ')||'none')+'.';
  }
  const settings = document.createElement('button');settings.type='button';settings.className='tapd-settings';settings.textContent='Privacy settings';
  const link = document.querySelector('footer a[href="/privacy-policy"]');
  link?.insertAdjacentElement('afterend',settings);
  settings.addEventListener('click',()=>{panel.hidden=!panel.hidden;openedFromSettings=!panel.hidden;updateReport();if(!panel.hidden)panel.querySelector('button').focus();});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;if(openedFromSettings)settings.focus({preventScroll:true});}});
  for(const button of panel.querySelectorAll('button[data-choice]')) button.addEventListener('click',()=>{
    const previous=choice;choice=button.dataset.choice;
    try{localStorage.setItem(key,choice);}catch{}
    if(choice==='decline'){
      logged=[];
      if(live){window['ga-disable-'+measurement]=true;clearCookies();if(loaded)location.reload();}
    } else if(previous!=='allow'){record('page_view');}
    updateReport();panel.hidden=true;if(openedFromSettings)settings.focus({preventScroll:true});openedFromSettings=false;
  });
  document.addEventListener('click',e=>{
    const link=e.target.closest?.('a.resource-link');
    if(link && link.hostname && link.hostname!==location.hostname) record('resource_visit');
  });
  window.tapdAnalytics=Object.freeze({record});
  updateReport();
  if(!choice)panel.hidden=false;
  if(choice==='allow')record('page_view');
})();
