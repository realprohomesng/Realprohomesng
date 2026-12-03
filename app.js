import {listingPhotos} from './listing-photos.js';
import express from 'express';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {uploadPhoto,removePhoto} from './config/cloudinary.js';
import {mountAccounts} from './accounts.js';
import {sendNewsletterNotification} from './config/newsletter.js';
import {sendPasswordReset} from './config/password-reset.js';
import {sendContactNotification} from './config/contact-notification.js';
import {investmentPlans,reviewInvestment} from './config/smartinvest.js';
const root=resolve('public');
const clean=(v,n=250)=>typeof v==='string'?v.trim().slice(0,n):'';
const email=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const money=v=>Number.isSafeInteger(v)&&v>0&&v<=1000000000;
const now=()=>new Date().toISOString();
const same=(a,b)=>timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
function record({_id,cloudinary_id,photoIds,ownerId,...fields}){return {id:String(_id),...fields}}
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function decodePhoto(value){
 if(typeof value!=='string')fail('Choose a property photo');
 const match=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!match)fail('Choose a JPG, PNG or WebP photo');
 const bytes=Buffer.from(match[2],'base64'),mime=match[1];
 if(bytes.length<12||bytes.length>5*1024*1024)fail('Photo must be no larger than 5 MB');
 const good=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217:mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!good)fail('Invalid image file');return bytes;
}
async function flw(path,options={}){
 if(!process.env.FLW_SECRET_KEY)fail('Payments are not configured. Contact RealProHomesNG.',503);
 const response=await fetch('https://api.flutterwave.com/v3/'+path,{...options,headers:{Authorization:'Bearer '+process.env.FLW_SECRET_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok||data.status!=='success')fail('Flutterwave could not complete the request. Try again later.',502);return data.data;
}
export function createApp(db,{upload=uploadPhoto,remove=removePhoto,paymentProvider=flw,notifyNewsletter=sendNewsletterNotification,notifyContact=sendContactNotification,resetEmail=sendPasswordReset}={}){
 const app=express(),properties=db.collection('properties'),inquiries=db.collection('inquiries'),invoices=db.collection('invoices');
 const {uploadPhotos,removePhotos}=listingPhotos(upload,remove,decodePhoto,fail);
 const sessions=new Map(),attempts=new Map(),base=new URL(process.env.PUBLIC_BASE_URL||'http://localhost:3000'),secure=base.protocol==='https:';
 app.disable('x-powered-by');
 app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});next()});

 const allowedOrigins = new Set([
    base.origin,
    'https://www.realprohomesng.com',
    'https://realprohomesng.com'
]);

