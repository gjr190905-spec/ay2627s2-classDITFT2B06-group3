/* Review UI: uses existing authenticated review endpoints; no synthetic data. */
(function (root) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id = value => Number.isSafeInteger(Number(value)) && Number(value)>0 ? Number(value) : null;
  const labels = ['','Poor','Fair','Good','Very good','Excellent'];
  const statusText = {PENDING:'Pending review',APPROVED:'Approved',REJECTED:'Rejected'};
  const stars = rating => { const n=Number(rating); return Number.isInteger(n)&&n>=1&&n<=5 ? `<span class="mlr-stars" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<span>${'☆'.repeat(5-n)}</span></span>` : 'Not rated'; };
  const stamp = value => { const d=new Date(value); return value&&!Number.isNaN(d.valueOf())?new Intl.DateTimeFormat('en-SG',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Singapore'}).format(d):'Date unavailable'; };
  const badge = status => `<span class="mlr-badge mlr-${['PENDING','APPROVED','REJECTED'].includes(status)?status.toLowerCase():'unknown'}">${esc(statusText[status]||'Status unavailable')}</span>`;
  const chef = '<img class="mlr-chef" src="/makan-app/media/review-chef.webp" alt="" aria-hidden="true">';
  const endpoint = order => `/api/orders/${id(order)}/feedback`;
  const errorText = error => esc(error?.message||'Please try again.');
  function note(slot, message, retry) {
    slot.innerHTML=`<section class="mlr-card mlr-message" role="status"><p>${esc(message)}</p>${retry?'<button type="button" class="mlr-btn mlr-outline">Try again</button>':''}</section>`;
    if(retry) slot.querySelector('button').addEventListener('click',retry);
  }
  // Standalone customer pages share the HttpOnly cookie session. Obtain fresh CSRF before writes.
  async function sessionRequest(path, options={}) {
    const method=options.method||'GET'; const headers={Accept:'application/json'};
    if(method!=='GET') {
      const me=await root.fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store',headers});
      const session=await me.json().catch(()=>({}));
      if(!me.ok||!session.csrfToken) throw Error('Your session has expired. Sign in again.');
      headers['X-CSRF-Token']=session.csrfToken;headers['Content-Type']='application/json';
    }
    const response=await root.fetch(path,{method,headers,credentials:'same-origin',cache:'no-store',body:options.body===undefined?undefined:JSON.stringify(options.body)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw Object.assign(Error(data.error||`Request failed (${response.status}).`),{status:response.status});
    return data;
  }
  function customerReviewCard(review) {
    return `<div class="mlr-review-card"><div class="mlr-row"><div>${stars(review.rating)} <strong>${esc(review.rating)}/5</strong></div>${badge(review.status)}</div><p class="mlr-quote">${esc(review.comment)}</p><small>Submitted ${esc(stamp(review.createdAt))}</small><p class="mlr-help">${esc(({PENDING:'Your review is awaiting administrator moderation. It is not visible to the vendor yet.',APPROVED:'Your review was approved and can be viewed anonymously by the stall.',REJECTED:'Your review was not approved and is not visible to the stall.'})[review.status]||'Refresh to check the latest status.')}</p></div>`;
  }
  async function history(slot, orderId, load) {
    const mount=slot.querySelector('[data-mlr-history]'); if(!mount||!load) return;
    try {
      const orders=await load();
      const recent=(Array.isArray(orders)?orders:orders?.orders||[]).filter(o=>o.status==='COLLECTED'&&id(o.id)&&id(o.id)!==orderId).slice(0,10);
      const results=await Promise.allSettled(recent.map(async o=>({order:o,status:await sessionRequest(endpoint(o.id))})));
      if(!mount.isConnected)return;
      const found=results.filter(r=>r.status==='fulfilled'&&r.value.status.review).map(r=>r.value);
      const unavailable=results.some(r=>r.status==='rejected');
      mount.innerHTML=`<h3>Your recent reviews</h3><p class="mlr-help">Reviews from up to 10 other recent collected orders.</p>${found.map(({order,status})=>`<article class="mlr-review-card"><strong>${esc(order.stallName||order.stall_name||'Collected order')}</strong><div class="mlr-row">${stars(status.review.rating)}${badge(status.review.status)}</div><p class="mlr-quote">${esc(status.review.comment)}</p><small>${esc(stamp(status.review.createdAt))}</small></article>`).join('')||'<p>No other reviews found in these orders.</p>'}${unavailable?'<p class="mlr-help">Some review statuses could not be loaded.</p>':''}`;
    }catch{if(mount.isConnected)mount.textContent='Recent review history is unavailable.';}
  }
  async function mountCustomer(slot, orderId, options={}) {
    orderId=id(orderId);if(!slot||!orderId)return;
    const req=options.request||sessionRequest;
    slot.classList.add('mlr');
    const generation=Symbol();slot.mlrGeneration=generation;
    const active=()=>slot.isConnected&&slot.mlrGeneration===generation;
    note(slot,'Checking review eligibility…');
    try {
      const result=await req(endpoint(orderId));if(!active())return;
      if(!result.eligible&&!result.review){note(slot,'You can review this meal after your order is collected.');return;}
      const refresh=()=>mountCustomer(slot,orderId,options);
      slot.innerHTML=`<section class="mlr-card mlr-customer"><div class="mlr-form-area"><div class="mlr-eyebrow">${result.review?'YOUR FEEDBACK':'SHARE YOUR FEEDBACK'}</div><h2>${result.review?'Your review':'How was your meal?'}</h2><p>${result.review?'Track the moderation status of your feedback.':'Rate your experience and help improve campus dining.'}</p>${result.review?customerReviewCard(result.review)+'<button type="button" class="mlr-btn mlr-outline" data-mlr-refresh>Refresh status</button>':`<form class="mlr-form"><fieldset><legend>Your rating</legend><div class="mlr-rating">${[1,2,3,4,5].map(n=>`<label title="${labels[n]}"><input type="radio" name="rating" value="${n}" required aria-label="${n} out of 5, ${labels[n]}"><span aria-hidden="true">★</span></label>`).join('')}<output data-mlr-rating>Choose a rating</output></div></fieldset><label for="mlr-comment">Your review</label><textarea id="mlr-comment" name="comment" rows="5" required minlength="10" maxlength="800" placeholder="Tell us about the food, portion and pickup experience…"></textarea><div class="mlr-row mlr-help"><span>10–800 characters</span><output data-mlr-count>0 / 800</output></div><p class="mlr-help">Reviews are checked by an administrator before publication. Please omit names and contact details.</p><p class="mlr-error" role="alert" hidden></p><button type="submit" class="mlr-btn">Submit review <span aria-hidden="true">→</span></button></form>`}</div><div class="mlr-art">${chef}</div></section>${options.loadOrders?'<section class="mlr-card mlr-history" data-mlr-history>Loading recent reviews…</section>':''}`;
      slot.querySelector('[data-mlr-refresh]')?.addEventListener('click',refresh);
      const form=slot.querySelector('form');
      if(form){
        const radios=[...form.querySelectorAll('input[type=radio]')]; const field=form.querySelector('textarea'); const submit=form.querySelector('button[type=submit]'); const error=form.querySelector('.mlr-error');
        for(const radio of radios)radio.addEventListener('change',()=>{const n=Number(radio.value);radios.forEach(r=>r.parentElement.classList.toggle('selected',Number(r.value)<=n));form.querySelector('[data-mlr-rating]').textContent=`${n}.0 · ${labels[n]}`;});
        field.addEventListener('input',()=>{form.querySelector('[data-mlr-count]').textContent=`${field.value.length} / 800`;});
        form.addEventListener('submit',async event=>{
          event.preventDefault();event.stopPropagation();if(submit.disabled)return;
          const rating=Number(form.querySelector('input:checked')?.value);const comment=field.value.trim().replace(/\s+/gu,' ');
          if(!(rating>=1&&rating<=5&&Number.isInteger(rating))||comment.length<10||comment.length>800){error.textContent='Choose a rating and write 10–800 characters.';error.hidden=false;return;}
          submit.disabled=true;submit.textContent='Submitting…';error.hidden=true;
          try {await req(endpoint(orderId),{method:'POST',body:{rating,comment}});if(active())await refresh();}
          catch(e){if(!active())return;error.textContent=e.message||'Review could not be saved.';error.hidden=false;submit.disabled=false;submit.textContent='Submit review';if(e.status===409){const b=document.createElement('button');b.type='button';b.className='mlr-btn mlr-outline';b.textContent='Refresh review status';b.addEventListener('click',refresh);error.after(b);}}
        });
      }
      void history(slot,orderId,options.loadOrders);
    }catch(e){if(active())note(slot,'Review status unavailable: '+e.message,()=>mountCustomer(slot,orderId,options));}
  }
  function metrics(rows, admin) {
    const count=s=>rows.filter(r=>r.status===s).length;
    const ratings=rows.map(r=>Number(r.rating)).filter(n=>Number.isInteger(n)&&n>=1&&n<=5);
    const avg=ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1):'—';
    const items=admin?[[count('PENDING'),'Pending','◷'],[count('APPROVED'),'Approved','✓'],[count('REJECTED'),'Rejected','×'],[avg==='—'?avg:avg+' / 5','Average rating','★']]:[[avg==='—'?avg:avg+' / 5','Average rating','★'],[rows.length,'Approved reviews','✓'],[ratings.filter(n=>n===5).length,'5-star reviews','✦']];
    return `<div class="mlr-metrics">${items.map(([v,l,i])=>`<div class="mlr-metric"><span aria-hidden="true">${i}</span><div><small>${l}</small><strong>${v}</strong></div></div>`).join('')}</div>`;
  }
  function distribution(rows){return `<section class="mlr-card mlr-distribution"><h3>Rating distribution</h3>${[5,4,3,2,1].map(n=>{const c=rows.filter(r=>Number(r.rating)===n).length;return `<div class="mlr-dist-row"><span>${n} ★</span><div><i style="width:${rows.length?100*c/rows.length:0}%"></i></div><strong>${c}</strong></div>`;}).join('')}</section>`;}
  async function mountRole(slot,role,options={}) {
    if(!slot||!['vendor','admin'].includes(role))return;
    const admin=role==='admin',req=options.request||sessionRequest;slot.classList.add('mlr');slot.dataset.roleReviewPanel=role;
    const url=admin?'/api/reviews/moderation':'/api/reviews/vendor';let rows=[],filter=admin?'PENDING':'ALL',rating='ALL',search='',selected=null,busy=false,loaded=false;
    const generation=Symbol();slot.mlrGeneration=generation;
    const active=()=>slot.isConnected&&slot.mlrGeneration===generation;
    const stallName=r=>options.stallName?.(r.stallId)||`Stall #${esc(r.stallId)}`;
    function render(){
      if(!active())return;
      slot.innerHTML=`<section class="mlr-banner"><div><div class="mlr-eyebrow">${admin?'PLATFORM MANAGEMENT':'STALL FEEDBACK'}</div><h2>${admin?'Review Moderation':'Customer Reviews'}</h2><p>${admin?'Review customer feedback and manage publication decisions.':'Understand what diners think of your stall through approved anonymous feedback.'}</p></div>${chef}</section><div data-mlr-metrics>${metrics(rows,admin)}</div><p class="mlr-help">Statistics reflect the latest ${rows.length} ${admin?'review records':'approved reviews'} returned by the server (up to 100).</p><div class="mlr-toolbar">${admin?`<div class="mlr-tabs" aria-label="Moderation status">${['PENDING','APPROVED','REJECTED','ALL'].map(s=>`<button type="button" data-filter="${s}" aria-pressed="${filter===s}">${esc(statusText[s]||'All reviews')} (${s==='ALL'?rows.length:rows.filter(r=>r.status===s).length})</button>`).join('')}</div>`:''}<div class="mlr-search"><label>Search reviews<input type="search" data-mlr-search value="${esc(search)}" placeholder="${admin?'Comment, order or stall':'Review keywords'}"></label><label>Rating<select data-mlr-filter-rating><option value="ALL">All ratings</option>${[5,4,3,2,1].map(n=>`<option value="${n}" ${rating===String(n)?'selected':''}>${n} stars</option>`).join('')}</select></label><button type="button" class="mlr-btn mlr-outline" data-mlr-reload>Refresh</button></div></div><p data-mlr-message role="status" class="mlr-help"></p><div class="mlr-desk ${admin?'mlr-admin':'mlr-vendor'}"><section class="mlr-card"><h3>${admin?'Review queue':'Approved customer feedback'}</h3><div data-mlr-list></div></section><aside data-mlr-detail>${admin?'':distribution(rows)}</aside></div>`;
      slot.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;selected=null;slot.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderResults();}));
      slot.querySelector('[data-mlr-search]').addEventListener('input',e=>{search=e.target.value;selected=null;renderResults();});
      slot.querySelector('[data-mlr-filter-rating]').addEventListener('change',e=>{rating=e.target.value;selected=null;renderResults();});
      slot.querySelector('[data-mlr-reload]').addEventListener('click',()=>{if(!busy)void load();});
      renderResults();
    }
    function renderResults(){
      const list=slot.querySelector('[data-mlr-list]');if(!list)return;
      const q=search.trim().toLowerCase();const matches=rows.filter(r=>(filter==='ALL'||r.status===filter)&&(rating==='ALL'||Number(r.rating)===Number(rating))&&(!q||[r.comment,admin?r.orderId:'',admin?stallName(r):''].some(v=>String(v??'').toLowerCase().includes(q))));
      if(!matches.some(r=>r.id===selected))selected=matches[0]?.id??null;
      list.innerHTML=`<p class="mlr-help">${matches.length} ${matches.length===1?'review':'reviews'} shown</p>${matches.map(r=>admin?`<button type="button" class="mlr-queue-item" data-mlr-id="${id(r.id)}" aria-pressed="${selected===r.id}"><span class="mlr-row"><strong>Order #${esc(r.orderId)}</strong>${badge(r.status)}</span><span>${esc(stallName(r))}</span><span>${stars(r.rating)}</span><span class="mlr-preview">${esc(r.comment)}</span><small>${esc(stamp(r.createdAt))}</small></button>`:`<article class="mlr-review-card"><div class="mlr-row"><strong>Anonymous customer</strong>${badge(r.status)}</div><div>${stars(r.rating)}</div><p class="mlr-quote">${esc(r.comment)}</p><small>${esc(stamp(r.createdAt))}</small></article>`).join('')||`<div class="mlr-empty"><strong>${admin?'No reviews match this queue.':'No approved reviews match.'}</strong><p>${rows.length?'Try another filter.':admin?'New customer submissions will appear here.':'Approved feedback will appear here when available.'}</p></div>`}`;
      if(admin){list.querySelectorAll('[data-mlr-id]').forEach(b=>b.addEventListener('click',()=>{if(busy)return;selected=Number(b.dataset.mlrId);list.querySelectorAll('[data-mlr-id]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));detail(matches.find(r=>r.id===selected));}));detail(matches.find(r=>r.id===selected));}
    }
    function detail(r){
      const d=slot.querySelector('[data-mlr-detail]');if(!d)return;
      d.innerHTML=r?`<section class="mlr-card"><div class="mlr-row"><h3>Review details</h3>${badge(r.status)}</div><p class="mlr-help">Review #${esc(r.id)} · Order #${esc(r.orderId)}</p><h4>${esc(stallName(r))}</h4><div>${stars(r.rating)}</div><blockquote class="mlr-quote">${esc(r.comment)}</blockquote><p class="mlr-help">Submitted ${esc(stamp(r.createdAt))}</p>${r.status==='PENDING'?'<p class="mlr-help">Check for abusive content and identifying information. Approve only appropriate feedback.</p><div class="mlr-actions"><button type="button" class="mlr-btn" data-mlr-action="APPROVED">✓ Approve review</button><button type="button" class="mlr-btn mlr-danger" data-mlr-action="REJECTED">× Reject review</button></div>':'<p class="mlr-help">Decision updated '+esc(stamp(r.updatedAt))+'</p>'}<p class="mlr-error" data-mlr-error role="alert" hidden></p></section><section class="mlr-card mlr-history"><h3>Moderation history</h3><p><strong>Review submitted</strong><br>${esc(stamp(r.createdAt))}</p><p><strong>${esc(r.status==='PENDING'?'Awaiting moderation':statusText[r.status]||'Unknown status')}</strong>${r.status==='PENDING'?'':'<br>'+esc(stamp(r.updatedAt))}</p></section>`:'<section class="mlr-card mlr-empty">Select a review to inspect its details.</section>';
      d.querySelectorAll('[data-mlr-action]').forEach(b=>b.addEventListener('click',async()=>{
        if(busy)return;const action=b.dataset.mlrAction;if(!root.confirm(`${action==='APPROVED'?'Approve':'Reject'} review #${r.id}? This decision cannot be repeated.`))return;
        busy=true;d.querySelectorAll('button').forEach(x=>x.disabled=true);
        try {const result=await req('/api/reviews/moderation/'+id(r.id),{method:'PATCH',body:{status:action}});if(!active())return;rows=rows.map(item=>item.id===r.id?{...item,...result.review}:item);filter=action;selected=r.id;render();slot.querySelector('[data-mlr-message]').textContent='Review '+action.toLowerCase()+' successfully.';}
        catch(e){if(active()){const er=d.querySelector('[data-mlr-error]');if(er){er.textContent=e.message;er.hidden=false;}d.querySelectorAll('button').forEach(x=>x.disabled=false);}}
        finally{busy=false;}
      }));
    }
    async function load(){if(busy)return;busy=true;if(!loaded)note(slot,'Loading reviews…');try{const data=await req(url);if(!active())return;rows=(Array.isArray(data.reviews)?data.reviews:[]).filter(r=>id(r.id)&&(admin||r.status==='APPROVED'));loaded=true;render();}catch(e){if(active())note(slot,'Review list unavailable: '+e.message,()=>{void load();});}finally{busy=false;}}
    await load();
  }
  root.MakanReviewSuite={mountCustomer,mountRole,sessionRequest};
})(window);
