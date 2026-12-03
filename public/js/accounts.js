(()=>{
const registration=document.querySelector('#account-registration');
if(registration){const msg=document.querySelector('#error-msg'),pw=registration.elements.password;document.querySelector('#show-password').onclick=e=>{pw.type=pw.type==='password'?'text':'password';e.target.textContent=pw.type==='password'?'Show password':'Hide password'};formSubmit(registration,async d=>{try{await api('account/register',d);location.href='agent-dashboard.html'}catch(e){showMessage(msg,e.message,true)}});return}
const dashboard=document.querySelector('#agent-dashboard');if(!dashboard)return;
const login=document.querySelector('#agent-login'),notice=document.querySelector('#agent-notice'),logout=document.querySelector('#agent-logout'),form=document.querySelector('#agent-property'),publish=document.querySelector('#agent-publish');
const labels={staff:'RealProHomesNG agent',landlord:'Landlord',company:'Real estate company',independent:'Independent agent'};let current;
function button(label,action){const b=el('button',label,'rph-button secondary');b.type='button';b.onclick=async()=>{b.disabled=true;try{await action()}catch(e){showMessage(notice,e.message,true)}finally{b.disabled=false}};return b}
function reset(){form.reset();form.elements.id.value='';form.elements.photoFile.required=true;document.querySelector('#agent-form-title').textContent='Post a property';publish.textContent='Publish property';syncForm()}
function syncForm(){if(!current)return;const a=current.account;publish.disabled=(a.role==='staff'&&!a.approved)||(!form.elements.id.value&&a.limit!==null&&current.properties.length>=a.limit)}
async function refresh(){current=await api('agent/dashboard');const {account:a,properties,premium}=current;login.hidden=true;dashboard.hidden=false;logout.hidden=false;document.querySelector('#agent-name').textContent='Welcome, '+a.name;document.querySelector('#agent-role').textContent=labels[a.role];const metrics=document.querySelector('#agent-metrics');metrics.replaceChildren();for(const [label,value] of [['Properties posted',properties.length],['Available',properties.filter(x=>['Available','For Sale','For Rent'].includes(x.status)).length],['Listing limit',a.unlimited?'Unlimited':a.limit]]){const c=el('div',undefined,'rph-card');c.append(el('p',label),el('h2',String(value)));metrics.append(c)}
const title=document.querySelector('#plan-title'),desc=document.querySelector('#plan-description'),actions=document.querySelector('#plan-actions');
actions.replaceChildren();
if(a.premium)document.querySelector('#agent-name').append(el('span','  👑','rph-crown'));
if(a.role==='staff'){
 title.textContent=a.approved?'Company agent access':'Awaiting staff approval';
 desc.textContent=a.approved?'Unlimited property listings are included.':'Your company administrator must approve your account before you can publish.';
}else{
 title.textContent=a.premium?'Premium listing subscription':'Subscribe to Premium listings';
 desc.textContent=a.gold?'Premium Gold is active.':a.premium?'Active through '+new Date(a.premiumUntil).toLocaleDateString('en-NG',{timeZone:'Africa/Lagos'})+'.':'The free plan includes two listings.';
 const cards=el('div',undefined,'rph-grid rph-subscription-plans');
 for(const p of premium.plans){
  const card=el('article',undefined,'rph-card rph-form');
  const price=p.id==='starter'?'Free':p.price?cash(p.price)+' / month':'Representative activation';
  card.append(el('h3',p.name),el('p',price),el('p',p.limit===null?'Unlimited listings':p.limit+' listings'),
   el('p',p.visibility===null?'Unlimited visibility':p.visibility===1?'Standard visibility':'×'+p.visibility+' visibility'));
  if(p.id==='gold')card.append(link('Contact our team','contact.html'));
  if(p.id==='starter')card.append(el('p',a.premium?'Free plan':'Current plan'));
  if(p.price){
   const duration=el('select'),label=el('label','Duration'),total=el('p');
   for(const n of [1,2,3]){
    const option=el('option',n+' '+(n===1?'month':'months'));
    option.value=n;
    duration.append(option);
   }
   label.append(duration);
   const updateTotal=()=>{total.textContent='Total '+cash(p.price*Number(duration.value))};
   duration.onchange=updateTotal;
   updateTotal();
   const checkout=button('Checkout to Payment',async()=>{
    const result=await api('agent/subscribe',{plan:p.id,months:Number(duration.value)});
    location.assign(result.link);
   });
   checkout.disabled=!premium.configured||(a.premium&&(p.limit??Infinity)<(a.limit??Infinity));
   card.append(label,total,checkout);
  }
  cards.append(card);
 }
 actions.append(cards);
 if(!premium.configured)actions.append(el('p','Online checkout is currently unavailable.'));
 if(premium.pending?.link)actions.append(link('Resume checkout',premium.pending.link));
 if(premium.pending)actions.append(button('Check payment',()=>check(premium.pending.id)));
}
const target=document.querySelector('#agent-properties');target.replaceChildren();if(!properties.length)target.append(el('p','You have not posted any properties yet.'));for(const p of properties){const row=el('article',undefined,'agent-listing'),img=el('img'),details=el('div'),buttons=el('div',undefined,'agent-actions');img.src=p.image;img.alt=p.title;details.append(el('h3',p.title),el('p',p.location),el('p',cash(p.price)+' · '+p.status));buttons.append(button('Edit',async()=>{reset();for(const key of ['id','title','location','price','description','status'])form.elements[key].value=p[key]??'';form.elements.photoFile.required=false;document.querySelector('#agent-form-title').textContent='Edit property';publish.textContent='Save changes';syncForm();form.scrollIntoView({behavior:'smooth'})}),button('Delete',async()=>{if(!confirm('Delete this property from the public website?'))return;await api('agent/property',{id:p.id},'DELETE');reset();await refresh();showMessage(notice,'Property deleted.')}));details.append(buttons);row.append(img,details);target.append(row)}syncForm()}
async function check(id){const r=await api('agent/check-subscription',{id});await refresh();showMessage(notice,r.status==='paid'?'Payment verified. Premium activated.':'Payment has not been verified yet. Try again after completing checkout.')}
formSubmit(document.querySelector('#agent-login-form'),async d=>{try{await api('account/login',d);await refresh();await checkReturn()}catch(e){showMessage(notice,e.message,true)}});
logout.onclick=async()=>{await api('account/logout',{});location.href='agent-dashboard.html'};
document.querySelector('#agent-clear').onclick=reset;
formSubmit(form,async d=>{try{delete d.photoFile;d.photos=await readListingPhotos(form.elements.photoFile.files);await api('agent/property',d);reset();await refresh();showMessage(notice,'Property saved and published.')}catch(e){showMessage(notice,e.message,true)}finally{setTimeout(syncForm,0)}});
async function checkReturn(){const id=new URLSearchParams(location.search).get('subscription');if(id){await check(id);history.replaceState(null,'',location.pathname)}}
refresh().then(checkReturn).catch(e=>{if(e.message!=='Sign in required')showMessage(notice,e.message,true)});
})();