app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    if (
        !['GET', 'HEAD'].includes(req.method) &&
        !allowedOrigins.has(req.headers.origin)
    ) {
        return res.status(403).json({
            error: 'Invalid request origin'
        });
    }

    next();
});
 function token(req){const t=(req.headers.cookie||'').match(/(?:^|;\s*)rph_session=([a-f0-9]+)/)?.[1];return t&&sessions.get(t)>Date.now()?t:null}
 function requireAdmin(req,res,next){if(!token(req))return res.status(401).json({error:'Sign in required'});next()}
 function limit(req,key,max=20){const k=key+req.socket.remoteAddress,a=attempts.get(k)||{count:0,until:0};if(a.until<Date.now()){a.count=0;a.until=Date.now()+600000}if(++a.count>max)fail('Please try again later',429);attempts.set(k,a)}
 const json=express.json({limit:'30kb'}),photoJson=express.json({limit:'136mb'});
 const data=req=>{if(!req.is('application/json')||!req.body||typeof req.body!=='object'||Array.isArray(req.body))fail('JSON required',415);return req.body};
 const list=async collection=>(await collection.find({}).sort({created:-1}).toArray()).map(record);
 app.get('/api/health',async(req,res)=>{await db.command({ping:1});res.json({ok:true})});
 // Public, server-rendered property card for WhatsApp link previews.
 app.get('/property-share/:id',async(req,res)=>{
  const p=await properties.findOne({_id:clean(req.params.id)});
  if(!p)return res.status(404).send('Property not found');
  let photo;try{photo=new URL(p.image,base);if(!['https:','http:'].includes(photo.protocol))throw Error()}catch{return res.status(404).send('Property photo unavailable')}
  const title=escapeHtml(p.title),description=escapeHtml(`${p.location} · ${new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(p.price)}`),image=escapeHtml(photo.href),url=escapeHtml(new URL('/property-share/'+encodeURIComponent(p._id),base).href);
  res.set('Cache-Control','public, max-age=300').type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | RealProHomesNG</title><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:image" content="${image}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="RealProHomesNG"><link rel="icon" href="/Images/favicon.png"><link rel="stylesheet" href="/modern.css"></head><body><header class="rph-top"><a href="/"><img src="/Images/realpro-brand.png" alt="Realprohomesng"></a><a href="/property-listing.html">Browse properties</a></header><main class="rph-wrap"><div id="property-detail" data-id="${escapeHtml(p._id)}"></div></main><script src="/js/site.js" defer></script></body></html>`);
 });
 app.post('/api/login',json,async(req,res)=>{
  limit(req,'login',8);const b=data(req),password=process.env.ADMIN_PASSWORD||'';
  if(password.length<12||!process.env.ADMIN_EMAIL)fail('Administrator setup required',503);
  if(!same(clean(b.email).toLowerCase(),process.env.ADMIN_EMAIL.toLowerCase())||!same(typeof b.password==='string'?b.password:'',password))fail('Invalid credentials',401);
  const t=randomBytes(32).toString('hex');sessions.set(t,Date.now()+8*3600000);
  res.cookie('rph_session',t,{httpOnly:true,sameSite:'strict',secure,maxAge:28800000,path:'/'}).json({ok:true});
 });
 app.post('/api/logout',json,(req,res)=>{sessions.delete(token(req));res.clearCookie('rph_session',{httpOnly:true,sameSite:'strict',secure,path:'/'}).json({ok:true})});
 const lagosDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Lagos'}).format(new Date());
 const publicProperty=({viewDay,dayViews,premiumUntil,...p})=>{
  const configured=String(process.env.COMPANY_WHATSAPP_NUMBER||'').trim().replace(/^\+/,'');
  const whatsapp=/^[1-9][0-9]{7,14}$/.test(configured)?configured:'2348149113567';
  return {...p,whatsapp,watermarked:(p.images||[p.image]).filter(url=>typeof url==='string'&&/l_realprohomesng:watermarks:company-white-v[12]/.test(url)),todayViews:viewDay===lagosDay()?dayViews:0,premium:p.gold===true||Date.parse(premiumUntil)>Date.now()};
 };
 app.get('/api/property/:id',async(req,res)=>{
  const p=await properties.findOne({_id:clean(req.params.id)});
  if(!p)fail('Property not found',404);
  res.json(publicProperty(record(p)));
 });
 app.post('/api/property/:id/:action',json,async(req,res)=>{
  const id=clean(req.params.id),action=req.params.action,b=data(req);
  if(!['view','like','report'].includes(action))fail('Unknown action',404);
  limit(req,'listing-'+action+id,action==='report'?5:60);
  if(action==='report'){
   const message=clean(b.message,1000),p=await properties.findOne({_id:id});
   if(!p)fail('Property not found',404);
   if(!message)fail('Describe the issue.');
   await inquiries.insertOne({_id:randomUUID(),kind:'listing-report',name:'Website visitor',email:'',phone:'',message:p.title+' ('+id+'): '+message,status:'new',created:now()});
   return res.json({ok:true});
  }
  const day=lagosDay();
  const increment=field=>({$add:[{$ifNull:['$'+field,0]},1]});
  const update=action==='like'?{$inc:{likes:1}}:[{$set:{views:increment('views'),viewDay:day,dayViews:{$cond:[{$eq:['$viewDay',day]},increment('dayViews'),1]}}}];
  const p=await properties.findOneAndUpdate({_id:id},update,{returnDocument:'after'});
  if(!p)fail('Property not found',404);
  res.json({views:p.views||0,todayViews:p.viewDay===day?p.dayViews:0,likes:p.likes||0});
 });
 app.get('/api/properties',async(req,res)=>{
  // Preserve the existing unpaginated response for other clients.
  if(req.query.page===undefined)return res.json((await list(properties)).map(publicProperty));
  const pageSize=9,total=await properties.countDocuments({});
  const totalPages=Math.max(1,Math.ceil(total/pageSize)),requested=Number(req.query.page);
  const page=Math.min(totalPages,Number.isSafeInteger(requested)&&requested>0?requested:1);
  const items=(await properties.aggregate([
   {$set:{listingPriority:{$cond:[{$eq:['$gold',true]},39,{$cond:[{$gt:['$premiumUntil',now()]},{$ifNull:['$visibility',1]},1]}]}}},
   {$sort:{listingPriority:-1,created:-1,_id:-1}},
   {$skip:(page-1)*pageSize},{$limit:pageSize},{$unset:'listingPriority'}
  ]).toArray()).map(record).map(publicProperty);
  res.json({items,page,pageSize,total,totalPages});
 });
 async function notifySignup(signup){
  let result;try{result=await (signup.kind==='contact'?notifyContact(signup):notifyNewsletter(signup))}catch{result={status:'failed'}}
  await inquiries.updateOne({_id:signup._id},{$set:{notificationStatus:result.status,notificationId:result.id||null,notificationAttempt:now()}});
  return result.status;
 }
 app.post('/api/inquiry',json,async(req,res)=>{
  limit(req,'inquiry');const b=data(req),kind=clean(b.kind,30),name=clean(b.name),mail=clean(b.email),phone=clean(b.phone),message=clean(b.message,3000);
  if(!['contact','inspection','newsletter','interest','application'].includes(kind)||!email(mail)||(!name&&kind!=='newsletter'))fail('Enter valid contact details');
  if(kind==='newsletter'){
   const address=mail.toLowerCase(),id='newsletter-'+createHash('sha256').update(address).digest('hex');
   const signup={_id:id,kind,email:address,name:'',phone:'',message:'Newsletter signup',created:now(),status:'new',notificationStatus:'pending'};
   try{await inquiries.insertOne(signup)}catch(e){if(e.code===11000)return res.json({ok:true});throw e}
   await notifySignup(signup);return res.status(201).json({ok:true});
  }
  if(kind==='contact'&&!message)fail('Enter your message');
  const position=kind==='application'?clean(b.position):'';
  if(kind==='application'&&(!position||!message))fail('Enter the position and your application message');
  const inquiry={_id:randomUUID(),kind,name,email:mail,phone,message:kind==='application'?'Position: '+position+'\n'+message.slice(0,2600):message,created:now(),status:'new',...(kind==='application'?{position}:{}),...(kind==='contact'?{notificationStatus:'pending'}:{})};await inquiries.insertOne(inquiry);if(kind==='contact')await notifySignup(inquiry);res.status(201).json({ok:true});
 });
 app.get('/api/smartinvest/plans',(req,res)=>res.json(investmentPlans));
 app.post('/api/smartinvest/review',json,(req,res)=>{limit(req,'investment-review',30);const review=reviewInvestment(data(req));if(!review)fail('Choose a valid plan, amount at or above the plan minimum, and duration of 1–60 months.');res.json(review)});
 app.post('/api/smartinvest/checkout',json,async(req,res)=>{
  limit(req,'investment-checkout',10);
  if(!process.env.FLW_SECRET_KEY)fail('SmartInvest checkout is currently unavailable.',503);
  const input=data(req),selection=reviewInvestment(input),name=clean(input.name),address=clean(input.email).toLowerCase();
  if(!selection||!name||!email(address))fail('Enter a valid investment selection, name and email.');
  const id=randomUUID();
  const purpose='SmartInvest '+selection.plan+' · '+selection.months+' month'+(selection.months===1?'':'s');
  await invoices.insertOne({_id:id,kind:'smartinvest',plan:input.plan,months:selection.months,
   purpose,name,email:address,amount:selection.amount,status:'unpaid',ref:null,created:now()});
  res.status(201).json({id});
 });
 app.get('/api/invoice',async(req,res)=>{
  const i=await invoices.findOne({_id:clean(req.query.id)},{projection:{_id:0,purpose:1,amount:1,status:1}});if(!i)fail('Invoice not found',404);res.json(i);
 });
 async function verify(i){
  if(i.status==='paid'||!i.ref)return i.status;
  const result=await flw('transactions/verify_by_reference?tx_ref='+encodeURIComponent(i.ref));
  if(result.status==='successful'&&result.tx_ref===i.ref&&result.currency==='NGN'&&Number(result.amount)===i.amount&&result.id){
   await invoices.updateOne({_id:i._id,status:{$ne:'paid'},ref:i.ref},{$set:{status:'paid',transaction_id:String(result.id)}});return 'paid';
  }return i.status;
 }
 app.post('/api/pay',json,async(req,res)=>{
  limit(req,'pay');const b=data(req),i=await invoices.findOne({_id:clean(b.id)});if(!i)fail('Invoice not found',404);
  if(!process.env.FLW_SECRET_KEY)fail('Payments are not configured. Contact RealProHomesNG.',503);
  if(i.status==='paid')fail('Invoice already paid');if(i.ref)fail('Checkout already initiated. Use Check payment or contact our office to reconcile.',409);
  const ref='RPH-'+randomUUID();
  const claimed=await invoices.updateOne({_id:i._id,status:'unpaid',ref:null},{$set:{ref}});
  if(!claimed.modifiedCount)fail('Checkout already initiated',409);
  const result=await flw('payments',{method:'POST',body:JSON.stringify({tx_ref:ref,amount:i.amount,currency:'NGN',redirect_url:new URL('/pay.html?id='+i._id,base).href,customer:{email:i.email,name:i.name},...(i.kind==='smartinvest'?{payment_options:'card'}:{}),customizations:{title:'RealProHomesNG',description:i.purpose}})});
  const link=new URL(result.link);if(link.protocol!=='https:'||!['checkout.flutterwave.com','flutterwave.com'].includes(link.hostname))fail('Invalid checkout response',502);
  res.json({link:link.href});
 });
 app.post('/api/check-payment',json,async(req,res)=>{limit(req,'verify');const i=await invoices.findOne({_id:clean(data(req).id)});if(!i)fail('Invoice not found',404);res.json({status:await verify(i)})});
 app.use('/api/admin',requireAdmin);
 mountAccounts(app,db,{json,photoJson,data,clean,email,money,now,fail,limit,base,secure,uploadPhotos,removePhotos,flw:paymentProvider,record,resetEmail});
 app.get('/api/admin/dashboard',async(req,res)=>{const [p,q,i]=await Promise.all([list(properties),list(inquiries),list(invoices)]);res.json({properties:p,inquiries:q,invoices:i})});
 app.get('/api/admin/inquiries',async(req,res)=>res.json(await list(inquiries)));
 app.post('/api/admin/property',photoJson,async(req,res)=>{
  const b=data(req),title=clean(b.title),location=clean(b.location),price=Number(b.price),status=clean(b.status),description=clean(b.description,3000);
  if(!title||!location||!money(price)||!['For Sale','For Rent','Sold','Available','Reserved'].includes(status))fail('Check the property title, location, price and status');
  const requested=clean(b.id),previous=requested?await properties.findOne({_id:requested}):null;if(requested&&!previous)fail('Property not found',404);
  const id=previous?._id||randomUUID(),existingImage=previous?.image||clean(b.image,500);
  if(!b.photo&&!b.photos?.length&&!previous&&(!/^Images\/[^/]+\.(jpeg|jpg|png|webp|jfif)$/i.test(existingImage)||!existsSync(resolve(root,existingImage))))fail('Choose a property photo');
  const uploaded=await uploadPhotos(b);
  const fields={title,location,price,status,description,image:existingImage,...uploaded,updated:now()};
  try{if(previous){const result=await properties.updateOne({_id:id,updated:previous.updated??{$exists:false}},{$set:fields});if(!result.matchedCount)fail('Listing changed. Refresh and try again.',409)}else await properties.insertOne({_id:id,...fields,created:now()})}
  catch(e){if(uploaded)await removePhotos(uploaded);throw e}
  if(uploaded)await removePhotos(previous);res.json({ok:true,id});
 });
 app.delete('/api/admin/property',json,async(req,res)=>{const removed=await properties.findOneAndDelete({_id:clean(data(req).id)});await removePhotos(removed);res.json({ok:true})});
 app.post('/api/admin/inquiry',json,async(req,res)=>{await inquiries.updateOne({_id:clean(data(req).id)},{$set:{status:'reviewed'}});res.json({ok:true})});
 app.post('/api/admin/newsletter-notify',json,async(req,res)=>{limit(req,'newsletter-retry',20);const signup=await inquiries.findOne({_id:clean(data(req).id),kind:'newsletter'});if(!signup)fail('Newsletter signup not found',404);if(signup.notificationStatus==='sent')return res.json({status:'sent'});res.json({status:await notifySignup(signup)})});
 app.post('/api/admin/contact-notify',json,async(req,res)=>{limit(req,'contact-retry',20);const inquiry=await inquiries.findOne({_id:clean(data(req).id),kind:'contact'});if(!inquiry)fail('Contact enquiry not found',404);if(inquiry.notificationStatus==='sent')return res.json({status:'sent'});res.json({status:await notifySignup(inquiry)})});
 app.post('/api/admin/invoice',json,async(req,res)=>{
  const b=data(req),name=clean(b.name),mail=clean(b.email),purpose=clean(b.purpose),amount=Number(b.amount);
  if(!name||!email(mail)||!purpose||!money(amount))fail('Enter a valid invoice');
  const id=randomUUID();await invoices.insertOne({_id:id,name,email:mail,purpose,amount,status:'unpaid',ref:null,transaction_id:null,created:now()});res.status(201).json({id});
 });
 app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
 app.use(express.static(root,{dotfiles:'ignore'}));
 app.use((req,res)=>res.status(404).send('Not found'));
 app.use((e,req,res,next)=>{if(res.headersSent)return next(e);const status=Number.isInteger(e.status)&&e.status>=400&&e.status<600?e.status:500;if(status>=500)console.error('Request failed',req.method,req.route?.path||'unmatched',status,e.name,e.code||'');res.status(status).json({error:e.publicMessage|| (status===413?'Request too large':status>=500&&status!==503?'Unexpected server error':e.type==='entity.parse.failed'?'Invalid JSON':e.message)})});
 return app;
}
