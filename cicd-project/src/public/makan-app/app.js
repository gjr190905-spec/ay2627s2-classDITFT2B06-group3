'use strict';
// Standalone front end for the Makan Liao reference application. All state-changing
// operations call the server; prices, roles and ownership are never trusted from HTML.
const state = {
  user:null,csrf:null,cartCount:0,page:'home',selectedCourt:0,query:'',cuisine:'All',
  stallId:null,orderId:null,vendorTab:'orders',adminTab:'overview',infoTab:'about',mobileOpen:false,focusStalls:false,
  courts:[],stalls:[],featured:[],loading:false,dish:null,forwardClaimId:null,forwardReceiptId:null,voucherStyle:'classic',seasonalTheme:{key:'classic',label:'Classic Makan Liao'},notificationOpen:false,notifications:[],
};
const $ = s=>document.querySelector(s);
const $all = s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const money=cents=>new Intl.NumberFormat('en-SG',{style:'currency',currency:'SGD'}).format(Number(cents||0)/100);
const prettyTime=iso=>new Intl.DateTimeFormat('en-SG',{timeZone:'Asia/Singapore',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(iso));
const dateOnly=day=>new Intl.DateTimeFormat('en-SG',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Singapore'}).format(new Date(day+'T12:00:00+08:00'));
const prettyDate=iso=>new Intl.DateTimeFormat('en-SG',{timeZone:'Asia/Singapore',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(iso));
const titleCase=x=>String(x||'').replace(/_/g,' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
const paths={
  arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',chevron:'<path d="m9 18 6-6-6-6"/>',back:'<path d="M19 12H5m7-7-7 7 7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',
  basket:'<path d="m5 11 2 9h10l2-9H5ZM9 11l3-7 3 7M4 11h16M9 15v2m6-2v2"/>',
  bag:'<path d="M4 8h16l-1.3 13H5.3L4 8ZM9 9V6a3 3 0 0 1 6 0v3"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',close:'<path d="M18 6 6 18M6 6l12 12"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',shield:'<path d="m12 2 8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-4Z"/><path d="m9 12 2 2 4-4"/>',
  check:'<path d="m4 12 5 5 11-11"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',trash:'<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M2 20a7 7 0 0 1 14 0m2-15a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5"/>',
  receipt:'<path d="M5 2h14v20l-4-2-3 2-3-2-4 2V2ZM8 7h8M8 11h8M8 15h5"/>',
  shop:'<path d="M3 10h18l-2-6H5l-2 6ZM5 10v11h14V10M9 21v-7h6v7"/>',
  bowl:'<path d="M3 12h18a9 9 0 0 1-18 0ZM8 21h8M7 4c-3 3 3 4 0 7m5-7c-3 3 3 4 0 7m5-7c-3 3 3 4 0 7"/>',
  chopsticks:'<path d="M4 2 9 21M11 2l5 19M3 21h17M18 6l4 2"/>',
  utensils:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M17 21V3c-4 3-4 9 0 10"/>',
  coffee:'<path d="M4 8h14v6a7 7 0 0 1-14 0V8Zm14 1h2a3 3 0 0 1 0 6h-2M4 21h16M9 2v3m5-3v3"/>',
  leaf:'<path d="M20 4C10 3 4 8 4 15a6 6 0 0 0 6 6c8 0 12-8 10-17ZM4 20c3-6 6-8 12-11"/>',
  sandwich:'<path d="m3 13 9-8 9 8-9 8-9-8ZM5 16l7-5 7 5M5 10l7 5 7-5"/>',
  pizza:'<path d="M3 21 12 3l9 18-18 0ZM8 16h.01M13 11h.01M16 17h.01"/>',
  pot:'<path d="M3 10h18v4a9 9 0 0 1-18 0v-4ZM2 10h20M9 6c-2-2 2-3 0-5m6 5c-2-2 2-3 0-5"/>',
  fish:'<path d="M3 12c4-5 10-7 15 0-5 7-11 5-15 0ZM18 12l4-5v10l-4-5ZM9 11h.01"/>',
  burger:'<path d="M4 11a8 8 0 0 1 16 0H4ZM3 15h18M4 19h16M5 21h14M7 8h.01M12 6h.01M17 8h.01"/>',
  drink:'<path d="M7 7h12l-2 14H9L7 7ZM4 4h17M13 7l3-5"/>',
  cupcake:'<path d="M5 12h14l-2 9H7l-2-9ZM4 12c-2-2 0-5 3-5 0-4 5-5 6-1 3-2 6 1 6 4v2M12 5V3"/>',
  cloche:'<path d="M3 17h18M5 17a7 7 0 0 1 14 0M12 8V6M2 20h20"/>',
  sparkle:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',
  edit:'<path d="m4 16-1 5 5-1L20 8l-4-4L4 16ZM14 6l4 4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  logout:'<path d="M9 4H5v16h4m5-4 4-4-4-4m-9 4h13"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 11v6m0-10v.2"/>',
  phone:'<path d="M7 3H5C3 3 3 5 3 7c0 9 7 14 14 14 2 0 4 0 4-2v-2l-5-3-3 3a15 15 0 0 1-6-6l3-3-3-5Z"/>',
  sliders:'<path d="M4 7h16M4 17h16M9 4v6m6 4v6"/>',
  external:'<path d="M13 4h7v7m0-7-9 9M19 15v5H4V5h5"/>',
  bell:'<path d="M18 8a6 6 0 1 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 21h4"/>',
  heart:'<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/>',
  gift:'<rect x="3" y="9" width="18" height="13" rx="2"/><path d="M12 9v13M3 13h18M12 9C7 9 6 6 8 4c2-2 4 1 4 5ZM12 9c5 0 6-3 4-5-2-2-4 1-4 5Z"/>',
  wave:'<path d="M3 12c3-6 6 6 9 0s6 6 9 0"/>',
};
function ico(name,extra='') {return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths[name]||paths.utensils}</svg>`;}
function mealIcon(label='') {const s=String(label).toLowerCase();return /drink|tea|coffee|kopi|smoothie|latte|juice|milo|lassi|water|chocolate|brew/.test(s)?'coffee':/salad|vegetable|grain|fruit|tofu|harvest|yoghurt/.test(s)?'leaf':/sandwich|toast|bun|croissant|wrap|bakery|puff|panini/.test(s)?'sandwich':/chicken|rice|bowl|briyani|bento|don/.test(s)?'bowl':/soup|curry|pot/.test(s)?'pot':/pasta|pizza/.test(s)?'pizza':'chopsticks';}
const palette=['red','yellow','green','blue','pink','orange'];
const accent=x=>['red','yellow','mint','blue','pink','orange','green'].includes(String(x))?(x==='mint'?'green':x):'red';
function tagStatus(status){return `<span class="tag status-${esc(status)}">${esc(titleCase(status))}</span>`;}
let timer;
function toast(message,isError=false){const el=$('#toast');el.textContent=message;el.className=`toast show ${isError?'error':''}`;clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4200);}
function modal(title,content,actions=[]) {
  const root=$('#modal-root');
  root.innerHTML=`<div class="dialog-backdrop" data-action="dismissModal"><div class="dialog-box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="flex-between"><h2>${esc(title)}</h2><button class="icon-btn" type="button" data-action="dismissModal" aria-label="Close dialog">${ico('close')}</button></div>${content}<div class="dialog-actions">${actions.map(a=>`<button type="button" class="btn ${a.variant||'btn-secondary'}" data-action="${esc(a.action)}">${esc(a.text)}</button>`).join('')}</div></div></div>`;
  $('.dialog-box')?.focus?.();
}
function dismissModal(){ $('#modal-root').innerHTML=''; }
function ask(title,message,onConfirm,confirm='Continue'){
  modal(title,`<p>${esc(message)}</p>`,[{text:'Cancel',action:'dismissModal'}, {text:confirm,action:'confirmPending',variant:'btn-danger'}]);
  pendingConfirm=onConfirm;
}
let pendingConfirm=null;
async function request(endpoint, {method='GET', body}={}) {
  return window.MakanLiveBridge.request(endpoint, {method,body}, state.csrf);
}

function errorReport(error){toast(error?.message||'Something went wrong. Please try again.',true);}
async function refreshProfileFromServer(){
  if (!state.user) return;
  try {
    const result = await request('/api/profile');
    if (result.user) state.user = result.user;
  } catch { /* A temporarily unavailable profile API must not block sign-in. */ }
}
async function refreshMe(){const d=await request('/api/auth/me');state.user=d.user;state.csrf=d.csrfToken;await refreshProfileFromServer();}
async function prepareAvatar(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP photo.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose a photo smaller than 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve,reject) => {image.onload = resolve;image.onerror = () => reject(new Error('This photo could not be opened.'));image.src = url;});
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size) throw new Error('This photo has invalid dimensions.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser cannot process this image.');
    context.fillStyle='#ffffff';context.fillRect(0,0,320,320);
    context.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,320,320);
    const dataUrl = canvas.toDataURL('image/jpeg',0.85);
    if (dataUrl.length > 710000) throw new Error('Compressed photo is still too large.');
    return dataUrl;
  } finally { URL.revokeObjectURL(url); }
}
async function uploadProfilePhoto(file) {
  const photo=await prepareAvatar(file);
  const picture=document.querySelector('#profile-avatar-display');
  const original=picture?.innerHTML;
  if (picture) picture.innerHTML=`<img src="${photo}" alt="Profile photo preview" />`;
  try {
    const result=await request('/api/profile/avatar',{method:'POST',body:{imageDataUrl:photo}});
    state.user=result.user;
    toast(result.message);
    await render();
  } catch (error) {
    if (picture) picture.innerHTML=original;
    throw error;
  }
}
async function refreshCount(){if(state.user?.role==='customer'){try{state.cartCount=(await request('/api/cart')).count;}catch{state.cartCount=0;}}else state.cartCount=0;}
function portalPage(page) {
  const role=state.user?.role;
  if(page==='how')return page;
  if(page==='notifications')return ['customer','vendor','admin'].includes(role)?page:(role==='staff'?'profile':'login');
  if(role==='vendor'||role==='admin'||role==='staff') {
    const own=role==='staff'?'profile':role;
    return ['profile','info',own].includes(page) ? page : own;
  }
  if (['vendor','admin'].includes(page)) return role==='customer'?'home':'login';
  if (!role && ['cart','orders','order','profile'].includes(page)) return 'login';
  if (role==='customer' && ['login','signup'].includes(page)) return 'home';
  return page;
}
function navTo(page,opts={}){
  page=portalPage(page);
  if(page==='cart'){
    window.location.href='/customer/cart.html';
    return;
  }
  if(page==='explore'){
    window.location.href='/customer/menu.html';
    return;
  }
  if(['pools','forward','loyalty'].includes(page)){
    window.location.href='/customer/menu.html';
    return;
  }
  pendingPickup=null;
  if(state.dish)closeDish();
  state.page=page;
  if(opts.stallId!==undefined)state.stallId=opts.stallId;
  if(opts.orderId!==undefined)state.orderId=opts.orderId;
  if(opts.selectedCourt!==undefined)state.selectedCourt=opts.selectedCourt;
  if(opts.focusStalls!==undefined)state.focusStalls=opts.focusStalls;
  state.mobileOpen=false;
  window.history.replaceState(null,'',`#${page}${page==='stall'&&state.stallId?'/'+state.stallId:''}${page==='order'&&state.orderId?'/'+state.orderId:''}`);
  if(!opts.focusStalls)window.scrollTo({top:0,behavior:'instant'});
  return render();
}
function navItem(page, label) {
  if (page === 'explore') return `<a class="nav-link" href="/customer/menu.html">${label}</a>`;
  if (page === 'orders') return `<a class="nav-link ${state.page === page ? 'active' : ''}" href="/customer/orders.html">${label}</a>`; // ← add this
  return `<button class="nav-link ${state.page===page?'active':''}" data-page="${page}">${label}</button>`;
}
function shell(content){
  const user=state.user,role=user?.role;
  const customerNav=`${navItem('home','Home')}${navItem('explore','Food Stalls')}${navItem('how','How It Works')}${role==='customer'?navItem('orders','Orders'):''}`;
  const mainNav=role==='vendor'?`${navItem('vendor','Vendor Desk')}${user.stallId?'<a class="nav-link" href="/vendor/dashboard.html">Stall Orders</a>':''}<a class="nav-link" href="/vendor/reviews.html">Reviews</a>${navItem('profile','My Profile')}${navItem('how','How It Works')}`:role==='admin'?`<a class="nav-link" href="/index.html">Home</a><a class="nav-link" href="/admin.html#stalls">Food Stalls</a>${navItem('how','How It Works')}<a class="nav-link" href="/admin.html#orders">Orders</a><a class="nav-link" href="/admin.html#overview">Admin</a>`:role==='staff'?`${navItem('profile','My Profile')}${navItem('how','How It Works')}`:`${customerNav}${!user?`<button class="nav-link nav-auth" data-page="login">Sign In</button><button class="nav-link nav-auth" data-page="signup">Sign Up</button>`:''}`;
  return `<div class="topbar">MADE FOR SP STUDENTS & STAFF <span>|</span> ORDER TOGETHER, SAVE MORE <span>|</span> COLLECT AT YOUR CAMPUS CANTEEN</div>
  <header class="site-header"><div class="container header-inner">
    <button class="brand" data-page="${role==='vendor'?'vendor':role==='admin'?'admin':role==='staff'?'profile':'home'}" aria-label="Makan Liao homepage"><img src="/makan-app/makan-liao-logo.png" alt="Makan Liao?" /></button>
    <nav class="nav-links ${state.mobileOpen?'open':''}" aria-label="Main navigation">${mainNav}</nav>
    <div class="header-actions">${!role||role==='customer'?`<button class="icon-btn header-search" data-action="focusSearch" title="Search stalls" aria-label="Search stalls">${ico('search')}</button>`:''}
${user?`<button type="button" class="icon-btn pickup-bell" aria-label="Pickup notifications" aria-expanded="false" aria-controls="pickup-list"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20a2 2 0 0 0 4 0"/></svg><span class="pickup-count"></span></button><section id="pickup-list" aria-label="Pickup notifications" hidden></section>`:''}${role==='customer'?`<button class="icon-btn" data-page="cart" aria-label="Shopping cart">${ico('basket')}${state.cartCount?`<span class="cart-count">${state.cartCount}</span>`:''}</button>`:''}
    ${user?`<button class="avatar-btn" data-page="profile" title="My profile"><span class="avatar">${user.avatarUrl?`<img src="${esc(user.avatarUrl)}" alt="" />`:esc(user.displayName.charAt(0).toUpperCase())}</span><span class="username">${esc(user.displayName.split(' ')[0])}</span></button>`:`<button class="btn btn-outline btn-sm" data-page="login">Sign In</button><button class="btn btn-sm signup-nav" data-page="signup">Sign Up</button>`}
    ${user&&(state.page!=='profile'||role==='vendor')?`<button class="btn btn-outline btn-sm" data-action="logout">Sign out</button>`:''}<button class="icon-btn mobile-menu" data-action="toggleMenu" aria-label="Toggle menu">${ico('menu')}</button></div>
  </div></header><main class="main" id="content">${content}</main>
  <footer class="site-footer"><div class="container footer-inner"><button class="footer-brand" data-page="home"><img src="/makan-app/makan-liao-logo.png" alt="Makan Liao?"/></button><span class="footer-brief">A campus food ordering platform for Singapore Polytechnic students and staff.</span><div class="footer-links"><button data-info="about">About</button><button data-info="help">Help & Support</button><button data-info="terms">Terms</button><button data-info="privacy">Privacy</button></div></div></footer>`;
}
const introCards=[['shop','Campus Stalls','Your favourite food, all in one place.'],['clock','Order Ahead','Pick a collection time that suits you.'],['receipt','Order Tracking','Follow your order until it is ready for pickup.']];
const featuredStallPhotos=['stalls/stall_19.webp','stalls/stall_17.webp','stalls/stall_21.webp'];
function foodImageFor(label=''){const text=String(label).toLowerCase();return /burger|western|sandwich|bun|toast|bake|pizza|pastry/.test(text)?'burger.webp':/noodle|mee|laksa|pasta|udon|wok|ramen|soup/.test(text)?'prawn-noodles.webp':'chicken-rice.webp';}
function imageForItem(item){
  const path=window.MakanMenuReference?.imageFor(item,item?.stall_name) || item?.image_path || foodImageFor(item?.name||'food');
  return `/makan-app/media/${encodeURI(path)}`;
}
function homeHero(){return `<div class="campaign-section"><section class="campaign-hero"><div class="campaign-content"><div class="eyebrow campaign-eyebrow"><span></span> GOOD FOOD, RIGHT ON CAMPUS</div><h1>CRAVING FOR <strong>SMTH?</strong></h1><div class="hero-brush" aria-hidden="true"></div><p>Browse FC6 stalls, order ahead and collect at your preferred pickup time.</p><div class="hero-actions"><button data-page="explore" class="btn">Explore Food Stalls ${ico('arrow')}</button><button class="btn btn-outline" data-page="how">How It Works</button></div></div><div class="campaign-photo" role="img" aria-label="Chicken rice, noodles and iced milk tea" ><img src="/makan-app/media/hero-food.webp" alt="Chicken rice, noodles and iced tea"/></div></section>
  <form class="home-search" id="homeSearchForm"><div class="home-court-select">${ico('pin')}<select name="courtId" aria-label="Choose food court"><option value="0">SP Food Courts</option>${state.courts.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>${ico('down')}</div><div class="home-search-divider"></div><div class="home-search-input">${ico('search')}<input type="search" name="search" maxlength="100" placeholder="Search for stalls, dishes or cuisines..." aria-label="Search stalls dishes or cuisines"/></div><button class="btn btn-sm" type="submit">Search</button></form>
  <div class="info-benefits">${introCards.map(([i,title,detail])=>`<div class="benefit"><span class="benefit-icon">${ico(i)}</span><div><strong>${title}</strong><small>${detail}</small></div></div>`).join('')}</div></div>`;}
function homePage(){
  const heroStalls=[
  {id:8, name:'Japanese Food', cuisine:'Japanese', court_name:'Food Court 6'},
  {id:6, name:'Canopy Greens', cuisine:'Healthy Bowls', court_name:'Food Court 6'},
  {id:10, name:'Hello Handmade Noodles', cuisine:'Noodles', court_name:'Food Court 6'},
];
  const tileCats=[['Local','bowl'],['Asian','cloche'],['Western','burger'],['Vegetarian','leaf'],['Beverages','drink'],['Snacks & Desserts','cupcake']];
  return `${homeHero()}<div class="container home-sections"><section class="home-featured"><div class="section-top"><div><h2 class="section-title">Featured Stalls</h2><p class="section-sub">Popular picks from SP canteens.</p></div><button class="text-action" data-page="explore">View All Stalls ${ico('arrow')}</button></div><div class="home-stall-grid">${heroStalls.map((stall,i)=>`<button data-stall="${stall.id}" class="home-stall-card"><div class="home-stall-photo"><img src="/makan-app/media/${featuredStallPhotos[i]}" alt="${esc(stall.name)} speciality"/><span class="photo-label">Food Court 6</span></div><div class="home-stall-info"><div><h3>${esc(stall.name)}</h3><p>${esc(stall.cuisine)} <span>·</span> ${esc(stall.court_name)}</p></div><span class="round-arrow">${ico('arrow')}</span></div></button>`).join('')}</div></section>
  <section class="home-cuisines"><div class="section-top"><div><h2 class="section-title">Browse by Cuisine</h2><p class="section-sub">Find something you love, faster.</p></div></div><div class="home-cuisine-grid">${tileCats.map(([name,ic])=>`<button type="button" class="cuisine-tile" data-homecuisine="${esc(name)}">${ico(ic)}<strong>${name}</strong></button>`).join('')}</div></section>
  <section class="pool-banner"><div class="pool-banner-image"><img src="/makan-app/media/food-pool-pack.webp" alt="Meals packed for pickup"/></div><div class="pool-banner-copy"><h2>Order Ahead. Collect On Time.</h2><p>Choose a FC6 stall, add your meal and select a pickup window. Pay at pickup.</p><button class="btn btn-sm" data-page="explore">Explore FC6 ${ico('arrow')}</button></div></section>
  </div>`;
}
function infoPage(){
  const pages={
    about:['About Makan Liao?','Makan Liao? brings campus food discovery, pre-ordering and pickup tracking into one place. Explore food courts, browse menus, choose a collection time and follow your order from confirmation to pickup.'],
    help:['Help & Support','To place an order, sign in as a customer, browse a stall and add your meal to the basket. Choose an available pickup slot, confirm your order, then check My Orders for status updates.'],
    terms:['Terms of Use','Makan Liao? is a student-built demonstration, not an official Singapore Polytechnic canteen ordering service. Menu images and descriptions may be based on photographed references or illustrative data, and stall prices and availability are not verified with operators. Orders placed here do not reserve meals at physical canteens. Do not use institutional passwords or enter sensitive payment information.'],
    privacy:['Privacy & Data','Account details, sessions, orders and profile changes are stored in the configured PostgreSQL database. This service does not use Singapore Polytechnic single sign-on or an external payment provider. Avoid entering sensitive payment or personal information. Contact the project team for questions about the handling of stored information.'],
  };
  const [title,body]=pages[state.infoTab]||pages.about;
  return `<div class="container"><div class="page-head"><span class="overline">MAKAN LIAO?</span><h1>${esc(title)}</h1><p>${esc(body)}</p></div><div class="panel" style="max-width:720px"><h2 style="font-size:23px">Explore the platform</h2><p>Explore stalls, manage your account and follow order progress with tools designed for campus pickup.</p><div class="flex-wrap"><button class="btn" data-page="explore">Explore Food Stalls ${ico('arrow')}</button><button class="btn btn-outline" data-page="how">How It Works</button></div></div></div>`;
}
async function guideRequest(body) {
  const headers={Accept:'application/json'};
  if(body){headers['Content-Type']='application/json';headers['X-CSRF-Token']=state.csrf||'';}
  const response=await fetch('/api/how-it-works',{method:body?'PUT':'GET',credentials:'same-origin',cache:'no-store',headers,...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Unable to load or save instructions.');
  return result;
}
function howPage(guide){
  const admin=state.user?.role==='admin';
  const vendor=state.user?.role==='vendor';
  const field=(name,label,value,max,multiline=false)=>`<div class="form-field"><label for="guide-${name}">${esc(label)}</label>${multiline?`<textarea id="guide-${name}" name="${name}" required maxlength="${max}" rows="3">${esc(value)}</textarea>`:`<input id="guide-${name}" name="${name}" required maxlength="${max}" value="${esc(value)}">`}</div>`;
  const editor=admin?`<details class="panel" style="margin-bottom:24px"><summary class="btn btn-secondary" style="cursor:pointer;width:max-content">${ico('edit')} Edit instructions</summary><form id="howGuideForm" style="margin-top:20px"><h2>Manage How It Works</h2><p>Saved changes are published to the shared customer and vendor guide. Only administrators can edit this content.</p><input type="hidden" name="revision" value="${esc(guide.revision)}">${field('heading','Page heading',guide.heading,120)}${field('intro','Introduction',guide.intro,600,true)}<div class="how-page-grid">${guide.steps.map((step,i)=>`<section class="how-page-card" style="padding:20px"><h3>Step ${i+1}</h3>${field('title'+i,'Title',step.title,100)}${field('desc'+i,'Description',step.description,800,true)}</section>`).join('')}</div>${field('bannerTitle','Closing heading',guide.bannerTitle,120)}${field('bannerText','Closing message',guide.bannerText,600,true)}<p id="guide-save-status" role="status" aria-live="polite"></p><div class="flex-wrap"><button class="btn" type="submit">Save &amp; publish ${ico('check')}</button><button class="btn btn-outline" type="reset">Discard edits</button></div></form></details>`:'';
  const back=admin?'<a class="btn" href="/admin.html#overview">Back to Admin Dashboard</a>':vendor?'<a class="btn" href="/vendor/home.html">Back to Vendor Desk</a>':state.user?.role==='staff'?'<button class="btn" data-page="profile">Back to My Profile</button>':`<button class="btn" data-page="explore">Explore Food Stalls ${ico('arrow')}</button>`;
  return `<div class="container"><div class="page-head"><span class="overline">SIMPLE, FAST, CAMPUS-FRIENDLY</span><h1>${esc(guide.heading)}</h1><p style="white-space:pre-line">${esc(guide.intro)}</p></div>${editor}<div class="how-page-grid">${guide.steps.map((step,i)=>`<article class="how-page-card"><span>${String(i+1).padStart(2,'0')}</span><h2>${esc(step.title)}</h2><p style="white-space:pre-line">${esc(step.description)}</p></article>`).join('')}</div><div class="pool-banner compact"><div class="pool-banner-image"><img src="/makan-app/media/food-pool-pack.webp" alt="Takeaway meals"/></div><div class="pool-banner-copy"><h2>${esc(guide.bannerTitle)}</h2><p style="white-space:pre-line">${esc(guide.bannerText)}</p>${back}</div></div></div>`;
}
function courtCard(c,i){return `<button class="court-card" data-court="${c.id}" aria-label="Browse ${esc(c.name)}"><div class="court-art court-photo"><img src="/makan-app/media/${esc(c.image_path||`courts/fc${c.id}.webp`)}" alt="${esc(c.name)} dining area" loading="lazy"/></div><div><h3>${esc(c.name)}</h3><span>${c.stall_count} stalls ${ico('chevron','class="chevron"')}</span></div></button>`;}
function stallCard(s){return `<article class="stall-card"><button data-stall="${s.id}" class="stall-cover branded-stall-cover" aria-label="Open ${esc(s.name)} menu"><img src="/makan-app/media/${esc(s.image_path||`stalls/stall_${String(s.id).padStart(2,'0')}.webp`)}" alt="Food speciality at ${esc(s.name)}" loading="lazy"/><span class="stall-photo-logo">${esc(s.name)}</span></button><div class="stall-body"><div class="stall-topline"><span class="tag">${esc(s.cuisine)}</span>${s.is_open===null?'<span class="tag tag-grey">Hours not confirmed</span>':s.is_open?'<span class="tag tag-green">Accepting orders</span>':'<span class="tag tag-grey">Temporarily closed</span>'}</div><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p><div class="stall-foot"><span>${esc(s.court_name)} · ${s.item_count} items</span><button class="mini-arrow" data-stall="${s.id}">View menu ${ico('arrow')}</button></div></div></article>`;}
function featuredCard(item){return `<article class="featured-card"><div class="featured-art tone-${accent(item.accent)}">${ico(mealIcon(item.name))}</div><div style="display:flex;flex-direction:column;flex:1"><h3>${esc(item.name)}</h3><p>${esc(item.stall_name)}</p><div class="featured-foot"><strong>${money(item.price_cents)}</strong><button class="btn btn-sm btn-secondary" data-stall="${item.stall_id}">View menu ${ico('chevron')}</button></div></div></article>`;}
function filterCards(){
  let stalls=state.stalls;
  if(state.selectedCourt)stalls=stalls.filter(s=>s.food_court_id===state.selectedCourt);
  if(state.query)stalls=stalls.filter(s=>`${s.name} ${s.cuisine} ${s.court_name} ${s.description} ${s.menu_search||''}`.toLowerCase().includes(state.query.toLowerCase()));
  if(state.cuisine!=='All') {
    const bucket={Local:/local|rice|chinese|laksa/i,Asian:/asian|noodle|wok|japanese|indian|korean|chinese|laksa/i,Western:/western|sandwich|italian|breakfast/i,Vegetarian:/vegetarian|healthy|bowls|salad/i,Beverages:/drink|beverage|coffee|juice/i,'Snacks & Desserts':/bakery|snack|dessert|breakfast|drink/i};
    stalls=stalls.filter(s=>bucket[state.cuisine]?bucket[state.cuisine].test(s.cuisine+' '+s.description+' '+s.name):s.cuisine===state.cuisine);
  }
  return stalls;
}
function explorePage(){
  const cuisines=['All',...new Set(state.stalls.filter(s=>!state.selectedCourt||s.food_court_id===state.selectedCourt).map(s=>s.cuisine))];
  if(state.cuisine!=='All'&&!cuisines.includes(state.cuisine))cuisines.splice(1,0,state.cuisine);
  const filtered=filterCards();const court=state.courts.find(c=>c.id===state.selectedCourt);
  return `<div class="container"><div class="page-head"><div class="overline">FIND YOUR NEXT FAVOURITE</div><h1>${court?esc(court.name):'Explore Food Stalls'}</h1><p>Browse our six fictional SP food courts, discover different cuisines and order for pickup.</p></div>
  <section class="section"><div class="section-top"><div><h2 class="section-title">Explore All Food Courts</h2><p class="section-sub">Find the participating stalls in each location.</p></div>${state.selectedCourt?`<button class="text-action" data-action="clearCourt">View all food courts ${ico('arrow')}</button>`:''}</div><div class="court-grid">${state.courts.map(courtCard).join('')}</div></section>
  <section id="stall-list" class="section"><div class="section-top"><div><h2 class="section-title">${court?esc(court.name)+' Stalls':'All Food Stalls'}</h2><p class="section-sub">Menus, prices, availability and ordering in one place.</p></div><span class="result-count">${filtered.length} stalls found</span></div>
  <form id="searchForm" class="search-panel"><span class="search-icon">${ico('search')}</span><input id="searchInput" type="search" name="search" aria-label="Search stalls" placeholder="Search for a stall or cuisine" value="${esc(state.query)}" /><button type="submit" class="btn btn-sm">Search ${ico('arrow')}</button></form>
  <div class="filter-row">${cuisines.map(c=>`<button class="chip ${state.cuisine===c?'active':''}" data-cuisine="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  ${filtered.length?`<div class="stall-grid">${filtered.map(stallCard).join('')}</div>`:empty('No matching stalls','Try another search or choose a different food court.','explore','See all stalls')}</section></div>`;
}
function empty(title,message,page='explore',action='Explore stalls'){return `<div class="empty-state">${ico('basket')}<h3>${esc(title)}</h3><p>${esc(message)}</p><button class="btn btn-sm" data-page="${page}">${esc(action)} ${ico('arrow')}</button></div>`;}
function crumbs(items,courtId){return `<div class="breadcrumbs"><button type="button" class="back-nav" data-court-back="${Number(courtId)||0}" aria-label="Go back to food court stalls">${ico('back')} Back to stalls</button><button data-page="explore">Explore</button>${items.map(i=>`<span>/</span><span>${esc(i)}</span>`).join('')}</div>`;}
function menuCard(item){return `<article class="menu-card ${!item.is_available?'menu-unavailable':''}"><div class="menu-food-photo"><img src="${imageForItem(item)}" alt="${esc(item.name)}"/><span class="tag">${esc(item.category)}</span></div><div class="menu-card-inner">${item.is_featured?`<span class="tag tag-red">Popular choice</span>`:''}<h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><div class="menu-bottom"><strong>${money(item.price_cents)}</strong><div class="dish-card-actions"><button class="btn btn-sm btn-secondary dish-preview-trigger" ${item.is_available?'':'disabled'} data-dish="${item.id}" aria-label="See details and customise ${esc(item.name)}">${ico('utensils')} Details</button><button class="btn btn-sm" ${item.is_available?'':'disabled'} data-add="${item.id}">${item.is_available?`${ico('plus')} Add`:'Sold Out'}</button></div></div></div></article>`;}
function stallPage(detail){const s=detail.stall,menu=detail.menu;
  const groups=[...new Set(menu.map(i=>i.category))];
  return `<div class="container">${crumbs([s.court_name,s.name],s.food_court_id)}<div class="stall-hero"><div class="stall-hero-content"><div class="flex-wrap"><span class="tag">${esc(s.cuisine)}</span>${s.is_open===null?'<span class="tag tag-grey">Hours not confirmed</span>':s.is_open?'<span class="tag tag-green">Accepting orders</span>':'<span class="tag tag-grey">Currently closed</span>'}</div><h1>${esc(s.name)}</h1><p>${esc(s.description)}</p><div class="flex-wrap"><span class="tag">${ico('pin')} ${esc(s.court_name)}</span><span class="tag">${ico('clock')} Pre-order & collect</span><span class="tag">Pay at pickup</span></div></div><div class="stall-hero-art stall-hero-photo"><img src="/makan-app/media/${esc(s.image_path||`stalls/stall_${String(s.id).padStart(2,'0')}.webp`)}" alt="${esc(s.name)} food photography" loading="eager" /></div></div>
  <div class="menu-layout"><div><div class="section-top"><div><p class="section-kicker">Made for your break</p><h2 class="section-title">The menu</h2><p class="section-sub">Prices shown in SGD. Availability can change.</p></div></div>${groups.map(g=>`<section class="section" style="margin-bottom:30px"><h3 style="font-size:16px;font-weight:900">${esc(g)}</h3><div class="menu-grid">${menu.filter(i=>i.category===g).map(menuCard).join('')}</div></section>`).join('')}</div>
  <aside class="sidebar-card"><h3>How pickup works</h3><p>Choose your meal now and select an available collection time at checkout.</p><div class="info-line">${ico('calendar')} Choose an available slot</div><div class="info-line">${ico('pin')} ${esc(s.court_name)}</div><div class="info-line">${ico('bag')} Pay directly at the stall</div><div style="height:19px"></div><button class="btn btn-wide" data-page="${state.user?.role==='customer'?'cart':'login'}">${state.user?.role==='customer'?'View your basket':'Sign in to order'} ${ico('arrow')}</button><p class="help-note">One stall per order. For multiple stalls, place separate orders.</p></aside></div></div>`;
}
function formatSelections(sel){
  if(!sel||!sel.size)return 'Regular portion';
  return `${esc(titleCase(sel.size))}${sel.addons?.length?' · '+(sel.addonLabels||sel.addons).map(x=>esc(titleCase(x))).join(', '):''}`;
}
let dishRequestId=0;
let dishCloseTimer=null;
let dishOpeningButton=null;
async function openDish(id,trigger){
  const turn=++dishRequestId;
  if(dishCloseTimer){clearTimeout(dishCloseTimer);dishCloseTimer=null;}
  if(!document.body.classList.contains('dish-open') && trigger?.isConnected)dishOpeningButton=trigger;
  trigger?.classList.add('dish-launching');
  // Keep the cutlery spin visible even with a very fast cached response.
  if(trigger)setTimeout(()=>trigger.classList.remove('dish-launching'),470);
  const details=await request(`/api/menu/${id}/details`);
  if(turn!==dishRequestId)return;
  state.dish={...details,selection:{size:'regular',addons:[]},quantity:1};
  renderDish();
  $('#dish-dialog')?.focus({preventScroll:true});
}
function renderDish(){
  if(!state.dish)return;
  const previous=$('.dish-panel-scroll');const prevScroll=previous?.scrollTop||0;const updating=!!previous;
  const focused=document.activeElement;
  const restoreFocus=updating && focused?.closest?.('#dish-dialog') ? {
    action:focused.dataset.action, size:focused.dataset.dishsize, addon:focused.dataset.dishaddon
  } : null;
  const {item,details:meta,recommendations,selection,quantity}=state.dish;
  const size=meta.sizes.find(x=>x.id===selection.size)||meta.sizes[0];
  const sizeIsDemo=size.isDemo===true; // Never submit a demo surcharge to live checkout.
  const selectedExtras=meta.addons.filter(x=>selection.addons.includes(x.id));
  const unit=item.price_cents+size.extraCents+selectedExtras.reduce((sum,x)=>sum+x.extraCents,0);
  // Nutrition values are estimates for a REGULAR serving only. Do not invent upsized values.
  const calories=meta.nutrition ? meta.nutrition.calories : null;
  const nutritionGrid=meta.nutrition ? `<div class="nutrition-title">Nutrition at a glance <span>estimated values (regular serving)</span></div><div class="nutrition-grid">${[['Calories',meta.nutrition.calories,'kcal'],['Protein',meta.nutrition.proteinG,'g'],['Carbs',meta.nutrition.carbsG,'g'],['Fat',meta.nutrition.fatG,'g']].map(([label,value,unit])=>`<div><strong>${value}<small>${unit}</small></strong><span>${label}</span></div>`).join('')}</div><p class="dish-disclaimer">Nutrition is estimated and may vary from the prepared dish. Ingredient quantities, calories and allergens can differ; confirm with the stall.</p>` : '<p class="dish-disclaimer">Nutrition details have not been supplied or verified for this dish. Ask the stall about ingredients and allergens.</p>';
  const allergenList=[...new Set([...meta.allergens,...selectedExtras.flatMap(x=>x.allergens)])];
  const content=`<div class="dish-panel" id="dish-dialog" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="dish-title">
  <div class="dish-panel-head"><span class="eyebrow">GOOD FOOD, MADE YOUR WAY</span><button type="button" class="dish-close" data-action="closeDish" aria-label="Close dish details">${ico('close')}</button></div>
  <div class="dish-panel-scroll"><div class="dish-intro"><div class="dish-photo-wrap"><img src="${imageForItem(item)}" alt="${esc(item.name)}" /><div class="dish-photo-sticker">${ico('utensils')} Pick your perfect plate</div></div><div class="dish-about"><span class="tag tag-red">${esc(item.category)}</span><div class="dish-time">${ico('clock')} About ${meta.prepMinutes} min to prepare</div><h2 id="dish-title">${esc(item.name)}</h2><p>${esc(item.description)}</p><strong class="dish-from">From ${money(item.price_cents)}</strong>${nutritionGrid}</div></div>
  <div class="dish-options"><section class="dish-section"><div class="dish-section-heading"><h3>Choose your size</h3><span>01</span></div><div class="dish-size-grid">${meta.sizes.map(v=>`<button type="button" class="dish-size ${selection.size===v.id?'selected':''}" data-dishsize="${v.id}" aria-pressed="${selection.size===v.id}"><strong>${esc(v.label)}</strong><span>${v.isDemo?'Unavailable':v.extraCents?`+${money(v.extraCents)}`:'Included'}</span></button>`).join('')}</div>${meta.sizes.some(v=>v.isDemo)?'<p class="dish-size-note">Large and Sharing are not available for ordering at the moment.</p>':''}</section>
  ${meta.addons.length?`<section class="dish-section"><div class="dish-section-heading"><h3>Make it yours</h3><span>02 · choose up to 3</span></div><div class="dish-addon-grid">${meta.addons.map(v=>`<label class="dish-addon ${selection.addons.includes(v.id)?'selected':''}"><input type="checkbox" data-dishaddon="${v.id}" ${selection.addons.includes(v.id)?'checked':''}/><span class="addon-symbol">${ico(v.id==='greens'?'leaf':v.id==='cheese'?'sandwich':v.id==='egg'?'bowl':v.id==='pearls'?'drink':'plus')}</span><span class="addon-label"><strong>${esc(v.label)}</strong><small>${v.isDemo?'Availability not confirmed':`+${money(v.extraCents)}`}</small></span></label>`).join('')}</div>${meta.addons.some(v=>v.isDemo)?'<p class="dish-disclaimer">Suggestions are not confirmed by the stall. Their calories are excluded from the estimate and no extra fee is added.</p>':''}</section>`:''}
  <section class="dish-section"><div class="dish-section-heading"><h3>Good to know</h3><span>03</span></div><div class="dish-facts"><div>${ico('clock')} <span>Preparation: approx. ${meta.prepMinutes} min<br><small>Pickup slot selected at checkout</small></span></div><div>${ico('info')} <span>${calories===null?'Nutrition not verified':`Estimated regular serving: <b>${calories} kcal</b>`}<br><small>Allergens unverified · ask the stall</small></span></div><div>${ico('receipt')} <span>Pickup orders<br><small>Add your chosen meal to your basket, then select a collection time.</small></span></div></div></section></div>
  <section class="dish-recos"><div class="dish-section-heading"><h3>You might also like</h3><span>From the same stall</span></div><div class="dish-reco-grid">${recommendations.map(r=>`<button type="button" class="dish-reco" data-dish="${r.id}"><img src="${imageForItem(r)}" alt=""/><span><b>${esc(r.name)}</b><small>${money(r.price_cents)}</small></span>${ico('chevron')}</button>`).join('')}</div></section>
  </div><div class="dish-panel-footer"><div class="dish-qty"><button data-action="dishMinus" type="button" aria-label="Decrease quantity">${ico('minus')}</button><strong>${quantity}</strong><button data-action="dishPlus" type="button" aria-label="Increase quantity">${ico('plus')}</button></div><div class="dish-total"><span>${sizeIsDemo?'Not available · ':''}${esc(size.label)}${selection.addons.length?' + '+selection.addons.length+' extra'+(selection.addons.length>1?'s':''):''}</span><b>${sizeIsDemo?'Price unavailable':money(unit*quantity)}</b></div><button type="button" class="btn dish-cart-cta" data-action="dishAdd" ${sizeIsDemo?'disabled aria-disabled="true" title="Size price has not been verified for checkout"':''}>${sizeIsDemo?'Unavailable':'Add to basket '+ico('arrow')}</button></div></div>`;
  $('#modal-root').innerHTML=`<div class="dish-scrim ${updating?'dish-steady':''}" data-action="closeDish">${content}</div>`;
  const next=$('.dish-panel-scroll');if(next)next.scrollTop=prevScroll;
  if(restoreFocus){
    let nextControl=null;
    if(restoreFocus.action)nextControl=[...document.querySelectorAll('#dish-dialog [data-action]')].find(x=>x.dataset.action===restoreFocus.action);
    if(restoreFocus.size)nextControl=[...document.querySelectorAll('#dish-dialog [data-dishsize]')].find(x=>x.dataset.dishsize===restoreFocus.size);
    if(restoreFocus.addon)nextControl=[...document.querySelectorAll('#dish-dialog [data-dishaddon]')].find(x=>x.dataset.dishaddon===restoreFocus.addon);
    nextControl?.focus({preventScroll:true});
  }
  document.body.classList.add('dish-open');
}
function closeDish(){
  ++dishRequestId;state.dish=null;
  const scrim=$('#modal-root .dish-scrim');
  if(dishCloseTimer){clearTimeout(dishCloseTimer);dishCloseTimer=null;}
  const finish=()=>{
    $('#modal-root').innerHTML='';document.body.classList.remove('dish-open');
    if(dishOpeningButton?.isConnected)dishOpeningButton.focus({preventScroll:true});
    dishOpeningButton=null;dishCloseTimer=null;
  };
  if(scrim && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    scrim.classList.add('dish-closing');
    dishCloseTimer=setTimeout(finish,210);
  }else finish();
}
async function addCustomDish(){
  const d=state.dish;if(!d)return;
  const selectedSize=d.details.sizes.find(x=>x.id===d.selection.size);
  if(selectedSize?.isDemo){toast('Large and Sharing cannot be ordered until the stall confirms their availability and prices.',true);return;}
  if(state.user?.role!=='customer'){closeDish();toast('Sign in as a customer to order.');navTo('login');return;}
  const body={itemId:d.item.id,quantity:d.quantity,selections:d.selection};
  await request('/api/cart/items',{method:'POST',body});
  closeDish();await showAdded(d.item.id);
}
function loginPage(){return `<section class="premium-auth-shell"><div class="container premium-auth-stage"><section class="auth-wrap premium-auth"><div class="auth-art"><div><img class="auth-logo" src="/makan-app/makan-liao-logo.png" alt="Makan Liao?"/><div class="overline">CAMPUS FOOD, SORTED.</div><h1>Your next break <span>starts here.</span></h1><p>Sign in to pre-order your favourites, manage pickup times or run your participating food stall.</p></div><img class="premium-auth-chef" src="/makan-app/media/review-chef.webp" alt=""/><div class="quote">Designed for Singapore Polytechnic students, staff and participating vendors.</div></div><div class="auth-form"><div class="premium-auth-tabs" aria-label="Account access"><button type="button" data-page="login" class="active" aria-current="page">${ico('user')} Sign in</button><button type="button" data-page="signup" class="" >${ico('user')} Create account</button></div><div class="overline">Welcome back</div><h2>Sign in to Makan Liao.</h2><p>Sign in with your registered Makan Liao? account.</p><form id="loginForm"><div class="form-field"><label for="login-email">Email address</label><input id="login-email" type="email" name="email" autocomplete="username" placeholder="you@example.com" required maxlength="254" /></div><div class="form-field"><label for="login-password">Password</label><input id="login-password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" required /><span class="form-help">Use your own account password.</span></div><button class="btn btn-wide" type="submit">Sign in ${ico('arrow')}</button></form><p class="auth-switch">New to Makan Liao? <button data-page="signup">Create a customer account ${ico('arrow')}</button></p><p class="help-note">Customer accounts may sign up here. Vendor and administrator access is assigned by the team.</p></div></section></div></section>`;}
function signupPage(){return `<section class="premium-auth-shell"><div class="container premium-auth-stage"><section class="auth-wrap premium-auth"><div class="auth-art"><div><img class="auth-logo" src="/makan-app/makan-liao-logo.png" alt="Makan Liao?"/><div class="overline">YOUR NEXT BREAK STARTS HERE</div><h1>Good food, <span>on your time.</span></h1><p>Create a customer account to browse FC6 stalls, order ahead and track your meals.</p></div><img class="premium-auth-chef" src="/makan-app/media/review-chef.webp" alt=""/><div class="quote">For Singapore Polytechnic students and staff.</div></div><div class="auth-form"><div class="premium-auth-tabs" aria-label="Account access"><button type="button" data-page="login" class="" >${ico('user')} Sign in</button><button type="button" data-page="signup" class="active" aria-current="page">${ico('user')} Create account</button></div><div class="overline">JOIN MAKAN LIAO</div><h2>Create an Account</h2><p>Use your registered email and a secure password. This is not connected to SP Single Sign-On.</p><form id="signupForm"><div class="form-field"><label for="signup-name">Full name</label><input id="signup-name" name="displayName" autocomplete="name" required minlength="2" maxlength="70" placeholder="Your full name"/></div><div class="form-field"><label for="signup-email">Email address</label><input id="signup-email" type="email" name="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"/></div><div class="form-field"><label for="signup-password">Password</label><input id="signup-password" type="password" name="password" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="8+ characters with uppercase, lowercase, number and symbol"/></div><div class="form-field"><label for="signup-confirm">Confirm password</label><input id="signup-confirm" type="password" name="confirm" autocomplete="new-password" required minlength="10" maxlength="128" placeholder="Repeat your password"/></div><button type="submit" class="btn btn-wide">Create Account ${ico('arrow')}</button></form><p class="auth-switch">Already registered? <button data-page="login">Sign in instead ${ico('arrow')}</button></p><p class="help-note">Vendor and administrator accounts are managed by the platform.</p></div></section></div></section>`;}
function profilePage(){const u=state.user;
  const qrCard=u.role==='customer'?'<section class="panel"><h2>Pickup QR codes</h2><p>When your order is ready, show its pickup QR to the vendor for secure collection.</p><a class="btn btn-secondary" href="/makan-app/pickup-qr.html">View ready orders &amp; QR codes</a></section>':'';
  return `<div class="container premium-profile premium-profile-v2">
  <section class="panel premium-profile-hero">
    <div class="premium-profile-identity"><div class="profile-avatar" id="profile-avatar-display">${u.avatarUrl?`<img src="${esc(u.avatarUrl)}" alt="Your saved profile photo" />`:esc(u.displayName.charAt(0).toUpperCase())}</div><div class="premium-profile-name"><h2>${esc(u.displayName)}</h2><p class="muted tiny">${esc(u.email)}</p><span class="role-chip">${ico('user')} ${esc(titleCase(u.role))} account</span></div></div>
    <div class="premium-profile-heading"><div class="overline">Account settings</div><h1>My Profile</h1><p>Manage your account details and platform access.</p></div>
    <div class="premium-profile-illustration"><img src="/makan-app/media/profile-card.svg" alt="" aria-hidden="true" /></div>
  </section>
  <aside class="side-nav"><button class="active">${ico('user')} My details</button><button data-page="${u.role==='customer'?'orders':u.role==='vendor'?'vendor':u.role==='admin'?'admin':'profile'}">${ico('receipt')} ${u.role==='customer'?'My orders':u.role==='vendor'?'Vendor dashboard':u.role==='admin'?'Admin dashboard':'My account'}</button><button data-action="logout">${ico('logout')} Sign out</button></aside>
  <div class="premium-profile-columns"><div class="premium-profile-main"><section class="panel premium-personal-details"><div class="panel-header"><div><div class="premium-profile-kicker">Account details</div><h2>Personal details</h2><p>Changes are saved to the database.</p></div></div><form id="profileForm"><div class="form-field"><label for="profile-name">Display name</label><input id="profile-name" name="displayName" value="${esc(u.displayName)}" required minlength="2" maxlength="70" /></div><div class="form-field"><label for="profile-email">Email address</label><input id="profile-email" value="${esc(u.email)}" disabled /><span class="form-help">Email address is managed by the account administrator in this demo.</span></div><div class="form-field"><label for="profile-phone">Phone number (optional)</label><input id="profile-phone" name="phone" value="${esc(u.phone||'')}" maxlength="20" placeholder="e.g. +65 8123 4567" /></div><button class="btn" type="submit">Save changes ${ico('check')}</button></form></section></div><div class="premium-profile-secondary">
  <section class="panel premium-profile-role"><div class="panel-header"><div><div class="premium-profile-kicker">Account access</div><h2>Role &amp; permissions</h2><p>Your current role and access on Makan Liao.</p></div></div><div class="profile-info"><div><div class="detail-label">Account role</div><div class="detail-value">${esc(titleCase(u.role))}</div></div><div><div class="detail-label">${u.role==='vendor'?'Assigned stall':'Access'}</div><div class="detail-value">${u.role==='vendor'?esc(u.stallName||'Not assigned'):u.role==='admin'?'Platform administrator':u.role==='staff'?'SP staff account':'Student / customer account'}</div></div></div></section>
  <section class="panel premium-profile-photo"><div class="panel-header"><div><div class="premium-profile-kicker">Account photo</div><h2>Profile photo</h2></div></div><div class="profile-avatar-actions"><input type="file" id="profile-avatar-input" class="profile-avatar-input" accept="image/png,image/jpeg,image/webp" aria-label="Choose profile photo" /><button type="button" class="btn btn-secondary btn-sm" data-action="changeAvatar">${ico('edit')} Change photo</button>${u.avatarUrl?'<button type="button" class="btn btn-quiet btn-sm" data-action="removeAvatar">Remove photo</button>':''}</div><p class="muted tiny">JPEG, PNG or WebP · up to 8 MB before resizing · saved to your account</p></section>
  </div></div>
  <div class="note-box profile-permission-note" role="note"><span class="profile-permission-icon" aria-hidden="true"><svg class="profile-permission-shield" viewBox="0 0 24 24" fill="none" focusable="false"><path d="M12 2.8 19.5 6.1v5.1c0 5-2.9 8.1-7.5 10.3-4.6-2.2-7.5-5.3-7.5-10.3V6.1L12 2.8Z" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/><path d="m8.65 12.1 2.4 2.4 4.6-4.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div class="profile-permission-text"><strong>Permissions notice</strong><p>Account roles and vendor stall assignments are controlled by the server. You cannot change your own permissions.</p></div></div>
  <div class="premium-profile-extras">${u.role==='customer' ? '<section class="panel"><h2>Pickup alerts</h2><p>Get a phone notification when your meal is ready.</p><button class="btn" id="pickup-enable">Enable device alerts</button> <button class="btn" id="pickup-disable">Turn off device alerts</button><p role="status" id="pickup-help"></p></section>' : ''}${qrCard}</div></div>`;
}
function cartPage(d,slots){
  if(!d.items.length)return `<div class="container"><div class="page-head"><div class="overline">Your basket</div><h1>Almost lunch time.</h1><p>Add something delicious and we'll take care of the rest.</p></div>${empty('Your basket is empty','Choose a food court and add your favourites to get started.')}</div>`;
  const firstAvailable=slots.find(s=>s.available>0);
  return `<div class="container"><div class="page-head"><div class="overline">Your basket</div><h1>Ready when you are.</h1><p>Review your items and pick a collection slot. Payment happens at the stall.</p></div><div class="checkout-steps"><span class="step-pill active">01 · Review order</span><span class="step-pill active">02 · Pickup time</span><span class="step-pill">03 · Confirmation</span></div><div class="cart-layout"><div><section class="panel"><div class="panel-header"><div><h2>${esc(d.stallName)}</h2><p>${d.count} ${d.count===1?'item':'items'} in your basket</p></div><button class="btn btn-sm btn-quiet" data-action="clearCart">Clear basket</button></div>${d.items.map(i=>`<article class="cart-item"><img class="cart-art" src="${esc(imageForItem(i))}" alt="" /><div style="flex:1"><h3>${esc(i.name)}</h3><p>${money(i.price_cents)} each ${i.is_available?'':' · Unavailable'}</p><p class="cart-customisation">${formatSelections(i.selections)}</p><div class="qty"><button data-cartqty="${i.id}" data-quantity="${i.quantity-1}" aria-label="Decrease ${esc(i.name)}">${ico('minus')}</button><span>${i.quantity}</span><button data-cartqty="${i.id}" data-quantity="${i.quantity+1}" aria-label="Increase ${esc(i.name)}">${ico('plus')}</button><button class="remove-link" data-cartremove="${i.id}">Remove</button></div></div><strong class="cart-price">${money(i.quantity*i.price_cents)}</strong></article>`).join('')}</section>
  <section class="panel"><div class="panel-header"><div><h2>Pickup details</h2><p>Available time slots for ${esc(d.stallName)}.</p></div></div>${slots.length?`<div class="slot-group" role="radiogroup" aria-label="Choose pickup time">${slots.map(s=>`<label class="slot-option"><span><input type="radio" name="pickupAt" value="${esc(s.at)}" ${s===firstAvailable?'checked':''} ${s.available<=0?'disabled':''} /> ${esc(prettyTime(s.at))}</span><small>${s.available>0?`${s.available} slots left`:'Full'}</small></label>`).join('')}</div>`:`<p class="muted">No collection slots are available while this stall is closed.</p>`}<div class="form-field" style="margin-top:19px;margin-bottom:0"><label for="pickup-notes">Order notes (optional)</label><textarea id="pickup-notes" maxlength="250" placeholder="For example, less spicy if available"></textarea><span class="form-help">Stalls may not be able to accommodate every request.</span></div></section></div>
  <aside class="sidebar-card"><h3>Order summary</h3><div class="summary-row"><span>Items (${d.count})</span><strong>${money(d.totalCents)}</strong></div><div class="summary-row"><span>Service fee</span><strong>${money(0)}</strong></div><div class="summary-row summary-total"><span>Total</span><strong>${money(d.totalCents)}</strong></div><div class="note-box" style="margin:18px 0">${ico('info')} <strong>Pay at pickup.</strong><br>No online payment is required. Confirm your order and collect it at the selected stall.</div><button class="btn btn-wide" data-action="checkout" ${!firstAvailable?'disabled':''}>Place order ${ico('arrow')}</button><p class="help-note">Pickup times are reserved when your order is successfully placed.</p></aside></div></div>`;
}
function ordersPage(orders){return `<div class="container"><div class="dashboard-head"><div><div class="overline">Your orders</div><h1>Keep tabs on your makan.</h1><p>All your pickup orders, in one place.</p></div><button class="btn btn-secondary" data-page="explore">Explore stalls ${ico('arrow')}</button></div>${orders.length?orders.map(o=>`<div class="order-row"><div><div class="flex-wrap"><strong>${esc(o.order_number)}</strong>${tagStatus(o.status)}</div><h3>${esc(o.stall_name)}</h3><p>${esc(o.court_name)} · Pickup ${esc(prettyTime(o.pickup_at))}</p></div><div class="order-actions"><strong>${money(o.total_cents)}</strong><button class="btn btn-sm btn-secondary" data-order="${o.id}">View order ${ico('chevron')}</button></div></div>`).join(''):empty('No orders yet','When you place your first order, you can track it right here.')}</div>`;}
let displayedOrderStatus;
/* Day 12: after a live order renders, refresh this form from PostgreSQL. */
async function refreshCustomerReviewDisplay() {
  const form = document.querySelector('#feedbackForm[data-order-id]');
  if (!form) return;
  const orderId = Number(form.dataset.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1) return;
  try {
    const result = await request('/api/orders/' + orderId + '/feedback');
    if (!form.isConnected) return; // Ignore an older page's network response.
    if (result.review) {
      const review = result.review;
      const card = document.createElement('section');
      card.className = 'note-box';
      card.setAttribute('role', 'status');
      card.setAttribute('aria-label', 'Your submitted review');

      const heading = document.createElement('h3');
      heading.textContent = 'Your review';
      card.append(heading);

      const rating = Number(review.rating);
      if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
        const stars = document.createElement('p');
        stars.textContent = 'Your rating: ' + '★'.repeat(rating) + '☆'.repeat(5 - rating) + ' (' + rating + '/5)';
        card.append(stars);
      }

      if (typeof review.comment === 'string' && review.comment.trim()) {
        const caption = document.createElement('p');
        caption.textContent = 'Your comment:';
        const comment = document.createElement('p');
        comment.style.whiteSpace = 'pre-wrap';
        comment.textContent = review.comment; // Never use innerHTML for customer-supplied text.
        card.append(caption, comment);
      }

      const status = String(review.status || '').toUpperCase();
      const state = document.createElement('p');
      if (status === 'PENDING') {
        state.textContent = 'Status: Pending approval. Only you can see this review until it is approved.';
      } else if (status === 'APPROVED') {
        state.textContent = 'Status: Approved. Your review has been approved.';
      } else if (status === 'REJECTED') {
        state.textContent = 'Status: Rejected. This review is not publicly visible.';
      } else {
        state.textContent = 'Status: ' + (status || 'Unavailable') + '.';
      }
      card.append(state);
      form.replaceWith(card);
    } else if (!result.eligible) {
      const message = document.createElement('p');
      message.className = 'note-box';
      message.setAttribute('role', 'status');
      message.textContent = 'You can submit a review after this order is collected.';
      form.replaceWith(message);
    }
  } catch (error) {
    // Retain the form so an existing review request failure remains visible
    // through normal submission feedback; never claim a successful save.
    console.warn('Review status unavailable:', error.message);
  }
}

/* Day 13/14: authenticated admin moderation and vendor approved reviews. */
async function refreshReviewModerationPanels(root) {
  /* DAY13_14_SINGLE_REVIEW_PANEL_V1 */
  const role = state.user?.role;
  if (role !== 'admin' && role !== 'vendor') return;
  const isReviewTab = role === 'admin' ? state.page === 'admin' && state.adminTab === 'feedback' : state.page === 'vendor' && state.vendorTab === 'feedback';
  if (!isReviewTab) return;
  const slot = root.querySelector(`[data-role-review-slot="${role}"]`);
  if (!slot || slot.dataset.roleReviewPanel || !window.MakanReviewSuite) return;
  await window.MakanReviewSuite.mountRole(slot, role, {request, stallName: id => state.stalls.find(s => Number(s.id) === Number(id))?.name});
}

function customerFeedback(o) {
  if (state.user.role !== 'customer' || o.status !== 'COLLECTED') return '';
  return `<div class="no-print" data-mlr-customer-order="${Number(o.id)}"></div>`;
}

function feedbackPanel(reviews, admin) {
  return `<section class="panel"><h2>${admin?'Review moderation':'Customer reviews'}</h2><p>${admin?'Check pending reviews for abusive language and identifying details before approving. Flagged reviews appear first.':'Approved feedback from customers who collected a meal at your stall.'}</p>
    ${reviews.length ? reviews.map(r=>`<article class="note-box" style="margin-block:1rem;overflow-wrap:anywhere"><strong>${admin?esc(r.stall):esc(r.reviewer)}</strong>
    <div aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div>
    ${admin && r.flagged?'<span class="tag">Flagged language</span>':''}<p>${esc(r.comment)}</p>
    ${admin?`<div class="row-actions"><button class="btn btn-sm" data-feedback-id="${r.id}" data-decision="Approved">Approve</button><button class="btn btn-secondary btn-sm" data-feedback-id="${r.id}" data-decision="Rejected">Reject</button></div>`:''}</article>`).join('') : `<p class="muted">${admin?'No reviews await moderation.':'No approved reviews yet.'}</p>`}</section>`;
}

async function dashboardWithFeedback(role, tab) {
  const data = await request(`/api/${role}/dashboard`);
  if (tab === 'feedback') data.reviews = (await request(`/api/${role}/feedback`)).reviews;
  if (role === 'vendor') {
    try { data.weeklyStats = (await request('/api/vendor/weekly-stats')).stats; }
    catch (err) { data.weeklyStatsError = err.message || 'Weekly figures are unavailable.'; }
  }
  return data;
}

function orderPage(o){
  const backPage=state.user.role==='vendor'?'vendor':state.user.role==='admin'?'admin':'orders';
  const backLabel=backPage==='vendor'?'Vendor Desk':backPage==='admin'?'Admin overview':'My orders';
  displayedOrderStatus=o.status;const stages=['PLACED','ACCEPTED','PREPARING','READY','COLLECTED'];const idx=stages.indexOf(o.status);
  return `<div class="container"><div class="breadcrumbs"><button data-page="${backPage}">${backLabel}</button><span>/</span><span>${esc(o.order_number)}</span></div><div class="panel" style="max-width:820px;margin:25px auto"><div class="receipt-heading"><div><div class="overline">Order confirmed</div><h1>${esc(o.order_number)}</h1><p class="muted tiny">Placed ${esc(prettyDate(o.created_at))}</p></div>${tagStatus(o.status)}</div><div class="receipt-grid"><div><div class="detail-label">Collect from</div><div class="detail-value">${esc(o.stall_name)} · ${esc(o.court_name)}</div></div><div><div class="detail-label">Pickup time</div><div class="detail-value">${esc(prettyTime(o.pickup_at))}</div></div><div><div class="detail-label">Customer</div><div class="detail-value">${esc(o.customer_name)}</div></div><div><div class="detail-label">Payment</div><div class="detail-value">Pay at pickup</div></div></div><h3 style="font-size:15px">Your items</h3><table class="receipt-items"><thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>${o.items.map(i=>`<tr><td>${esc(i.name_snapshot)}<div class="muted tiny">${formatSelections(i.selections)}</div></td><td>${i.quantity}</td><td>${money(i.price_cents*i.quantity)}</td></tr>`).join('')}</tbody></table>${o.loyalty_discount_cents?`<div class="summary-row"><span>Loyalty reward saved</span><strong>-${money(o.loyalty_discount_cents)}</strong></div>`:''}${o.promotional_discount_cents?`<div class="summary-row"><span>Seasonal voucher saved</span><strong>-${money(o.promotional_discount_cents)}</strong></div>`:''}<div class="summary-row summary-total"><span>Total</span><strong>${money(o.total_cents)}</strong></div>${o.notes?`<p class="muted tiny">Notes: ${esc(o.notes)}</p>`:''}<hr class="subtle-divider"/><h3 style="font-size:15px">Order progress</h3>${o.status==='CANCELLED'?'<div class="note-box">This order has been cancelled and will not be prepared.</div>':`<div class="timeline">${stages.map((s,i)=>`<div class="timeline-node ${i<=idx?'done':''}">${esc(titleCase(s))}</div>`).join('')}</div>`}<div class="flex-wrap no-print"><button class="btn btn-secondary" data-page="${backPage}">${ico('chevron')} ${backLabel}</button><button class="btn btn-secondary" data-action="printOrder">${ico('receipt')} Print receipt</button>${o.status==='PLACED'&&state.user.role==='customer'?`<button class="btn btn-quiet" data-cancelorder="${o.id}">Cancel order</button>`:''}</div>${customerFeedback(o)}${state.user?.role==='customer' && o.status==='READY'?`<section class="receipt-pickup"><h2>Pickup QR code</h2><p>Show this code to the vendor when you receive your food.</p><img width="200" height="200" src="/makan-app/pickup-unavailable.svg" data-live-qr="${o.id}" alt="Pickup code loading"></section>`:''}</div></div>`;
}
function vendorWeeklyPanel(stats, error) {
  if (!stats) return `<section class="panel"><div class="panel-header"><div><h2>Weekly sales statistics</h2><p>Completed order value for your assigned stall, Monday–Sunday (Singapore time).</p></div></div><p class="muted" role="status">${esc(error || 'Sales statistics are currently unavailable. Please try again later.')}</p></section>`;
  const days = Array.isArray(stats.days) ? stats.days : [];
  const maximum = Math.max(1,...days.map(day=>Number(day.completedValueCents)||0));
  const bars = days.map(day=>{
    const date = new Date(day.date+'T12:00:00Z');
    const label = new Intl.DateTimeFormat('en-SG',{weekday:'short',timeZone:'UTC'}).format(date);
    const cents = Math.max(0,Number(day.completedValueCents)||0);
    return `<div class="weekly-sales-day" aria-label="${esc(label)} ${esc(money(cents))}"><span class="muted tiny">${esc(label)}</span><div class="weekly-sales-track"><div class="weekly-sales-bar" style="height:${Math.max(2,Math.round((cents/maximum)*100))}%" title="${esc(money(cents))}"></div></div><strong class="tiny">${esc(money(cents))}</strong></div>`;
  }).join('');
  return `<section class="panel weekly-sales"><div class="panel-header"><div><h2>Weekly sales statistics</h2><p>${esc(stats.weekStart)} to ${esc(stats.weekEnd)} · Singapore time</p></div></div><div class="stat-grid"><div class="stat"><span class="desk-metric-label">Completed order value</span><strong>${esc(money(stats.totalCents))}</strong></div><div class="stat"><span class="desk-metric-label">Completed orders</span><strong>${Number(stats.completedOrders)||0}</strong></div><div class="stat"><span class="desk-metric-label">Average completed order</span><strong>${esc(money(stats.averageCents))}</strong></div></div><div class="weekly-sales-chart" role="img" aria-label="Daily completed order value chart">${bars}</div><p class="form-help">Figures include only collected/completed orders, not pending or cancelled orders. Completed order value is not proof that payment has settled.</p></section>`;
}
let lastVendorOrders='';
function vendorPage(d){
  lastVendorOrders=JSON.stringify(d.orders);
  const orders=d.orders, open=orders.filter(o=>!['COLLECTED','CANCELLED'].includes(o.status));
  const counts={new:orders.filter(o=>o.status==='PLACED').length,active:open.length,ready:orders.filter(o=>o.status==='READY').length,completed:orders.filter(o=>o.status==='COLLECTED').length};
  const integrationBanner=d._integrationPending && state.vendorTab!=='scanner'?'<div class="note-box" role="status">Vendor order information is currently unavailable. Displayed counts are not live.</div>':'';
  const section=state.vendorTab==='feedback'?'<div data-role-review-slot="vendor"></div>':state.vendorTab==='orders'?`<section class="panel"><div class="panel-header"><div><h2>Incoming orders</h2><p>Process each order as it moves through preparation.</p></div><button class="btn btn-sm btn-secondary" data-action="refreshVendor">Refresh ${ico('arrow')}</button></div>${orders.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Order / Customer</th><th>Pickup</th><th>Amount</th><th>Status</th><th>Next action</th></tr></thead><tbody>${orders.map(o=>{
  const next={PLACED:['ACCEPTED','Accept order'],ACCEPTED:['PREPARING','Start preparing'],PREPARING:['READY','Mark ready']}[o.status];
  return `<tr><td><strong>${esc(o.order_number)}</strong><div class="muted tiny">${esc(o.customer_name)}</div></td><td>${esc(prettyTime(o.pickup_at))}</td><td><strong>${money(o.total_cents)}</strong></td><td>${tagStatus(o.status)}</td><td><div class="row-actions">${next?`<button class="btn btn-sm ${next[0]==='READY'?'btn-green':''}" data-vendorstatus="${o.id}" data-status="${next[0]}">${esc(next[1])}</button>`:''}<button class="btn btn-sm btn-secondary" data-order="${o.id}">Details</button>${['PLACED','ACCEPTED','PREPARING'].includes(o.status)?`<button class="btn btn-sm btn-quiet" data-vendorstatus="${o.id}" data-status="CANCELLED">Cancel</button>`:''}</div></td></tr>`;}).join('')}</tbody></table></div>`:empty('No orders yet','New orders from customers will appear here.','vendor','Refresh dashboard')}</section>`:
  state.vendorTab==='menu'?`<section class="panel"><div class="panel-header"><div><h2>Menu management</h2><p>Edit prices, availability and descriptions.</p></div><button class="btn btn-sm" data-action="addMenu">${ico('plus')} Add item</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Available</th><th>Manage</th></tr></thead><tbody>${d.menu.map(i=>`<tr><td><strong>${esc(i.name)}</strong><div class="tiny muted" style="max-width:250px">${esc(i.description)}</div></td><td>${esc(i.category)}</td><td>${money(i.price_cents)}</td><td>${i.is_available?'<span class="tag tag-green">Available</span>':'<span class="tag tag-grey">Paused</span>'}</td><td><div class="row-actions"><button class="btn btn-sm btn-secondary" data-editmenu="${i.id}">${ico('edit')} Edit</button><button class="btn btn-sm btn-quiet" data-togglemenu="${i.id}" data-available="${i.is_available?'false':'true'}">${i.is_available?'Pause':'Enable'}</button></div></td></tr>`).join('')}</tbody></table></div></section>`:
  `<section class="panel"><div class="panel-header"><div><h2>Stall operations</h2><p>Control availability and per-slot pickup capacity.</p></div></div><form id="vendorSettingsForm"><div class="form-field"><label for="vendor-open">Accepting orders</label><select id="vendor-open" name="isOpen"><option value="true" ${d.stall.is_open?'selected':''}>Open for orders</option><option value="false" ${!d.stall.is_open?'selected':''}>Temporarily closed</option></select></div><div class="form-field"><label for="vendor-capacity">Maximum orders per pickup slot</label><input id="vendor-capacity" name="capacityPerSlot" type="number" min="1" max="60" value="${d.stall.capacity_per_slot}" required/><span class="form-help">This controls how many orders customers can reserve in each 30-minute pickup slot.</span></div><button class="btn" type="submit">Save stall settings ${ico('check')}</button></form></section>`;
  return `<div class="container desk desk-vendor"><div class="dashboard-head"><div><div class="overline">Vendor desk · ${esc(d.stall.court_name)}</div><h1>${esc(d.stall.name)}</h1><p>${counts.new===1?'1 order awaits acceptance.':counts.new+' orders await acceptance.'}</p></div><div class="flex-wrap">${d.stall.is_open?'<span class="tag tag-green">Accepting orders</span>':'<span class="tag tag-grey">Orders paused</span>'}<button class="btn btn-secondary btn-sm" data-stall="${d.stall.id}">View storefront ${ico('external')}</button></div></div><div class="stat-grid"><div class="stat"><span class="desk-metric-label">${ico('receipt')} New orders</span><strong>${counts.new}</strong></div><div class="stat"><span class="desk-metric-label">${ico('clock')} Active orders</span><strong>${counts.active}</strong></div><div class="stat"><span class="desk-metric-label">${ico('cloche')} Ready for pickup</span><strong>${counts.ready}</strong></div><div class="stat"><span class="desk-metric-label">${ico('check')} Collected</span><strong>${counts.completed}</strong></div></div><div class="tab-row">${[['orders','Orders'],['scanner','Collection Scanner'],['menu','Menu & availability'],['settings','Stall settings'],['feedback','Reviews']].map(([id,label])=>`<button class="tab-btn ${state.vendorTab===id?'active':''}" aria-pressed="${state.vendorTab===id}" data-vendortab="${id}">${ico(({orders:'receipt',scanner:'phone',menu:'bowl',settings:'sliders',overview:'shop',accounts:'user',stalls:'shop',feedback:'receipt'})[id])} ${label}</button>`).join('')}</div>${integrationBanner}${state.vendorTab==='scanner'?scannerPage():section}${vendorWeeklyPanel(d.weeklyStats,d.weeklyStatsError)}</div>`;
}
function adminPage(d){const integrationBanner=d._integrationPending?'<div class="note-box" role="status">Administrator account and order totals are unavailable. Displayed metrics are not live.</div>':'';const section=state.adminTab==='faq'?`<section class="panel"><div class="panel-header"><div><h2>FAQ management</h2><p>Create, edit and publish the FAQs shown to customers and vendors.</p></div><a class="btn btn-sm btn-secondary" href="/admin/faq.html" target="_blank" rel="noopener">Open FAQ page ${ico('external')}</a></div><iframe src="/admin/faq.html" title="FAQ management" style="width:100%;min-height:620px;border:0"></iframe></section>`:state.adminTab==='feedback'?'<div data-role-review-slot="admin"></div>':state.adminTab==='overview'?`<section class="panel"><div class="panel-header"><div><h2>Platform overview</h2><p>Metrics loaded from the connected backend where available.</p></div></div><div class="stat-grid" style="margin-bottom:0"><div class="stat"><span class="desk-metric-label">${ico('user')} Accounts</span><strong>${d.counts.users}</strong></div><div class="stat"><span class="desk-metric-label">${ico('shop')} Stalls</span><strong>${d.counts.stalls}</strong></div><div class="stat"><span class="desk-metric-label">${ico('receipt')} All orders</span><strong>${d.counts.orders}</strong></div><div class="stat"><span class="desk-metric-label">${ico('clock')} Active orders</span><strong>${d.counts.active_orders}</strong></div></div><div class="note-box" style="margin-top:20px">Only connected endpoints provide live figures. Unavailable features remain pending until their backend is merged.</div></section>`:
  state.adminTab==='accounts'?`<section class="panel"><div class="panel-header"><div><h2>Account permissions</h2><p>Manage roles and vendor stall assignments.</p></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Account</th><th>Role</th><th>Assigned stall</th><th>Enabled</th><th>Action</th></tr></thead><tbody>${d.users.map(u=>`<tr data-userrow="${u.id}"><td><strong>${esc(u.displayName)}</strong><div class="muted tiny">${esc(u.email)}</div></td><td><select class="role-select" aria-label="Role for ${esc(u.displayName)}">${['customer','vendor','admin'].map(role=>`<option value="${role}" ${u.role===role?'selected':''}>${titleCase(role)}</option>`).join('')}</select></td><td><select class="stall-select" aria-label="Assigned stall for ${esc(u.displayName)}"><option value="">None</option>${d.stalls.map(s=>`<option value="${s.id}" ${u.stallId===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></td><td><select class="active-select" aria-label="Account status for ${esc(u.displayName)}"><option value="true" ${u.active?'selected':''}>Enabled</option><option value="false" ${!u.active?'selected':''}>Disabled</option></select></td><td><button class="btn btn-sm btn-secondary" data-saveuser="${u.id}" ${u.id===state.user.id?'disabled':''}>Save</button></td></tr>`).join('')}</tbody></table></div><p class="help-note">Your own admin account cannot be modified through this form. Inactive accounts cannot sign in.</p></section>`:
  `<section class="panel"><div class="panel-header"><div><h2>Participating stalls</h2><p>Manage stall names, status and operating capacity.</p></div><button class="btn btn-sm" data-action="adminAddStall">${ico('plus')} Add stall</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Stall</th><th>Food court</th><th>Capacity</th><th>Status</th><th>Action</th></tr></thead><tbody>${d.stalls.map(s=>`<tr><td><strong>${esc(s.name)}</strong><div class="muted tiny">${esc(s.cuisine)}</div></td><td>${esc(s.court_name)}</td><td>${s.capacity_per_slot} / slot</td><td>${s.is_open?'<span class="tag tag-green">Open</span>':'<span class="tag tag-grey">Closed</span>'}</td><td><button class="btn btn-sm btn-secondary" data-adminstall="${s.id}">${ico('edit')} Edit</button></td></tr>`).join('')}</tbody></table></div></section>`;
  return `<div class="container desk desk-admin"><div class="dashboard-head"><div><div class="overline">Platform management</div><h1>Admin dashboard</h1><p>${d.stalls.filter(s=>s.is_open).length} of ${d.stalls.length} stalls open for orders.</p></div><span class="tag tag-blue">Administrator</span></div><div class="tab-row">${[['overview','Overview'],['accounts','Accounts & roles'],['stalls','Stall management'],['feedback','Review moderation'],['faq','FAQ']].map(([id,label])=>`<button class="tab-btn ${state.adminTab===id?'active':''}" aria-pressed="${state.adminTab===id}" data-admintab="${id}">${ico(({orders:'receipt',scanner:'phone',menu:'bowl',settings:'sliders',overview:'shop',accounts:'user',stalls:'shop',feedback:'receipt',faq:'info'})[id])} ${label}</button>`).join('')}</div>${integrationBanner}${section}</div>`;
}
let renderId=0;
let pendingPickup=null;
let closePickupCamera=null;
function scannerPage(){
  if(pendingPickup){
    return `<section class="panel"><h2>Confirm collection</h2><p><strong>${esc(pendingPickup.orderNumber||'Order')}</strong> has been verified by the server as READY for your assigned stall.</p><p>Check the customer's food before completing collection.</p><label class="pickup-verify-check"><input type="checkbox" id="pickupHandoverConfirmed"/> Food handed to the customer</label><label class="pickup-verify-check"><input type="checkbox" id="pickupPaymentConfirmed"/> Payment confirmed at pickup</label><div class="row-actions"><button class="btn" data-action="approvePickup">Verify &amp; collect</button> <button class="btn btn-secondary" data-action="declinePickup">Cancel</button></div></section>`;
  }
  return `<section class="panel"><h2>Collection Scanner</h2><p>Use your phone camera, upload a pickup receipt PDF or QR screenshot, or use a USB scanner. Camera permission requires localhost or HTTPS.</p><button class="btn" data-action="pickupCamera">Scan with camera</button><video id="pickupVideo" muted playsinline hidden width="240"></video><div class="form-field"><label for="pickupFile">Upload pickup receipt PDF or QR image</label><input type="file" id="pickupFile" accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"></div><form id="pickupForm" class="form-field"><label for="pickupCode">USB QR scanner</label><input id="pickupCode" name="code" required autocomplete="off"><button class="btn btn-secondary">Review scan</button></form></section>`;
}
async function collectPickup(code){
  const turn=renderId;
  const info=await request('/api/vendor/pickup/review',{method:'POST',body:{code}});
  if(turn!==renderId)return;
  pendingPickup={...info,code};await render();
}
function readQR(source,width,height){
  const ratio=Math.min(1,1600/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
  const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  return jsQR(pixels.data,pixels.width,pixels.height)?.data;
}
document.addEventListener('change',event=>{
  if(event.target.id!=='pickupFile')return;
  const input=event.target,file=input.files[0];if(!file)return;
  closePickupCamera?.();input.value='';
  run(async()=>{
    const isPdf=file.type==='application/pdf' || /\.pdf$/i.test(file.name);
    if(file.size===0)throw Error('The selected receipt is empty.');
    if(file.size>10*1024*1024)throw Error('Receipt file is too large. Maximum 10 MB.');
    if(!isPdf && !/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Use a PDF, PNG, JPEG or WebP file.');
    let code;
    if(isPdf){
      const pdfjs=await import('/makan-app/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc='/makan-app/pdfjs/pdf.worker.min.mjs';
      const pdf=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,enableScripting:false,useSystemFonts:true}).promise;
      try{
        if(pdf.numPages>10)throw Error('Receipt PDF has too many pages. Maximum 10 pages.');
        for(let pageNumber=1;pageNumber<=pdf.numPages && !code && input.isConnected;pageNumber++){
          const page=await pdf.getPage(pageNumber);
          const size=page.getViewport({scale:1});
          const view=page.getViewport({scale:Math.min(3,2000/Math.max(size.width,size.height))});
          const canvas=document.createElement('canvas');
          canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
          await page.render({canvas,viewport:view}).promise;
          code=readQR(canvas,canvas.width,canvas.height);
          page.cleanup();
        }
      }finally{await pdf.destroy();}
    }else{
      const reader=new FileReader();
      const dataUrl=await new Promise((resolve,reject)=>{
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error('Could not read the selected file.'));
        reader.readAsDataURL(file);
      });
      const img=new Image();
      img.src=dataUrl;
      try{await img.decode();}catch{throw Error('This image format could not be opened. Choose a PNG, JPEG, or receipt PDF.');}
      code=readQR(img,img.naturalWidth,img.naturalHeight);
    }
    if(!code)throw Error(isPdf?'No pickup QR found in this PDF. Ask the student to save their READY-order pickup QR as a PDF.':'No pickup QR found in the image. Upload a clear screenshot.');
    if(input.isConnected)await collectPickup(code);
  });
});
async function scanPickupCamera(){
  if(closePickupCamera){closePickupCamera();return;}
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable. Upload a QR image or use localhost or HTTPS.');
  const video=document.querySelector('#pickupVideo'),button=document.querySelector('[data-action="pickupCamera"]');
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
  function stop(){
    stream.getTracks().forEach(track=>track.stop());
    if(closePickupCamera===stop){closePickupCamera=null;video.hidden=true;video.srcObject=null;button.textContent='Scan with camera';}
  }
  if(!video.isConnected || closePickupCamera){stop();return;}
  closePickupCamera=stop;
  try{
    video.hidden=false;button.textContent='Stop camera';video.srcObject=stream;await video.play();
    while(closePickupCamera===stop){
      if(video.readyState>=2){
        const code=readQR(video,video.videoWidth,video.videoHeight);
        if(code){stop();await collectPickup(code);return;}
      }
      await new Promise(resolve=>setTimeout(resolve,180));
    }
  }finally{stop();}
}
// Hand a signed-in vendor over to the vendor pages. Those pages read the stall id
// from sessionStorage "vendorId" (they also re-check it against /api/auth/me).
function goVendorHome(user){
  const stallId=Number(user?.stallId);
  try{ if(Number.isSafeInteger(stallId)&&stallId>0)sessionStorage.setItem('vendorId',String(stallId)); }catch{}
  window.location.assign('/vendor/home.html');
}
async function render() {
  if(closePickupCamera)closePickupCamera();
  const turn=++renderId;
  const root=$('#app');
  const allowedPage=portalPage(state.page);
  if(allowedPage!==state.page){
    state.page=allowedPage;
    window.history.replaceState(null,'',`#${allowedPage}`);
  }
  if(state.page==='vendor'){goVendorHome(state.user);return;}
  if(state.page==='admin'){
    const section=state.adminTab==='feedback'?'reviews':state.adminTab==='stalls'?'stalls':state.adminTab==='accounts'?'accounts':'overview';
    window.location.replace('/admin.html#'+section);return;
  }
  root.innerHTML=shell('<div class="loading">Preparing the page…</div>');
  try {
    let html='';
    if(state.page==='home')html=homePage();
    else if(state.page==='explore'){navTo('explore');return;}
    else if(state.page==='how')html=howPage(await guideRequest());
    else if(state.page==='info')html=infoPage();
    else if(state.page==='signup')html=signupPage();
    else if(state.page==='login')html=loginPage();
    else if(state.page==='notifications'){html=notificationCentrePage();}
    else if(state.page==='profile'){
      const fresh = await request('/api/profile');
      if (fresh.user) state.user = fresh.user;
      html=profilePage();
    }
    else if(state.page==='stall'){html=stallPage(await request(`/api/stalls/${state.stallId}`));}
    else if(state.page==='cart'){
      const cart=await request('/api/cart');
      const slots=cart.stallId?(await request(`/api/slots?stallId=${cart.stallId}`)).slots:[];
      html=cartPage(cart,slots);
    }
    else if(state.page==='orders'){const resp=await request('/api/orders');html=(resp._integrationPending?'<div class="container note-box" role="status">Order history is temporarily unavailable. Please try again later.</div>':'')+ordersPage(resp.orders);}
    else if(state.page==='order')html=orderPage((await request(`/api/orders/${state.orderId}`)).order);
    else if(state.page==='vendor')html=vendorPage(await dashboardWithFeedback('vendor',state.vendorTab));
    else if(state.page==='admin')html=adminPage(await dashboardWithFeedback('admin',state.adminTab));
    else {state.page='home';html=homePage();}
    if(turn===renderId) {
      root.innerHTML=shell(html);
      window.MakanLiveBridge.decorate?.(root);
      if(state.page==='notifications'){paintAlerts();void refreshOrderNotifications();}
      void refreshReviewModerationPanels(root);
          void refreshCustomerReviewDisplay();
      const reviewMount = root.querySelector("[data-mlr-customer-order]");
      if (reviewMount && window.MakanReviewSuite) void window.MakanReviewSuite.mountCustomer(reviewMount, reviewMount.dataset.mlrCustomerOrder, {request});
      if(state.focusStalls&&state.page==='explore'){state.focusStalls=false;$('#stall-list')?.scrollIntoView({behavior:'smooth'});}
    }
  }catch(error){if(turn===renderId){root.innerHTML=shell(`<div class="container"><div class="page-head"><h1>We couldn't load that page.</h1><p>${esc(error.message)}</p><button class="btn" data-page="${state.user?.role==='admin'?'admin':state.user?.role==='vendor'?'vendor':state.user?.role==='staff'?'profile':'explore'}">${state.user?.role==='admin'||state.user?.role==='vendor'?'Back to dashboard':state.user?.role==='staff'?'Retry profile':'Back to Explore'}</button></div></div>`);errorReport(error);}}
}
async function loadCatalog(){const [c,s,f]=await Promise.all([request('/api/food-courts'),request('/api/stalls'),request('/api/featured')]);state.courts=c.courts;state.stalls=s.stalls;state.featured=f.items;}

// Branded entry animation: only invoked after successful server authentication.
const authPause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function enterAuthenticatedPage(page, message) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    await navTo(page); toast(message); return;
  }
  const overlay=document.createElement('div');
  overlay.className='ml-auth-welcome';
  overlay.setAttribute('role','status');
  overlay.setAttribute('aria-live','polite');
  overlay.setAttribute('aria-label','Cooking something special just for you. Opening your account.');
  overlay.innerHTML='<div class="ml-auth-welcome-content" aria-hidden="true"><div class="ml-auth-welcome-logo"><img src="/makan-app/makan-liao-logo.png" alt=""></div><p><span class="ml-auth-type"></span><span class="ml-auth-cursor"></span></p></div>';
  document.body.append(overlay);
  const app=document.getElementById('app');
  const previousInert=app?.inert;
  if(app)app.inert=true;
  let navigation;
  try {
    const text='Cooking something special just for you…';
    const target=overlay.querySelector('.ml-auth-type');
    for(const letter of text){target.textContent+=letter;await authPause(60);}
    await authPause(2000);
    overlay.classList.add('ml-auth-welcome-exit');
    if(['vendor','admin'].includes(portalPage(page))){await authPause(540);navigation=navTo(page);}
    else {navigation=navTo(page);await authPause(540);}
  } finally {
    overlay.remove();
    if(app)app.inert=previousInert;
  }
  await navigation;
  toast(message);
}
let authSubmitting=false;
async function runAuthSubmission(form, action) {
  if(authSubmitting)return;
  authSubmitting=true;
  const button=form.querySelector('button[type="submit"]');
  if(button)button.disabled=true;
  try { await action(); }
  catch(error){ errorReport(error); }
  finally {authSubmitting=false;if(button?.isConnected)button.disabled=false;}
}
function getFormData(form){return Object.fromEntries(new FormData(form).entries());}
async function run(action){try{await action();}catch(error){errorReport(error);}}
async function showAdded(id){
  await refreshCount();
  const cart=document.querySelector('button[aria-label="Shopping cart"]');
  if(cart){
    let badge=cart.querySelector('.cart-count');
    if(!badge){badge=document.createElement('span');badge.className='cart-count';cart.append(badge);}
    badge.textContent=state.cartCount;
  }
  const button=document.querySelector(`[data-dish="${id}"],[data-add="${id}"]`);
  if(!button)return;
  button.querySelector('.added-flash')?.remove();
  const feedback=document.createElement('span');
  feedback.className='added-flash';feedback.setAttribute('role','status');
  feedback.innerHTML='<i aria-hidden="true">🥄</i>✓ Added<i aria-hidden="true">🍴</i>';
  button.append(feedback);setTimeout(()=>feedback.remove(),1400);
}
async function addItem(itemId){if(state.user?.role!=='customer'){toast('Sign in as a customer to add items.');navTo('login');return;}
  try {
    await request('/api/cart/items',{method:'POST',body:{itemId,quantity:1}});await showAdded(itemId);
  }catch(error){
    if(error.code==='CART_STALL_CONFLICT')ask('Start a new basket?',error.message,async()=>{await request('/api/cart',{method:'DELETE'});await request('/api/cart/items',{method:'POST',body:{itemId,quantity:1}});await showAdded(itemId);},'Replace basket');
    else errorReport(error);
  }
}
function menuDialog(item){const edit=!!item;
  modal(edit?'Edit menu item':'Add menu item',`<form id="menuEditForm"><div class="form-field"><label>Item name</label><input name="name" maxlength="80" minlength="2" value="${esc(item?.name||'')}" required/></div><div class="form-field"><label>Description</label><textarea name="description" maxlength="220" required>${esc(item?.description||'')}</textarea></div><div class="form-grid"><div class="form-field"><label>Category</label><input name="category" maxlength="35" minlength="2" value="${esc(item?.category||'Mains')}" required/></div><div class="form-field"><label>Price (SGD)</label><input name="price" type="number" min="0.50" max="100" step="0.01" value="${item?(item.price_cents/100).toFixed(2):''}" required/></div></div>${edit?`<div class="form-field"><label>Availability</label><select name="isAvailable"><option value="true" ${item.is_available?'selected':''}>Available</option><option value="false" ${!item.is_available?'selected':''}>Unavailable</option></select></div>`:''}<input type="hidden" name="itemId" value="${item?.id||''}"/><div class="dialog-actions"><button type="button" class="btn btn-secondary" data-action="dismissModal">Cancel</button><button type="submit" class="btn">${edit?'Save item':'Add item'}</button></div></form>`);
  // Hide auto footer because form contains the real actions.
}
function editStallDialog(s){modal('Edit stall details',`<form id="adminStallForm"><div class="form-field"><label>Stall name</label><input name="name" value="${esc(s.name)}" minlength="2" maxlength="80" required /></div><div class="form-field"><label>Description</label><textarea name="description" maxlength="180" required>${esc(s.description)}</textarea></div><div class="form-grid"><div class="form-field"><label>Orders per slot</label><input type="number" name="capacityPerSlot" value="${s.capacity_per_slot}" min="1" max="60" required /></div><div class="form-field"><label>Operating status</label><select name="isOpen"><option value="true" ${s.is_open?'selected':''}>Open</option><option value="false" ${!s.is_open?'selected':''}>Closed</option></select></div></div><input type="hidden" name="stallId" value="${s.id}" /><div class="dialog-actions"><button type="button" class="btn btn-secondary" data-action="dismissModal">Cancel</button><button class="btn" type="submit">Save stall</button></div></form>`);}
function addStallDialog(){modal('Add a participating stall',`<form id="adminAddStallForm"><div class="form-field"><label>Food court</label><select name="foodCourtId">${state.courts.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div><div class="form-field"><label>Stall name</label><input name="name" minlength="2" maxlength="80" required /></div><div class="form-field"><label>Cuisine</label><input name="cuisine" minlength="2" maxlength="50" required /></div><div class="form-field"><label>Description</label><textarea name="description" maxlength="180" required></textarea></div><div class="dialog-actions"><button type="button" class="btn btn-secondary" data-action="dismissModal">Cancel</button><button class="btn" type="submit">Add stall</button></div></form>`);}
// Declarative interaction handling avoids dynamic inline JavaScript and keeps CSP strict.
document.addEventListener('click',event=>{
  const e=event.target.closest('button,[data-court],[data-stall],[data-add],[data-order]');
  if(!e)return;
  if(e.type==='reset'&&e.closest('#howGuideForm'))return;
  if(e.matches('button')&&e.type!=='submit')event.preventDefault();
  const d=e.dataset;
  if(d.info){state.infoTab=d.info;navTo('info');return;}
  if(d.page){if(d.page==='forward'){state.forwardReceiptId=null;state.forwardClaimId=null;}if(d.page==='explore'&&state.page!=='explore'){state.query='';state.selectedCourt=0;state.cuisine='All';}navTo(d.page);return;}
  if(d.courtBack!==undefined){state.cuisine='All';state.query='';navTo('explore',{selectedCourt:Number(d.courtBack)||0,focusStalls:true});return;}
  if(d.court){state.selectedCourt=Number(d.court);state.cuisine='All';state.query='';navTo('explore',{focusStalls:true});return;}
  if(d.stall){if(state.user?.role==='vendor'){window.location.href='/stall.html?vendorId='+Number(state.user.stallId);return;}window.location.href='/customer/stall-menu.html?id='+Number(d.stall);return;}
  if(d.order){if(state.user?.role==='vendor'){window.location.href='/vendor/dashboard.html';return;}navTo('order',{orderId:Number(d.order)});return;}
  if(d.dish){run(()=>openDish(Number(d.dish),e));return;}
  if(d.dishsize&&state.dish){state.dish.selection.size=d.dishsize;renderDish();return;}
  if(d.action==='closeDish'){if(e.classList.contains('dish-scrim')||e.closest('.dish-close'))closeDish();return;}
  if(d.action==='dishPlus'&&state.dish){state.dish.quantity=Math.min(20,state.dish.quantity+1);renderDish();return;}
  if(d.action==='dishMinus'&&state.dish){state.dish.quantity=Math.max(1,state.dish.quantity-1);renderDish();return;}
  if(d.action==='dishAdd'){run(addCustomDish);return;}
  if(d.action==='changeAvatar'){$('#profile-avatar-input')?.click();return;}
  if(d.action==='removeAvatar'){ask('Remove your profile photo?','Your account will show your initial instead.',async()=>{const result=await request('/api/profile/avatar',{method:'DELETE'});state.user=result.user;toast(result.message);await render();},'Remove photo');return;}
  if(d.action==='dishPools'){closeDish();navTo('pools');return;}
  if(d.add){run(()=>addItem(Number(d.add)));return;}
  if(d.cuisine){state.cuisine=d.cuisine;state.focusStalls=true;render();return;}
  if(d.homecuisine){const cuisine=d.homecuisine==='Snacks & Desserts'?'snacks-desserts':d.homecuisine.toLowerCase().replace(/[^a-z0-9]+/g,'-');window.location.href='/customer/menu.html?'+new URLSearchParams({cuisine,court:''});return;}
  if(d.demo){toast('Use your registered account to sign in.',true);return;}
  if(d.cartqty){const id=Number(d.cartqty),qty=Number(d.quantity);run(async()=>{if(qty<=0){await request(`/api/cart/items/${id}`,{method:'DELETE'});}else if(qty<=20){await request(`/api/cart/items/${id}`,{method:'PATCH',body:{quantity:qty}});}else{toast('Maximum 20 of each item.');return;}await refreshCount();render();});return;}
  if(d.cartremove){run(async()=>{await request(`/api/cart/items/${d.cartremove}`,{method:'DELETE'});await refreshCount();toast('Item removed.');render();});return;}
  if(d.cancelorder){ask('Cancel this order?','You can cancel a newly placed order before the stall accepts it.',async()=>{await request(`/api/orders/${d.cancelorder}/cancel`,{method:'POST'});toast('Order cancelled.');render();},'Cancel order');return;}
  if(d.vendortab){pendingPickup=null;state.vendorTab=d.vendortab;render();return;}
  if(d.feedbackId){run(async()=>{await request('/api/admin/feedback/'+d.feedbackId,{method:'PATCH',body:{status:d.decision}});toast('Review '+d.decision.toLowerCase()+'.');await render();});return;}
  if(d.admintab){state.adminTab=d.admintab;render();return;}
  if(d.vendorstatus){const id=d.vendorstatus,status=d.status;const work=async()=>{await request(`/api/vendor/orders/${id}/status`,{method:'PATCH',body:{status}});toast(`Order marked ${titleCase(status)}.`);render();};if(status==='CANCELLED')ask('Cancel this order?','The customer will see that the stall has cancelled their order.',work,'Cancel order');else run(work);return;}
  if(d.editmenu){run(async()=>{const result=await request('/api/vendor/dashboard');const item=result.menu.find(i=>i.id===Number(d.editmenu));if(item)menuDialog(item);});return;}
  if(d.togglemenu){run(async()=>{await request(`/api/vendor/menu/${d.togglemenu}`,{method:'PATCH',body:{isAvailable:d.available==='true'}});toast('Availability updated.');render();});return;}
  if(d.saveuser){const tr=e.closest('tr'),role=tr.querySelector('.role-select').value,stallId=tr.querySelector('.stall-select').value,isActive=tr.querySelector('.active-select').value==='true';run(async()=>{await request(`/api/admin/users/${d.saveuser}`,{method:'PATCH',body:{role,stallId:stallId?Number(stallId):null,isActive}});toast('Account updated.');render();});return;}
  if(d.adminstall){run(async()=>{const data=await request('/api/admin/dashboard');const s=data.stalls.find(x=>x.id===Number(d.adminstall));if(s)editStallDialog(s);});return;}
  switch(d.action){
    case 'toggleMenu':state.mobileOpen=!state.mobileOpen;render();break;
    case 'clearCourt':state.selectedCourt=0;state.cuisine='All';state.query='';navTo('explore',{focusStalls:true});break;
    case 'browseStalls':navTo('explore',{focusStalls:true});break;
    case 'focusSearch':if(state.page!=='home'){window.location.href='/customer/menu.html?q=';}else $('#homeSearchForm input[name=search]')?.focus();break;
    case 'howItWorks':navTo('how');break;
    case 'dismissModal':if(e.classList.contains('dialog-backdrop')||e.closest('.dialog-box'))dismissModal();break;
    case 'confirmPending':{const action=pendingConfirm;pendingConfirm=null;dismissModal();if(action)run(action);break;}
    case 'logout':run(async()=>{try { localStorage.setItem('ml_signed_out', '1'); } catch {} await request('/api/auth/logout',{method:'POST'});state.user=null;clearPickupBanner();state.csrf=null;state.cartCount=0;toast('Signed out successfully.');navTo('home');});break;
    case 'clearCart':ask('Clear your basket?','All items will be removed from your basket.',async()=>{await request('/api/cart',{method:'DELETE'});await refreshCount();toast('Your basket is now empty.');render();},'Clear basket');break;
    case 'checkout':run(async()=>{const radio=$('input[name="pickupAt"]:checked');if(!radio){toast('Please choose a pickup time.',true);return;}const response=await request('/api/orders',{method:'POST',body:{pickupAt:radio.value,notes:$('#pickup-notes')?.value||'',loyaltyRewardId:$('#loyalty-use')?.value?Number($('#loyalty-use').value):null,promoVoucherId:$('#promo-use')?.value?Number($('#promo-use').value):null}});state.cartCount=0;toast('Order placed successfully.');await navTo('order',{orderId:response.order.id});await refreshOrderNotifications({announceOrderId:response.order.id});});break;
    case 'printOrder':window.print();break;
    case 'declinePickup':pendingPickup=null;render();break;
    case 'approvePickup':run(async()=>{
      if(!pendingPickup)return;
      const handoverConfirmed=!!document.querySelector('#pickupHandoverConfirmed')?.checked;
      const paymentConfirmed=!!document.querySelector('#pickupPaymentConfirmed')?.checked;
      if(!handoverConfirmed||!paymentConfirmed)throw Error('Confirm both handover and payment first.');
      e.disabled=true;
      try{
        const result=await request('/api/vendor/pickup/approve',{method:'POST',body:{code:pendingPickup.code,handoverConfirmed,paymentConfirmed}});
        pendingPickup=null;state.vendorTab='orders';toast(result.message);await render();
      }finally{e.disabled=false;}
    });break;
    case 'pickupCamera':run(scanPickupCamera);break;
    case 'refreshVendor':render();break;
    case 'addMenu':menuDialog(null);break;
    case 'adminAddStall':addStallDialog();break;
    case 'reload':location.reload();break;
  }
});

document.addEventListener('change',event=>{
  const el=event.target;if(!el.matches('[data-dishaddon]')||!state.dish)return;
  const id=el.dataset.dishaddon;
  if(el.checked){if(state.dish.selection.addons.length>=3){el.checked=false;toast('Select no more than three add-ons.',true);return;}state.dish.selection.addons.push(id);}
  else state.dish.selection.addons=state.dish.selection.addons.filter(x=>x!==id);
  renderDish();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&state.dish)closeDish();});
document.addEventListener('submit',event=>{
  const form=event.target;event.preventDefault();
  const data=getFormData(form);
  switch(form.id){
    case 'howGuideForm':run(async()=>{
      const button=form.querySelector('button[type="submit"]');
      const status=form.querySelector('#guide-save-status');
      if(button.disabled)return;
      button.disabled=true;status.textContent='Saving instructions…';
      try{
        await guideRequest({revision:Number(data.revision),heading:data.heading,intro:data.intro,steps:Array.from({length:4},(_,i)=>({title:data['title'+i],description:data['desc'+i]})),bannerTitle:data.bannerTitle,bannerText:data.bannerText});
        toast('Instructions saved and published.');
        if(state.page==='how')await render();
      }catch(error){status.textContent=error.message;errorReport(error);}
      finally{button.disabled=false;}
    });break;
    case 'homeSearchForm':{const q=String(data.search||'').trim().slice(0,100);const court=state.courts.find(c=>Number(c.id)===Number(data.courtId))?.name||'';window.location.href='/customer/menu.html?'+new URLSearchParams({q,court});break;}
    case 'searchForm':state.query=String(data.search||'').trim();state.cuisine='All';state.focusStalls=true;render();break;
    case 'loginForm':runAuthSubmission(form,async()=>{const result=await request('/api/auth/login',{method:'POST',body:{email:data.email,password:data.password}});try { localStorage.removeItem('ml_signed_out'); } catch {} state.user=result.user;state.csrf=result.csrfToken;await refreshProfileFromServer();await refreshCount();await enterAuthenticatedPage(result.user.role==='vendor'?'vendor':result.user.role==='admin'?'admin':'home',`Welcome back, ${result.user.displayName.split(' ')[0]}.`);});break;
case 'signupForm':runAuthSubmission(form,async()=>{ // ML_SIGNUP_VALIDATION_V2
  const passwordIssue=signupPasswordIssue(data.password);
  if(passwordIssue){toast(passwordIssue,true);return;}
  if(data.password!==data.confirm){toast('Your passwords do not match.',true);return;}
  const result=await request('/api/auth/signup',{
    method:'POST',
    body:{displayName:data.displayName,email:data.email,password:data.password,confirmPassword:data.confirm}
  });
  try { localStorage.removeItem('ml_signed_out'); } catch {}
  state.user=result.user;state.csrf=result.csrfToken;
  await refreshProfileFromServer();await refreshCount();
  await enterAuthenticatedPage('home','Account created successfully.');
});break;
    case 'feedbackForm':run(async()=>{await request('/api/orders/'+form.dataset.orderId+'/feedback',{method:'POST',body:{rating:Number(data.rating),comment:data.comment}});toast('Your review is pending approval.');await render();});break;
    case 'pickupForm':run(()=>collectPickup(data.code.trim()));break;
    case 'profileForm':run(async()=>{const result=await request('/api/profile',{method:'PATCH',body:{displayName:data.displayName,phone:data.phone}});state.user=result.user;toast(result.message);render();});break;
    case 'vendorSettingsForm':run(async()=>{await request('/api/vendor/stall',{method:'PATCH',body:{isOpen:data.isOpen==='true',capacityPerSlot:Number(data.capacityPerSlot)}});toast('Stall settings saved.');render();});break;
    case 'menuEditForm':run(async()=>{const payload={name:data.name,description:data.description,category:data.category,priceCents:Math.round(Number(data.price)*100)};if(data.itemId)payload.isAvailable=data.isAvailable==='true';await request(data.itemId?`/api/vendor/menu/${data.itemId}`:'/api/vendor/menu',{method:data.itemId?'PATCH':'POST',body:payload});dismissModal();toast('Menu saved.');render();});break;
    case 'adminStallForm':run(async()=>{await request(`/api/admin/stalls/${data.stallId}`,{method:'PATCH',body:{name:data.name,description:data.description,capacityPerSlot:Number(data.capacityPerSlot),isOpen:data.isOpen==='true'}});dismissModal();await loadCatalog();toast('Stall updated.');render();});break;
    case 'adminAddStallForm':run(async()=>{await request('/api/admin/stalls',{method:'POST',body:{foodCourtId:Number(data.foodCourtId),name:data.name,cuisine:data.cuisine,description:data.description}});dismissModal();await loadCatalog();toast('New stall added.');render();});break;
  }
});

document.addEventListener('change',event=>{
  const target=event.target;
  if(target?.id==='profile-avatar-input'){
    const file=target.files?.[0];
    if(file){const button=document.querySelector('[data-action=\"changeAvatar\"]');if(button)button.disabled=true;run(async()=>{try{await uploadProfilePhoto(file);}finally{if(button)button.disabled=false;}});}
    return;
  }
  if(target?.id==='loyalty-use'&&target.value&&$('#promo-use'))$('#promo-use').value='';
  if(target?.id==='promo-use'&&target.value&&$('#loyalty-use'))$('#loyalty-use').value='';
});
// ML_SIGNUP_PASSWORD_RULES_V2: signup-only UI checks; backend validates the same rules.
function signupPasswordIssue(password){
  if(typeof password!=='string'||password.length<8)return 'Use at least 8 characters in your password.';
  if(password.length>128||new TextEncoder().encode(password).length>72)return 'Password must be no more than 72 UTF-8 bytes.';
  if(!/[A-Z]/.test(password))return 'Password needs an uppercase letter (A-Z).';
  if(!/[a-z]/.test(password))return 'Password needs a lowercase letter (a-z).';
  if(!/[0-9]/.test(password))return 'Password needs a number (0-9).';
  if(!/[^A-Za-z0-9\s]/.test(password))return 'Password needs a special symbol, such as !, @, # or $.';
  return '';
}
function syncSignupPasswordRules(){
  const form=document.getElementById('signupForm');
  if(!form)return;
  const field=form.querySelector('input[name="password"]');
  if(!field)return;
  let hint=form.querySelector('[data-signup-password-rules]');
  if(!hint){
    hint=document.createElement('p');
    hint.setAttribute('data-signup-password-rules','');
    hint.setAttribute('role','status');
    hint.setAttribute('aria-live','polite');
    hint.style.cssText='font-size:12px;line-height:1.5;margin:7px 0 0;color:#81524a;';
    field.insertAdjacentElement('afterend',hint);
  }
  const msg=field.value?signupPasswordIssue(field.value):'Use 8+ characters with uppercase, lowercase, a number and a symbol (up to 72 UTF-8 bytes).';
  const display=msg||'✓ Password requirements met.';
  if(hint.textContent!==display)hint.textContent=display;
  hint.style.color=msg?'#81524a':'#16704d';
}
// The app renders forms dynamically. Keep the hint attached only to signup fields.
document.addEventListener('input',event=>{
  if(event.target?.closest?.('#signupForm'))syncSignupPasswordRules();
});
const signupRoot=document.getElementById('app');
if(signupRoot){
  const signupObserver=new MutationObserver(syncSignupPasswordRules);
  signupObserver.observe(signupRoot,{childList:true,subtree:true});
  syncSignupPasswordRules();
}

async function init(){
  try{
    await refreshMe();
    if(!state.user || state.user.role==='customer') await loadCatalog();
    await refreshCount();
    
    const urlPage = new URLSearchParams(location.search).get('page');
    if (urlPage && ['how','info','login','signup'].includes(urlPage)) {
      state.page = urlPage;
      window.history.replaceState(null, '', '#' + urlPage);
    } else {
      const hash=location.hash.replace('#','').split('/');
      if(['home','explore','how','info','login','signup','profile','cart','orders','stall','order','vendor','admin','notifications'].includes(hash[0])){
        state.page=hash[0];
        if(state.page==='stall')state.stallId=Number(hash[1])||1;
        if(state.page==='order')state.orderId=Number(hash[1])||1;
        if(state.page==='forward'&&hash[1]==='claim')state.forwardClaimId=Number(hash[2])||null;
      }
    }
    
    await render();
  }catch(error){
    errorReport(error);
    $('#app').innerHTML=`<main class="container"><div class="page-head"><h1>Unable to start the app.</h1><p>${esc(error.message)}</p><button class="btn" data-action="reload">Reload</button></div></main>`;
  }
}
window.addEventListener('hashchange',()=>{
  const [page,id]=location.hash.slice(1).split('/');
  if(['home','how','info','login','signup','profile','cart','orders','stall','order','vendor','admin','notifications'].includes(page)) {
    navTo(page,{...(page==='stall'?{stallId:Number(id)||1}:{}),...(page==='order'?{orderId:Number(id)||1}:{})});
  }
});
window.addEventListener('pageshow',event=>{if(event.persisted) run(async()=>{await refreshMe();await render();});});
init();

// Refresh the vendor-sponsored-meal queue while it is on screen.
document.addEventListener('change',event=>{

});
let checkingOrders=false;
async function refreshIncomingOrders(){
  if(checkingOrders || document.hidden || state.page!=='vendor' || state.vendorTab!=='orders' || $('#modal-root').firstChild)return;
  const turn=renderId;
  checkingOrders=true;
  try{
    const data=await dashboardWithFeedback('vendor','orders');
    if(turn===renderId && !$('#modal-root').firstChild && JSON.stringify(data.orders)!==lastVendorOrders){
      const content=$('#content');
      if(content?.querySelector('.dashboard-head'))content.innerHTML=vendorPage(data);
    }
  }catch{/* Retry at the next interval. Manual Refresh also reports connection errors. */}
  finally{checkingOrders=false;}
}
setInterval(refreshIncomingOrders,5000);
document.addEventListener('visibilitychange',refreshIncomingOrders);

setInterval(async()=>{
  if(state.page!=='order' || document.hidden || ['COLLECTED','CANCELLED'].includes(displayedOrderStatus))return;
  const id=state.orderId;
  try{
    const {order}=await request(`/api/orders/${id}`);
    if(state.page==='order' && state.orderId===id && order.status!==displayedOrderStatus)render();
  }catch{/* A later poll retries after a temporary connection failure. */}
},10000);

let pickupOrders = [];
let pickupOwner = null;
let checkingPickup = false;
let popupTimer;
const memoryFlags = new Set();
function flag(order,kind,write=false) {
  const key = 'pickup:'+pickupOwner+':'+order.id+':'+kind;
  if(write) memoryFlags.add(key);
  try { if(write) localStorage.setItem(key,'1'); return memoryFlags.has(key)||localStorage.getItem(key)==='1'; }
  catch { return memoryFlags.has(key); }
}
function visibleAlerts() { return pickupOwner===state.user?.id ? pickupOrders.filter(o=>!flag(o,'dismissed')) : []; }
let notificationOwner = null;
let fetchingNotifications = false;
/* Shared authenticated inbox: one notification per real database event and recipient. */
let notificationFilter='all';
let notificationLoadState='loading';
let notificationUnreadCount=0;
function notificationVisual(eventType){
  const e=String(eventType||'');
  if(e==='REVIEW_RELEASED')return ['star','red'];
  if(e.startsWith('REVIEW_'))return ['review',e==='REVIEW_MODERATED'?'red':'amber'];
  if(e.startsWith('STALL_'))return ['shop','amber'];
  if(e.endsWith('_CANCELLED'))return ['close','red'];
  if(e.endsWith('_READY'))return ['cloche','amber'];
  if(e.endsWith('_PREPARING'))return ['pot','amber'];
  if(e==='ORDER_RECEIVED')return ['bag','amber'];
  if(e==='ORDER_COLLECTED'||e==='ORDER_PLACED')return ['receipt','green'];
  return ['bell','green'];
}
function notificationIcon(n){
  const [name,tone]=notificationVisual(n.eventType);
  const symbol=name==='review'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4h16v12H9l-5 4zM8 8h8M8 12h5"/></svg>':name==='star'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></svg>':ico(name);
  return `<span class="premium-note-icon tone-${tone}" aria-hidden="true">${symbol}</span>`;
}
function notificationTime(n){const date=new Date(n.createdAt);return n.createdAt&&Number.isFinite(date.getTime())?`<time datetime="${esc(date.toISOString())}">${esc(prettyDate(date))}</time>`:'';}
function notificationCard(n){
    const role=state.user?.role;
    const id=Number(n.id),entityId=Number(n.entityId),kind=String(n.entityType||'');
    const open=Number.isSafeInteger(entityId)&&entityId>0&&['order','review','stall'].includes(kind)?
      `<button type="button" data-notif-open="${entityId}" data-notif-kind="${kind}">View ${kind}</button>`:'';
    let step='';
    if(role==='vendor'&&kind==='order'&&Number.isSafeInteger(entityId)&&entityId>0){
      if(n.eventType==='ORDER_RECEIVED')step=`<button type="button" data-vendor-notif-order="${entityId}" data-vendor-notif-status="PREPARING">Start preparation</button>`;
      else if(n.eventType==='VENDOR_ORDER_PREPARING')step=`<button type="button" data-vendor-notif-order="${entityId}" data-vendor-notif-status="READY">Mark ready</button>`;
    }
    const validId=Number.isSafeInteger(id)&&id>0;
    return `<article class="order-notification premium-note" ${n.readAt?'':'data-unread="true"'}>${notificationIcon(n)}<div class="premium-note-content"><div class="premium-note-title"><strong>${esc(n.title)}</strong>${notificationTime(n)}</div><p>${esc(n.message)}</p><div class="notification-actions">`+
      `${validId?(n.readAt?'<span class="muted tiny">Read</span>':`<button type="button" data-notif-read="${id}">Mark as read</button>`)+`<button type="button" data-notif-dismiss="${id}">Dismiss</button>`:''}${open}${step}</div></div>${n.readAt?'':'<span class="premium-note-dot" aria-label="Unread"></span>'}</article>`;
}
function notificationList(notes,filter='all'){
  if(notificationLoadState==='loading')return '<p class="premium-note-empty" role="status">Loading notifications…</p>';
  if(notificationLoadState==='error')return '<p class="premium-note-empty" role="status">Notifications unavailable. Please try again.</p>';
  return notes.length?notes.map(notificationCard).join(''):'<div class="premium-note-empty">'+ico('bell')+'<strong>No notifications'+(filter==='all'?' yet':' in this view')+'.</strong><p>You are all caught up.</p></div>';
}
function roleNotificationSection(){
  const notes=notificationOwner===state.user?.id?state.notifications:[];
  if(!['customer','vendor','admin'].includes(state.user?.role))return '<strong class="pickup-heading">Notifications</strong><p>No notifications available.</p>';
  return '<div class="premium-inbox-heading"><strong class="pickup-heading">Notifications</strong><span>'+(notificationOwner===state.user?.id?notificationUnreadCount:0)+' unread</span></div>'+notificationList(notes.slice(0,5))+'<button type="button" class="premium-inbox-all" data-page="notifications">View all notifications '+ico('arrow')+'</button>';
}
function notificationCentrePage(){return `<div class="container premium-centre"><section class="premium-centre-hero"><div><div class="overline">Your updates</div><h1>Notifications</h1><p>Keep track of your orders, reviews and account updates.</p></div><img src="/makan-app/media/notification-bag.svg" alt=""/></section><div id="premium-centre-inbox" aria-label="Notifications"></div></div>`;}
function paintNotificationCentre(){
  const mount=$('#premium-centre-inbox');if(!mount)return;
  const notes=notificationOwner===state.user?.id?state.notifications:[];
  const unread=notes.filter(n=>!n.readAt).length,read=notes.length-unread;
  const filtered=notes.filter(n=>notificationFilter==='all'||(notificationFilter==='unread'?!n.readAt:!!n.readAt));
  const markup=`<div class="premium-centre-toolbar" role="group" aria-label="Filter notifications">${[['all','All notifications',notes.length],['unread','Unread',unread],['read','Read',read]].map(([key,label,count])=>`<button type="button" data-notif-filter="${key}" aria-pressed="${notificationFilter===key}" class="${notificationFilter===key?'active':''}">${label} (${count})</button>`).join('')}<button type="button" data-notif-refresh>Refresh</button></div><p class="premium-centre-count">Showing the latest ${notes.length} active notifications (up to 70). ${notificationUnreadCount} unread in your inbox.</p><div class="premium-centre-list">${notificationList(filtered,notificationFilter)}</div>`;
  if(mount.dataset.renderedMarkup!==markup){const active=document.activeElement,filter=mount.contains(active)?active.dataset.notifFilter:null;mount.dataset.renderedMarkup=markup;mount.innerHTML=markup;if(filter)mount.querySelector(`[data-notif-filter="${filter}"]`)?.focus({preventScroll:true});}
}

/* Day 11 auto-popup patch */
let autoNotificationOwner = null;
let autoNotificationSeen = new Set();
let queuedNotificationOrderId = null;

// Uses the existing authenticated inbox. The first fetch establishes a baseline;
// later genuinely new, unread notifications are announced once per tab session.
function showNewNotificationPopup(note) {
  const popup=$('#pickup-pop'),bell=$('.pickup-bell'),list=$('#pickup-list');
  if(!popup||!bell||!list||!list.hidden||document.hidden||!state.user)return;
  // Do not hide the existing collection-ready popup when it is already visible.
  if(!popup.hidden&&!popup.classList.contains('activity-popup'))return;
  popup.classList.add('activity-popup');
  popup.innerHTML=
    '<button type="button" data-activity-popup-close class="activity-popup-close" aria-label="Close notification preview">×</button>'+
    '<strong>'+esc(note.title||'New notification')+'</strong>'+
    '<p>'+esc(note.message||'You have a new notification.')+'</p>'+
    '<button type="button" data-activity-popup-open class="activity-popup-view">View notifications</button>';
  popup.hidden=false;
  clearTimeout(popupTimer);
  popupTimer=setTimeout(hidePopup,7500);
  bell.classList.remove('notification-ring');
  // Restart the bell animation for the next incoming event.
  void bell.offsetWidth;
  bell.classList.add('notification-ring');
}

async function refreshOrderNotifications({announceOrderId=null}={}) {
  const user=state.user;
  if(!user||!['customer','vendor','admin'].includes(user.role)){
    notificationOwner=null;
    autoNotificationOwner=null;
    autoNotificationSeen.clear();
    queuedNotificationOrderId=null;
    state.notifications=[];notificationUnreadCount=0;notificationLoadState='loading';
    paintAlerts();
    return;
  }
  if(fetchingNotifications||document.hidden){
    if(announceOrderId)queuedNotificationOrderId=announceOrderId;
    return;
  }
  const owner=user.id;
  if(notificationOwner!==owner){notificationOwner=owner;state.notifications=[];notificationUnreadCount=0;notificationLoadState='loading';notificationFilter='all';}
  const initialFetch=autoNotificationOwner!==owner;
  if(initialFetch){autoNotificationOwner=owner;autoNotificationSeen=new Set();}
  fetchingNotifications=true;
  try{
    const result=await request('/api/activity-notifications');
    if(state.user?.id!==owner||notificationOwner!==owner)return;
    const notes=Array.isArray(result.notifications)?result.notifications:[];
    const newUnread=notes.filter(n=>!n.readAt&&!autoNotificationSeen.has(Number(n.id)));
    autoNotificationSeen=new Set(notes.map(n=>Number(n.id)));
    state.notifications=notes;notificationUnreadCount=Number(result.unreadCount)||0;notificationLoadState='ready';
    paintAlerts();
    // Explicitly announce a just-placed order, even during initial page setup.
    const explicit=announceOrderId?notes.find(n=>n.eventType==='ORDER_PLACED'&&
      Number(n.entityId)===Number(announceOrderId)&&!n.readAt):null;
    // Urgent events can interrupt; routine updates quietly refresh the badge/inbox.
    // Checkout explicitly announces its own success once, as requested by the customer.
    // The existing READY pickup popup handles collection alerts; avoid announcing twice.
    const popupEvents=new Set([
      'ORDER_RECEIVED', 'ORDER_CANCELLED',
      'VENDOR_ORDER_CANCELLED', 'STALL_REMOVED', 'REVIEW_REPORTED'
    ]);
    const incoming=explicit||(!initialFetch?newUnread.find(n=>popupEvents.has(n.eventType)):null);
    if(incoming)showNewNotificationPopup(incoming);
  }catch(err){
    if(state.user?.id!==owner||notificationOwner!==owner)return;
    if(err.status===401||err.status===403){
      notificationOwner=null;autoNotificationOwner=null;autoNotificationSeen.clear();
      state.notifications=[];notificationUnreadCount=0;
    }
    notificationLoadState='error';paintAlerts();
  }finally{
    fetchingNotifications=false;
    if(queuedNotificationOrderId&&state.user?.id===owner){
      const next=queuedNotificationOrderId;
      queuedNotificationOrderId=null;
      queueMicrotask(()=>refreshOrderNotifications({announceOrderId:next}));
    }
  }
}

function hidePopup(){clearTimeout(popupTimer);const popup=$('#pickup-pop');if(popup){popup.hidden=true;popup.classList.remove('activity-popup');}$('.pickup-bell')?.classList.remove('notification-ring');}
function clearPickupBanner(){pickupOwner=null;pickupOrders=[];if(!state.user||!['customer','vendor','admin'].includes(state.user.role)||!$('#pickup-pop')?.classList.contains('activity-popup'))hidePopup();paintAlerts();}
function pickupArt(kind) {
  const paths = {
    meal:'<path d="M3 16h18M5 16a7 7 0 0 1 14 0M12 6V4M3 20h18"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</svg>';
}
function paintAlerts(){
  paintNotificationCentre();
  const bell=$('.pickup-bell'),list=$('#pickup-list');
  if(!bell||!list)return;
  const orders=visibleAlerts();
  const notes=notificationOwner===state.user?.id?state.notifications:[];
  const count=notificationOwner===state.user?.id?notificationUnreadCount:0;
  bell.querySelector('.pickup-count').textContent=count||'';
  bell.setAttribute('aria-label','Notifications, '+count+' active');
  const markup='<strong class="pickup-heading">'+pickupArt('meal')+' Pickup notifications</strong>'+ (orders.length ? orders.map(o=>
    '<article><p>Order '+esc(o.order_number)+' is ready at '+esc(o.stall)+'.</p><button data-pick-open="'+Number(o.id)+'">View order '+pickupArt('arrow')+'</button> <button data-pick-dismiss="'+Number(o.id)+'">'+pickupArt('check')+' Dismiss</button></article>').join('') : '<p>No pickup alerts.</p>');
  const combinedMarkup=roleNotificationSection();
  if(list.dataset.renderedMarkup!==combinedMarkup && !list.hidden){list.dataset.renderedMarkup=combinedMarkup;list.innerHTML=combinedMarkup;}
}
function closeList(){
  const list=$('#pickup-list'); if(list)list.hidden=true;
  $('.pickup-bell')?.setAttribute('aria-expanded','false');
}
document.addEventListener('click',e=>{
  const filter=e.target.closest('[data-notif-filter]');if(filter){notificationFilter=filter.dataset.notifFilter;paintNotificationCentre();return;}
  if(e.target.closest('[data-notif-refresh]')){void refreshOrderNotifications();return;}
  if(e.target.closest('[data-activity-popup-close]')){hidePopup();return;}
  if(e.target.closest('[data-activity-popup-open]')){
    hidePopup();
    const inbox=$('#pickup-list'),trigger=$('.pickup-bell');
    if(inbox&&trigger){inbox.hidden=false;trigger.setAttribute('aria-expanded','true');paintAlerts();}
    return;
  }
  const bell=e.target.closest('.pickup-bell');
  if(bell){const list=$('#pickup-list');list.hidden=!list.hidden;bell.setAttribute('aria-expanded',String(!list.hidden));hidePopup();paintAlerts();if(!list.hidden)refreshOrderNotifications();return;}
  const vendorOrderAction=e.target.closest('[data-vendor-notif-order]');
  if(vendorOrderAction){
    const id=Number(vendorOrderAction.dataset.vendorNotifOrder),status=vendorOrderAction.dataset.vendorNotifStatus;
    if(state.user?.role!=='vendor'||!Number.isSafeInteger(id)||id<1)return;
    vendorOrderAction.disabled=true;
    run(async()=>{try{
      await request(`/api/activity-notifications/orders/${id}/status`,{method:'PATCH',body:{status}});
      toast(status==='READY'?'Customer notified: food ready.':'Customer notified: preparation started.');
      await refreshOrderNotifications();
      if(state.page==='vendor')await render();
    }finally{if(vendorOrderAction.isConnected)vendorOrderAction.disabled=false;}});
    return;
  }
  const notificationAction=e.target.closest('[data-notif-read],[data-notif-dismiss],[data-notif-open]');
  if(notificationAction){
    if(notificationAction.dataset.notifOpen){
      const id=Number(notificationAction.dataset.notifOpen),kind=notificationAction.dataset.notifKind;
      if(Number.isSafeInteger(id)&&id>0){
        closeList();
        if(kind==='order'){
          if(state.user?.role==='vendor'){window.location.href='/vendor/dashboard.html';}
          else if(state.user?.role==='admin'){state.adminTab='orders';navTo('admin');}
          else if(state.user?.role==='customer')window.location.href='/customer/orders.html?id='+id;
          else navTo('order',{orderId:id});
        } else if(kind==='review'){
          if(state.user?.role==='admin'){state.adminTab='feedback';navTo('admin');}
          else if(state.user?.role==='vendor'){window.location.href='/vendor/reviews.html';}
          else if(state.user?.role==='customer')window.location.href='/customer/orders.html';
          else navTo('orders');
        } else if(kind==='stall'){
          if(state.user?.role==='admin'){state.adminTab='stalls';navTo('admin');}
          else navTo('vendor');
        }
      }
      return;
    }
    const dismissing=notificationAction.hasAttribute('data-notif-dismiss');
    const id=Number(dismissing?notificationAction.dataset.notifDismiss:notificationAction.dataset.notifRead);
    if(!Number.isSafeInteger(id)||id<1)return;
    notificationAction.disabled=true;
    run(async()=>{
      try{
        await request(`/api/activity-notifications/${id}/${dismissing?'dismiss':'read'}`,{method:'POST',body:{}});
        await refreshOrderNotifications();
      }finally{if(notificationAction.isConnected)notificationAction.disabled=false;}
    });
    return;
  }
  const item=e.target.closest('[data-pick-dismiss],[data-pick-open]');
  if(item){
    const order=visibleAlerts().find(o=>o.id===Number(item.dataset.pickDismiss||item.dataset.pickOpen));
    if(!order)return;
    if(item.hasAttribute('data-pick-dismiss')){flag(order,'dismissed',true);hidePopup();paintAlerts();$('.pickup-bell')?.focus();}
    else{hidePopup();closeList();navTo('order',{orderId:order.id});}
    return;
  }
  if(e.target.closest('[data-hide-pickup]'))hidePopup();
  if(!e.target.closest('#pickup-list'))closeList();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if($('#pickup-list')&&!$('#pickup-list').hidden)$('.pickup-bell')?.focus();closeList();hidePopup();}
});
async function refreshPickup(){
  const user=state.user;
  if(user?.role!=='customer'){clearPickupBanner();return;}
  if(checkingPickup||document.hidden)return;
  if(pickupOwner!==user.id){clearPickupBanner();pickupOwner=user.id;}
  checkingPickup=true;
  try{
    const {orders}=await request('/api/pickup/ready');
    if(state.user?.id!==user.id||pickupOwner!==user.id)return;
    pickupOrders=orders;paintAlerts();
    const fresh=visibleAlerts().filter(o=>!flag(o,'shown'));
    if(fresh.length){
      fresh.forEach(o=>flag(o,'shown',true));
      const popup=$('#pickup-pop'),o=fresh[0];
      popup.innerHTML='<span class="pickup-meal">'+pickupArt('meal')+'</span><strong>Ready for collection</strong><button data-hide-pickup aria-label="Close notification">'+pickupArt('close')+'</button><p>'+
        (fresh.length===1?'Order '+esc(o.order_number)+' is ready at '+esc(o.stall)+'.':fresh.length+' orders are ready. Open the bell for details.')+'</p>';
      if(fresh.length===1) popup.innerHTML += '<button class="pickup-view" data-pick-open="'+Number(o.id)+'">View order '+pickupArt('arrow')+'</button>';
      popup.hidden=false;clearTimeout(popupTimer);popupTimer=setTimeout(hidePopup,9000);
    }
  }catch(err){if(err.status===401)clearPickupBanner();}
  finally{checkingPickup=false;}
}
new MutationObserver(()=>paintAlerts()).observe($('#app'),{childList:true});
setInterval(refreshPickup, 5000);
setInterval(refreshOrderNotifications, 4000);
document.addEventListener('visibilitychange',refreshOrderNotifications);
refreshOrderNotifications();
document.addEventListener('visibilitychange',refreshPickup);
const pickupRegistration = window.isSecureContext && 'serviceWorker' in navigator ?
  navigator.serviceWorker.register('/makan-app/pickup-sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null) : null;
document.addEventListener('click', async event => {
  const enable = event.target.closest('#pickup-enable');
  if (!enable && !event.target.closest('#pickup-disable')) return;
  const help = document.querySelector('#pickup-help');
  try {
    if (!pickupRegistration || !('PushManager' in window) || !('Notification' in window)) {
      throw Error('Use HTTPS and a browser with Web Push. On iPhone or iPad, add this app to the Home Screen and open it there.');
    }
    if (enable && await Notification.requestPermission() !== 'granted') throw Error('Allow notifications in your device settings to see pickup previews.');
    const reg = await pickupRegistration;
    if (!reg) throw Error('Device alerts could not start. Reload and try again.');
    let sub = await reg.pushManager.getSubscription();
    if (enable) {
      const {key} = await request('/api/pickup/device');
      if (!key) throw Error('The server needs its push key configured before device alerts can be enabled.');
      if (!sub) {
        const raw = atob(key.replace(/-/g,'+').replace(/_/g,'/'));
        sub = await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});
      }
      await request('/api/pickup/device',{method:'POST',body:{endpoint:sub.endpoint}});
      help.textContent = 'Pickup previews are enabled on this device for this sign-in.';
    } else {
      if (sub) {
        await request('/api/pickup/device',{method:'DELETE',body:{endpoint:sub.endpoint}});
        await sub.unsubscribe();
      }
      help.textContent = 'Device alerts are off. Ready orders still appear in the app.';
    }
  } catch(error) { help.textContent = error.message; }
});
