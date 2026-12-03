const api=async(path,data,method='POST')=>{
 const r=await fetch('/api/'+path,data===undefined?{}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j
};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const cash=n=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(n);
const link=(text,href,cls='rph-button')=>{const a=el('a',text,cls);a.href=href;return a};
function showMessage(n,msg,error=false){n.textContent=msg;n.classList.toggle('rph-error',error)}
function formSubmit(form,handler){form.addEventListener('submit',async e=>{e.preventDefault();const btn=form.querySelector('button[type=submit],button:not([type])');if(btn)btn.disabled=true;try{await handler(Object.fromEntries(new FormData(form)))}finally{if(btn)btn.disabled=false}})}
const footer=document.querySelector('footer');
if(footer){const box=el('div',undefined,'col');box.append(el('h4','Online services'),link('Pay an invoice','pay.html',''),link('Admin dashboard','admin.html',''));footer.append(box)}
const navbar=document.querySelector('.navigation>ul');
if(navbar){const li=el('li'),account=el('li');li.append(link('Pay invoice','pay.html',''));account.append(link('My dashboard','agent-dashboard.html',''));navbar.append(li,account)}
if(navbar){
 const dropdowns=[...navbar.children].filter(li=>li.querySelector(':scope > ul'));
 dropdowns.forEach((li,index)=>{const menu=li.querySelector(':scope > ul'),label=li.querySelector(':scope > a')?.textContent.trim()||'Navigation',toggle=el('button','▾','nav-submenu-toggle');li.classList.add('has-submenu');menu.id='nav-submenu-'+index;toggle.type='button';toggle.setAttribute('aria-label','Toggle '+label+' submenu');toggle.setAttribute('aria-controls',menu.id);toggle.setAttribute('aria-expanded','false');li.insertBefore(toggle,menu);const setOpen=open=>{li.classList.toggle('submenu-open',open);toggle.setAttribute('aria-expanded',String(open))};toggle.addEventListener('click',()=>setOpen(!li.classList.contains('submenu-open')));document.addEventListener('click',e=>{if(!li.contains(e.target))setOpen(false)});li.addEventListener('keydown',e=>{if(e.key==='Escape'){setOpen(false);toggle.focus()}})});
}
const menuBar=document.querySelector('#bar');if(menuBar){menuBar.classList.remove('fas','far','fa','fa-outdent','fa-bars');menuBar.textContent='☰';menuBar.setAttribute('aria-label','Open navigation');menuBar.setAttribute('role','button');menuBar.tabIndex=0;menuBar.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();menuBar.click()}})}
const closeNav=document.querySelector('#close');if(closeNav)closeNav.textContent='✕';
const listing=document.querySelector('#propertylistings');
async function readListingPhotos(files) {
 if(files.length>20)throw Error('Choose up to 20 photos.');
 return Promise.all([...files].map(file=>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose JPG, PNG or WebP photos up to 5 MB each.');
  return new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('Could not read photo.'));
   reader.readAsDataURL(file);
  });
 }));
}
const listingIcons={
 close:'M6 6l12 12M18 6 6 18',
 previous:'m15 5-7 7 7 7',
 next:'m9 5 7 7-7 7',
 share:'M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7',
 location:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
 like:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.4 8.8-8.4a5.5 5.5 0 0 0 0-7.8Z',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
 report:'M5 22V3m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0',
 call:'M7 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3l-5-2-2 2a13 13 0 0 1-7-7l2-2Z'
};
function listingIcon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 path.setAttribute('d',listingIcons[name]);svg.append(path);return svg;
}
function listingButton(text,handler,cls='rph-button secondary'){
 const button=el('button',text,cls);button.type='button';button.onclick=handler;return button;
}
let photoDialog;
function propertyGallery(p,onOpen){
 const photos=p.images?.length?p.images:[p.image];
 let index=0;
 function viewer(full){
  const frame=el('div',undefined,'rph-photo-frame');
  const surface=el(full?'div':'button',undefined,'rph-photo-surface');
  const img=el('img'),logo=el('img'),position=el('span',undefined,'rph-photo-position');
  img.loading=full?'eager':'lazy';logo.src='/Images/realpro-watermark.png';logo.alt='';logo.className='rph-photo-logo';
  img.draggable=logo.draggable=false;
  surface.append(img,logo);frame.append(surface);
  if(p.premium)frame.append(el('span','♛ Premium','rph-photo-premium'));
  const draw=()=>{img.src=new URL(photos[index],location.origin+'/').href;img.alt=p.title+' — photo '+(index+1);logo.hidden=p.watermarked?.includes(photos[index])===true;position.textContent=(index+1)+' / '+photos.length};
  const move=step=>{index=(index+step+photos.length)%photos.length;draw()};
  if(photos.length>1){
   const prev=listingButton('',()=>move(-1),'rph-photo-arrow previous'),next=listingButton('',()=>move(1),'rph-photo-arrow next');
   prev.append(listingIcon('previous'));next.append(listingIcon('next'));
   prev.setAttribute('aria-label','Previous photo');next.setAttribute('aria-label','Next photo');frame.append(prev,next,position);
  }
  let touch,suppressUntil=0;
  surface.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse')touch=[event.clientX,event.clientY,event.pointerId]});
  surface.addEventListener('pointercancel',()=>{touch=null});
  surface.addEventListener('pointerup',event=>{
   if(touch?.[2]!==event.pointerId)return;
   const dx=event.clientX-touch[0],dy=event.clientY-touch[1];touch=null;
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){move(dx<0?1:-1);suppressUntil=Date.now()+400}
  });
  if(!full){
   surface.type='button';surface.setAttribute('aria-label','Open full photo gallery for '+p.title);
   surface.onclick=()=>{
    if(Date.now()<suppressUntil)return;
    onOpen();
    if(!photoDialog){photoDialog=el('dialog',undefined,'rph-photo-dialog');document.body.append(photoDialog)}
    const expanded=viewer(true),close=listingButton('',()=>photoDialog.close(),'rph-photo-close');
    close.append(listingIcon('close'));
    close.setAttribute('aria-label','Close gallery');photoDialog.setAttribute('aria-label',p.title+' photo gallery');
    photoDialog.replaceChildren(expanded.frame,close);
    photoDialog.onkeydown=event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();expanded.move(event.key==='ArrowLeft'?-1:1)}};
    photoDialog.onclose=()=>{draw();surface.focus()};
    photoDialog.showModal();
   };
  }
  draw();
  return {frame,move};
 }
 return viewer(false).frame;
}
function renderPropertyCards(target,rows,detail=false){
 target.replaceChildren();
 if(!rows.length)target.append(el('p','No current listings. Contact us for new opportunities.'));
 for(const p of rows){
  const card=el('article',undefined,'rph-card rph-property-card'),endpoint='property/'+encodeURIComponent(p.id),url=new URL('/property-share/'+encodeURIComponent(p.id),location.origin).href;
  const feedback=el('p',undefined,'rph-listing-feedback');feedback.setAttribute('role','status');
  const views=el('span'),metrics=el('div',undefined,'rph-listing-meta');metrics.append(listingIcon('eye'),views);
  const drawViews=(d)=>{views.textContent=(d.views||0)+' views · '+(d.todayViews||0)+' today'};
  drawViews(p);
  let counted=false;
  async function countView(){
   if(counted)return;
   counted=true;
   try{drawViews(await api(endpoint+'/view',{}))}catch{counted=false}
  }
  const status=el('span',p.status,'rph-tag');if(p.status==='Sold')status.classList.add('rph-sold');
  const place=el('p',undefined,'rph-listing-meta');place.append(listingIcon('location'),document.createTextNode(p.location));
  const heading=el(detail?'h1':'h2');heading.append(detail?document.createTextNode(p.title):link(p.title,url,'rph-property-title'));
  card.append(propertyGallery(p,countView),status,heading,place,el('h3',cash(p.price)),metrics);
  if(p.created&&Number.isFinite(Date.parse(p.created))){
   const time=el('time','Posted '+new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'}).format(new Date(p.created)));
   time.dateTime=new Date(p.created).toISOString();card.append(time);
  }
  if(p.description){
   card.append(el('h3','Advert description'));
   const description=el('p',p.description,'rph-property-description');
   card.append(description);
   if(p.description.length>150){
    const short=p.description.slice(0,150).trim()+'…';
    description.textContent=short;
    let expanded=false;
    const toggle=listingButton('Read more',()=>{
     expanded=!expanded;
     description.textContent=expanded?p.description:short;
     toggle.textContent=expanded?'Read less':'Read more';
     toggle.setAttribute('aria-expanded',String(expanded));
     if(!expanded)toggle.focus();
    });
    toggle.setAttribute('aria-expanded','false');
    card.append(toggle);
   }
  }
  const actions=el('div',undefined,'rph-property-actions'),phone=p.whatsapp||'2348149113567';
  const whatsapp=link('WhatsApp','https://wa.me/'+phone+'?text='+encodeURIComponent('Hello, I would like to enquire about '+p.title+'. '+url),'rph-button rph-whatsapp');
  whatsapp.target='_blank';whatsapp.rel='noopener noreferrer';
  const call=link('Call','tel:+'+phone,'rph-button secondary');call.prepend(listingIcon('call'));
  const share=listingButton('Share',async()=>{
   try{if(navigator.share)await navigator.share({title:p.title,url});else{await navigator.clipboard.writeText(url);feedback.textContent='Listing link copied.'}}
   catch(error){if(error.name!=='AbortError'){feedback.replaceChildren(el('span','Share this link '),link(url,url,''))}}
  });share.prepend(listingIcon('share'));
  const likedKey='rph-liked-'+p.id;
  const liked=()=>{try{return localStorage.getItem(likedKey)==='1'}catch{return false}};
  const like=listingButton(String(p.likes||0),async()=>{
   like.disabled=true;
   try{const result=await api(endpoint+'/like',{});like.lastChild.textContent=String(result.likes);like.setAttribute('aria-pressed','true');try{localStorage.setItem(likedKey,'1')}catch{}}
   catch(error){like.disabled=false;feedback.textContent=error.message}
  });like.prepend(listingIcon('like'));like.setAttribute('aria-label','Like listing');like.setAttribute('aria-pressed',String(liked()));like.disabled=liked();
  const reportForm=el('form',undefined,'rph-form');reportForm.hidden=true;
  const label=el('label','Describe the issue'),reason=el('textarea'),send=el('button','Send report','rph-button');
  reason.name='message';reason.required=true;reason.maxLength=1000;label.append(reason);reportForm.append(label,send);
  const report=listingButton('Report',()=>{reportForm.hidden=!reportForm.hidden;report.setAttribute('aria-expanded',String(!reportForm.hidden));if(!reportForm.hidden)reason.focus()});report.prepend(listingIcon('report'));report.setAttribute('aria-expanded','false');
  formSubmit(reportForm,async d=>{try{await api(endpoint+'/report',d);reportForm.reset();reportForm.hidden=true;report.setAttribute('aria-expanded','false');feedback.textContent='Report sent to Realprohomesng.'}catch(error){feedback.textContent=error.message}});
  actions.append(call,whatsapp,share,like,report);
  if(p.status!=='Sold')actions.append(link('Request inspection','/Bookinspection.html?property='+encodeURIComponent(p.title)));
  card.append(actions,reportForm,feedback);target.append(card);
  if(detail)countView();
 }
}
const propertyDetail=document.querySelector('#property-detail');
if(propertyDetail)api('property/'+encodeURIComponent(propertyDetail.dataset.id)).then(p=>renderPropertyCards(propertyDetail,[p],true)).catch(error=>{propertyDetail.textContent=error.message});
if(listing){
 listing.className='rph-wrap rph-grid';
 const paginations=[...document.querySelectorAll('#pagination-top, #pagination')];
 const groups=paginations.map(pagination=>{
  const previous=el('button','← Previous','rph-page-button'),next=el('button','Next →','rph-page-button'),pageStatus=el('span','Loading…','rph-page-status');
  previous.type=next.type='button';pageStatus.setAttribute('role','status');
  pagination.replaceChildren(previous,pageStatus,next);
  return {previous,next,pageStatus};
 });
 let current=1,totalPages=1,loading=false;
 const controls=()=>{for(const {previous,next} of groups){previous.disabled=loading||current<=1;next.disabled=loading||current>=totalPages}};
 const updateStatus=text=>groups.forEach(({pageStatus})=>pageStatus.textContent=text);
 async function loadProperties(page,scroll=false){
  if(loading)return;loading=true;controls();
  listing.setAttribute('aria-busy','true');
  try{
   const result=await api('properties?page='+page);
   current=result.page;totalPages=result.totalPages;
   renderPropertyCards(listing,result.items);
   updateStatus(result.total?'Page '+current+' of '+totalPages+' · '+result.total+' properties':'No properties');
   if(scroll)(paginations[0]||listing).scrollIntoView({behavior:'smooth',block:'start'});
  }catch{
   if(!listing.querySelector('.rph-property-card'))listing.replaceChildren(el('p','Listings unavailable. Please try again.'));
   updateStatus('Unable to load page. Please refresh or try again.');
  }finally{loading=false;controls();listing.setAttribute('aria-busy','false')}
 }
 for(const {previous,next} of groups){
  previous.addEventListener('click',()=>loadProperties(current-1,true));
  next.addEventListener('click',()=>loadProperties(current+1,true));
 }
 listing.replaceChildren(el('p','Loading properties…'));loadProperties(1);
}
const path=location.pathname.toLowerCase();
for(const form of document.querySelectorAll('form[action^="mailto:"],#smartinvest-contact')){
 if(!/bookinspection|contact|email-us|customersupport|smartinvest/.test(path))continue;
 const status=el('p','','rph-message');form.append(status);form.removeAttribute('action');form.removeAttribute('enctype');
 const text=form.querySelector('textarea');if(text)text.name='details';
 formSubmit(form,async d=>{try{await api('inquiry',{kind:path.includes('bookinspection')?'inspection':'contact',name:d.name,email:d.email,phone:d['Phone-number']||d.phone,message:[d.subject,d.message,d.details].filter(Boolean).join(' — ')});form.reset();showMessage(status,'Thank you! Our team will contact you.')}catch(e){showMessage(status,e.message,true)}});
 if(path.includes('bookinspection')&&text&&new URLSearchParams(location.search).has('property'))text.value='Property: '+new URLSearchParams(location.search).get('property');
}
for(const box of document.querySelectorAll('#newsletter .form')){
 const input=box.querySelector('input'),button=box.querySelector('button');if(!input||!button)continue;input.type='email';input.required=true;input.maxLength=250;input.autocomplete='email';input.setAttribute('aria-label','Newsletter email address');button.type='button';const status=el('p','','rph-message');status.setAttribute('role','status');box.after(status);async function subscribe(){if(button.disabled||!input.reportValidity())return;button.disabled=true;try{await api('inquiry',{kind:'newsletter',email:input.value});input.value='';showMessage(status,'Subscribed. Thank you!')}catch(e){showMessage(status,e.message,true)}finally{button.disabled=false}}button.addEventListener('click',subscribe);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();subscribe()}})
}
const signup=document.querySelector('#signup-form');
if(signup){const pw=signup.querySelector('.input-wrapper');if(pw)pw.remove();signup.querySelector('#name').name='name';signup.querySelector('#email').name='email';const status=el('p','','rph-message');signup.append(status);formSubmit(signup,async d=>{try{await api('inquiry',{...d,kind:'interest',message:'Interested in RealProHomesNG updates'});signup.reset();showMessage(status,'Thank you! We will be in touch.')}catch(e){showMessage(status,e.message,true)}})}
const details=document.querySelector('.property-details');
if(details){details.querySelectorAll('input,br').forEach(n=>n.remove());const b=details.querySelector('button');if(b){b.replaceWith(link('Book inspection','Bookinspection.html?property='+encodeURIComponent(details.querySelector('h6')?.textContent||'')));}}
const hero=document.querySelector('#hero');
if(hero){const actions=el('div',undefined,'rph-home-actions');const existing=hero.querySelector('button');if(existing)actions.append(existing);actions.append(link('Explore available properties','property-listing.html','rph-button secondary'));hero.append(actions);
 const intro=el('section',undefined,'rph-wrap');intro.append(el('span','HOME FOR ALL','rph-tag'),el('h2','Invest with confidence','rph-title'));const grid=el('div',undefined,'rph-grid');
 for(const [heading,description,href] of [['Find your home','Explore available homes and investment opportunities.','property-listing.html'],['Book an inspection','Speak with our team and arrange a visit.','Bookinspection.html'],['Pay securely','Use the invoice reference supplied by our team.','pay.html']]){const c=el('article',undefined,'rph-card');c.append(el('h3',heading),el('p',description),link('Learn more',href));grid.append(c)}intro.append(grid);hero.after(intro);
}


document.getElementById('opportunityForm')
?.addEventListener('submit', async function (e) {
    e.preventDefault();

    const status = document.getElementById('applicationStatus');
    const button = this.querySelector('button[type="submit"]');
    const data = new FormData(this);

    status.textContent = 'Submitting application...';
    button.disabled = true;

    try {
        const response = await fetch('/api/inquiry', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                kind: 'interest',
                name: data.get('fullname'),
                email: data.get('email'),
                phone: data.get('phone'),
                message: 'Opportunity: ' +
                    data.get('opportunity') + '\n' +
                    data.get('message')
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Submission failed');
        }

        status.style.color = 'green';
        status.textContent = 'Application submitted successfully!';
        this.reset();

    } catch (error) {
        status.style.color = 'red';
        status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

