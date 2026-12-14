const { createHash } = require('node:crypto');
const allowedInterests = new Set([
 'TAP’D Foundations Program (Beginners)',
 'Illinois CCL initial training','Illinois CCL renewal training',
 'Developing a personal and home protection plan','Defensive shooting fundamentals',
 'Basic handgun cleaning and maintenance','Private basic shooting lessons',
 'Self-defense firearms basics','The legal use of force refresher',
 'Violent encounters and the aftermath','FOID card assistance',
 'Private group or recreational experience','Other / not sure yet'
]);
module.exports = async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({success:false});}
 const origin=req.headers.origin;
 const allowed=new Set(['https://staytapdin.com','https://www.staytapdin.com']);
 if(process.env.VERCEL_URL)allowed.add('https://'+process.env.VERCEL_URL);
 if(process.env.VERCEL_BRANCH_URL)allowed.add('https://'+process.env.VERCEL_BRANCH_URL);
 if(process.env.VERCEL_PROJECT_PRODUCTION_URL)allowed.add('https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL);
 if(!origin||!allowed.has(origin))return res.status(403).json({success:false});
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({success:false});
 let body=req.body;
 if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({success:false});}}
 if(!body||typeof body!=='object'||Array.isArray(body)||JSON.stringify(body).length>12000)return res.status(400).json({success:false});
 const field=(key,max)=>typeof body[key]==='string'&&body[key].length<=max?body[key].trim():null;
 if(body._honey)return res.status(400).json({success:false});
 const name=field('name',120),email=field('email',254),phone=field('phone',40),interest=field('Training interest',200),message=field('message',4000);
 if(!name||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)||!phone||phone.replace(/\D/g,'').length<7||!allowedInterests.has(interest)||message===null)return res.status(400).json({success:false});
 const key=process.env.RESEND_API_KEY;
 const from=process.env.RESEND_FROM_EMAIL||'TAPD Website <inquiries@mail.staytapdin.com>';
 if(!key){console.error('Contact email provider not configured');return res.status(503).json({success:false});}
 const content={from,to:['info@staytapdin.com'],reply_to:email,subject:'New TAP’D website inquiry',text:['New TAP’D website inquiry','', 'Name: '+name,'Email: '+email,'Phone: '+phone,'Interest: '+interest,'','Message:',message||'(No message provided)'].join('\n')};
 const hash=createHash('sha256').update(JSON.stringify(content)).digest('hex');
 try{
  const upstream=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'tapd-contact-'+hash},body:JSON.stringify(content),signal:AbortSignal.timeout(12000)});
  const result=await upstream.json();
  if(!upstream.ok||typeof result.id!=='string'){console.error('Contact email rejected',upstream.status,typeof result.name==='string'?result.name:'unknown');return res.status(502).json({success:false});}
  console.info('Contact email accepted',result.id);
  return res.status(200).json({success:true});
 }catch{console.error('Contact email request failed');return res.status(502).json({success:false});}
};
