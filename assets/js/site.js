(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var calm=matchMedia('(prefers-reduced-motion: reduce)'),phone=matchMedia('(max-width:820px)');
var clamp=function(v,a,b){return Math.min(b,Math.max(a,v))};

/* One scroll loop for everything that follows the scroll position. */
var fixed=[],followers=[],queued=false,darks=[];
function tick(){queued=false;fixed.concat(followers).forEach(function(f){f()})}
function ask(){if(!queued){queued=true;requestAnimationFrame(tick)}}
addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);addEventListener('load',ask);

/* Header and phone menu */
var header=$('[data-header]'),menu=$('[data-menu]'),mb=$('[data-menu-btn]');
fixed.push(function(){header.classList.toggle('solid',scrollY>24);
  if(document.body.classList.contains('dark-page'))return;var y=header.offsetTop+header.offsetHeight/2;
  header.classList.toggle('over-dark',darks.some(function(d){var r=d.getBoundingClientRect();return r.top<=y&&r.bottom>=y}))});
/* The header keeps its place during a page change. It carries the name only while one runs: a permanent name would switch off its blur. */
var changes=0;
function morph(f){var n=++changes;header.style.viewTransitionName='site-header';var t=document.startViewTransition(f);t.finished.catch(function(){}).then(function(){if(n===changes)header.style.viewTransitionName=''});return t}
function setMenu(on){document.documentElement.classList.toggle('menu-open',on);mb.setAttribute('aria-expanded',on);menu.inert=!on;$('#main').inert=on}
mb.addEventListener('click',function(){setMenu(mb.getAttribute('aria-expanded')!=='true')});
addEventListener('keydown',function(e){if(e.key==='Escape'&&mb.getAttribute('aria-expanded')==='true'){setMenu(false);mb.focus()}});
addEventListener('resize',function(){if(innerWidth>1080)setMenu(false)});
addEventListener('pageshow',function(e){if(e.persisted){setMenu(false);renderLists()}});

/* Enquiry list, kept in this browser */
var KEY='hh-enquiry-v2',cat=window.HH||{};
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]').filter(function(s){return cat[s]})}catch(e){return[]}}
function save(l){try{localStorage.setItem(KEY,JSON.stringify(l))}catch(e){}renderLists()}
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
function row(s){var c=cat[s];return '<div class="row" data-row="'+s+'"><img src="/Horologyhouse/img/'+s+'/flat-480.avif" alt="" width="72" height="88"><a href="/Horologyhouse/straps/'+s+'/">'+esc(c.name)+'<span>'+esc(c.colour)+'</span></a><button type="button" data-del="'+s+'" aria-label="Remove '+esc(c.name+', '+c.colour)+'"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>'}
function renderLists(){var l=load();$$('[data-count]').forEach(function(c){c.textContent=l.length;c.setAttribute('aria-label',l.length+(l.length===1?' strap':' straps')+' added')});
  $$('[data-list]').forEach(function(b){b.innerHTML=l.length?l.map(row).join(''):'<p class="empty">Nothing added yet. <a href="/Horologyhouse/straps/">Browse the straps</a> and add the ones you like'+('listFull' in b.dataset?', or just describe what you need in the message.':'.')+'</p>'});
  $$('[data-add]').forEach(function(b){b.classList.toggle('in',l.indexOf(b.dataset.add)>-1);b.setAttribute('aria-label',b.classList.contains('in')?'Added. Open your enquiry':'Add to enquiry')})}
var drawer=$('[data-drawer]');
$('[data-open-list]').addEventListener('click',function(){drawer.showModal()});
document.addEventListener('click',function(e){var d=e.target.closest('dialog');if(d&&(e.target===d||e.target.closest('[data-close]')))d.close()});
document.addEventListener('click',function(e){
  var a=e.target.closest('[data-add]');if(a){var l=load(),s=a.dataset.add;if(l.indexOf(s)<0){l.push(s);save(l);var c=$('[data-count]');c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');setTimeout(function(){drawer.showModal()},420)}else drawer.showModal();return}
  var x=e.target.closest('[data-del]');if(x){var r=x.closest('.row');r.classList.add('out');setTimeout(function(){save(load().filter(function(s){return s!==x.dataset.del}))},calm.matches?0:280)}});

/* Everything that belongs to one page. It runs again after each page change; `life` removes the old page's listeners. */
var life;
function boot(){
if(life)life.abort();life=new AbortController();followers=[];darks=$$('.explode,.tan,.footer,.trade');
function on(t,f){window.addEventListener(t,f,{signal:life.signal})}
/* Sliding thumb for segmented switches */
function thumb(sw){var b=$('[aria-pressed=true]',sw);if(!b)return;sw.style.setProperty('--tx',b.offsetLeft+'px');sw.style.setProperty('--tw',b.offsetWidth+'px');
  if(sw.scrollWidth>sw.clientWidth)sw.scrollTo({left:b.offsetLeft-(sw.clientWidth-b.offsetWidth)/2,behavior:calm.matches?'auto':'smooth'})}
$$('[data-switch]').forEach(function(sw){thumb(sw);if(document.fonts)document.fonts.ready.then(function(){thumb(sw)});on('resize',function(){thumb(sw)})});
function press(btn){$$('button',btn.parentNode).forEach(function(b){b.setAttribute('aria-pressed',b===btn)});thumb(btn.parentNode)}

/* Hero film */
var hero=$('[data-hero]');
if(hero){(function(){
  /* The film plays only while it is on show. It stays a still picture for people who ask for less motion or less data. */
  var media=$('.hero-media',hero),vid=$('video',hero),btn=$('[data-film-btn]',hero),near=true,ready=false,play=!calm.matches&&!(navigator.connection&&navigator.connection.saveData);
  vid.muted=true;
  function roll(){btn.classList.toggle('paused',!play);btn.setAttribute('aria-label',play?'Pause the video':'Play the video');
    if(!ready||!play||!near||document.hidden||!vid.isConnected){vid.pause();return}
    var s=phone.matches?vid.dataset.phone:vid.dataset.wide;if(vid.getAttribute('src')!==s){vid.classList.remove('live');vid.src=s}
    var p=vid.play();if(p)p.catch(function(e){if(e.name==='NotAllowedError'){play=false;roll()}})}
  vid.addEventListener('playing',function(){vid.classList.add('live')});
  btn.addEventListener('click',function(){play=!play;roll()});
  document.addEventListener('visibilitychange',roll,{signal:life.signal});phone.addEventListener('change',roll,{signal:life.signal});
  var eye=new IntersectionObserver(function(e){near=e[e.length-1].isIntersecting;roll()});eye.observe(media);life.signal.addEventListener('abort',function(){eye.disconnect();vid.pause()});
  var img=$('img',media);function start(){ready=true;roll()}
  img.complete?start():img.addEventListener('load',start,{once:true});
})()}

/* Statement that fills in as you scroll */
$$('[data-say]').forEach(function(sec){
  var p=$('.say-p',sec),bits=[];
  (function cut(el){[].slice.call(el.childNodes).forEach(function(n){
    if(n.nodeType===1){cut(n);return}
    if(n.nodeType!==3)return;
    var f=document.createDocumentFragment();n.textContent.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(' '));return}var s=document.createElement('span');s.className='w';s.textContent=w;f.appendChild(s);bits.push(s)});el.replaceChild(f,n)})})(p);
  followers.push(function(){var r=p.getBoundingClientRect();if(r.top>innerHeight*1.2||r.bottom<-200)return;
    var k=clamp((innerHeight*.86-r.top)/(r.height+innerHeight*.34),0,1)*(bits.length+6);
    bits.forEach(function(b,i){b.style.setProperty('--o',clamp((k-i)/6,.13,1).toFixed(2))})});
});

/* Leather rail: swipe on phones, drag or arrows on desktop */
$$('[data-rail]').forEach(function(rail){
  var prev=$('[data-rail-prev]'),next=$('[data-rail-next]'),down=false,sx=0,sl=0,moved=false,v=0,lx=0,raf;
  function step(d){rail.scrollBy({left:d*(rail.children[1].offsetLeft-rail.children[0].offsetLeft)*2,behavior:calm.matches?'auto':'smooth'})}
  prev.onclick=function(){step(-1)};next.onclick=function(){step(1)};
  function ends(){prev.disabled=rail.scrollLeft<8;next.disabled=rail.scrollLeft>rail.scrollWidth-rail.clientWidth-8}
  rail.addEventListener('scroll',ends,{passive:true});ends();
  rail.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button)return;down=true;moved=false;sx=lx=e.clientX;sl=rail.scrollLeft;v=0;cancelAnimationFrame(raf)});
  on('pointermove',function(e){if(!down)return;var d=e.clientX-sx;if(!moved&&Math.abs(d)>6){moved=true;rail.classList.add('drag')}if(moved){v=.7*v+.3*(e.clientX-lx);lx=e.clientX;rail.scrollLeft=sl-d}});
  on('pointerup',function(){if(!down)return;down=false;if(!moved)return;(function glide(){if(Math.abs(v)<.4||calm.matches){rail.classList.remove('drag');return}rail.scrollLeft-=v;v*=.94;raf=requestAnimationFrame(glide)})()});
  rail.addEventListener('click',function(e){if(moved){e.preventDefault();moved=false}},true);rail.addEventListener('dragstart',function(e){e.preventDefault()});
});

/* Exploded strap */
$$('[data-explode]').forEach(function(sec){
  var stack=$('.stack',sec),items=$$('[data-ex]',sec),last=-2;
  function set(i){if(i===last)return;last=i;sec.dataset.on=i;items.forEach(function(x,n){x.classList.toggle('on',n===i||(i<0&&n===0))})}
  if(calm.matches){stack.style.setProperty('--p',1);return}
  set(-1);
  followers.push(function(){var r=sec.getBoundingClientRect(),run=r.height-innerHeight;if(r.top>innerHeight||r.bottom<0)return;
    var p=clamp(-r.top/run,0,1),o=clamp((p-.04)/.3,0,1);o=o*o*(3-2*o);stack.style.setProperty('--p',o.toFixed(4));set(p<.2?-1:Math.min(3,Math.floor((p-.2)/.19)))});
});

/* Look closer */
$$('[data-details]').forEach(function(d){var pics=$$('.det-stage picture',d),btns=$$('[data-det]',d);
  function go(i){btns.forEach(function(b,n){b.setAttribute('aria-expanded',n===i)});pics.forEach(function(p,n){p.classList.toggle('on',n===i);if(n===i)$('img',p).loading='eager'})}
  btns.forEach(function(b,i){b.addEventListener('click',function(){go(i)});b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')$('img',pics[i]).loading='eager'})})});

/* Collection filters */
var grid=$('[data-grid]');
if(grid&&$('[data-filters]')){(function(){
  var cards=$$('.card',grid),q=new URLSearchParams(location.search),st={family:q.get('type')||'',leather:q.get('leather')||'',tone:q.get('colour')||''},none=$('[data-none]'),res=$('[data-result]'),box=$('[data-filters]'),pick=$('[data-leather-pick]'),about=$('[data-about]');
  if(!$$('option',pick).some(function(o){return o.value===st.leather}))st.leather='';
  function apply(){var n=0;cards.forEach(function(c){var ok=(!st.family||c.dataset.family===st.family)&&(!st.leather||c.dataset.leather===st.leather)&&(!st.tone||c.dataset.tone===st.tone);c.hidden=!ok;if(ok)n++});
    res.textContent=n+(n===1?' strap':' straps');none.hidden=n>0;pick.value=st.leather;about.hidden=!st.leather;if(st.leather){about.href=pick.dataset.base+st.leather+'/';about.textContent='About '+pick.selectedOptions[0].text}$$('[data-family]',box).forEach(function(b){b.setAttribute('aria-pressed',b.dataset.family===st.family)});$$('[data-tone]',box).forEach(function(b){b.setAttribute('aria-pressed',b.dataset.tone===st.tone)});
    var u=new URLSearchParams();if(st.family)u.set('type',st.family);if(st.leather)u.set('leather',st.leather);if(st.tone)u.set('colour',st.tone);history.replaceState(history.state,'',location.pathname+(u.toString()?'?'+u:''))}
  function change(){if(!document.startViewTransition||calm.matches){apply();return}
    var near=function(c){var r=c.getBoundingClientRect();return !c.hidden&&r.bottom>-200&&r.top<innerHeight+200};
    cards.filter(near).forEach(function(c){c.style.viewTransitionName='c-'+c.dataset.slug});
    var t=morph(function(){apply();cards.forEach(function(c){c.style.viewTransitionName=near(c)?'c-'+c.dataset.slug:''})});
    t.finished.finally(function(){cards.forEach(function(c){c.style.viewTransitionName=''})})}
  box.addEventListener('click',function(e){var f=e.target.closest('button');if(!f)return;if('family' in f.dataset){st.family=f.dataset.family;st.leather=''}if('tone' in f.dataset)st.tone=st.tone===f.dataset.tone?'':f.dataset.tone;change()});
  pick.addEventListener('change',function(){st.leather=pick.value;st.family='';change()}); // a leather has one type, so picking one clears the other
  $('[data-clear]').addEventListener('click',function(){st={family:'',leather:'',tone:''};change()});apply();
})()}

/* Tanning comparison */
$$('[data-tan]').forEach(function(t){t.addEventListener('click',function(e){var b=e.target.closest('[data-tan-go]');if(b){t.dataset.on=b.dataset.tanGo;press(b)}})});

/* Strap photos: swipe counter and full-screen view */
var gal=$('[data-gallery]');
if(gal){(function(){
  var tr=$('[data-gal-track]',gal),now=$('[data-gal-now]',gal),it=$$('[data-zoom]',gal),box=$('[data-zoom-box]'),im=$('img',box),cap=$('p',box),at=0;
  tr.addEventListener('scroll',function(){now.textContent=clamp(Math.round(tr.scrollLeft/tr.clientWidth)+1,1,it.length)},{passive:true});
  function show(i){at=(i+it.length)%it.length;im.style.opacity=0;var n=new Image();n.onload=function(){im.src=n.src;im.alt=$('img',it[at]).alt;im.style.opacity=1};n.src=it[at].dataset.src;cap.textContent=it[at].dataset.label}
  it.forEach(function(b,i){b.addEventListener('click',function(){show(i);box.showModal()})});
  $('.z-prev',box).onclick=function(){show(at-1)};$('.z-next',box).onclick=function(){show(at+1)};$('.z-close',box).onclick=function(){box.close()};
  box.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')show(at-1);if(e.key==='ArrowRight')show(at+1)});
  var tx;box.addEventListener('touchstart',function(e){tx=e.touches.length===1?e.touches[0].clientX:null},{passive:true});box.addEventListener('touchend',function(e){if(tx==null)return;var d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>50&&(!window.visualViewport||visualViewport.scale<1.05))show(at+(d<0?1:-1))});
})()}

/* Crafting process: the camera moves to each detail */
$$('[data-craft]').forEach(function(sec){
  var frame=$('[data-craft-frame]',sec),svg=$('[data-svg]',sec),steps=$$('[data-step]',sec),now=$('[data-craft-now]',sec),cur=null;
  function aim(li){if(!li.dataset.at)return;var a=li.dataset.at.split(',').map(Number),cam=$('[data-cam="'+li.dataset.step+'"]',sec),W=frame.clientWidth,H=frame.clientHeight,z=Math.max(a[2]*(phone.matches?.82:1),H/(W*5/4)*1.02,1.001),w=W*z,h=w*5/4;
    cam.style.transform='translate3d('+clamp(W/2-a[0]/100*w,W-w,0).toFixed(1)+'px,'+clamp(H/2-a[1]/100*h,H-h,0).toFixed(1)+'px,0) scale('+z.toFixed(3)+')';return cam}
  function go(li){if(li===cur)return;cur=li;var n=+li.dataset.step;steps.forEach(function(s){s.classList.toggle('on',s===li)});now.textContent=n;frame.style.setProperty('--b',(n/steps.length).toFixed(3));
    var c=aim(li);$$('.cam',sec).forEach(function(x){x.classList.toggle('on',x===c)});if(c){$('img',c).loading='eager'}
    if(svg){svg.classList.toggle('on',!!li.dataset.scene);if(li.dataset.scene)svg.dataset.s=li.dataset.scene}
    var nx=$('[data-cam="'+(n+1)+'"] img',sec);if(nx)nx.loading='eager'}
  followers.push(function(){var line=phone.matches?innerHeight*.72:innerHeight*.52,best=steps[0];steps.forEach(function(s){if(s.getBoundingClientRect().top<line)best=s});go(best);
    if(best.dataset.scene==='stitch'){var r=best.getBoundingClientRect();svg.style.setProperty('--t',calm.matches?1:clamp((line-r.top)/(r.height*.8),0,1).toFixed(3))}});
  on('resize',function(){if(cur)aim(cur)});
});

/* Smooth open and close for questions */
$$('.acc details').forEach(function(d){var s=$('summary',d),b=$('div',d),an;
  s.addEventListener('click',function(e){if(calm.matches||!d.animate)return;e.preventDefault();if(an)an.cancel();var from=d.offsetHeight,closing=d.open&&!d.classList.contains('closing');
    if(!closing){d.classList.remove('closing');d.open=true}else d.classList.add('closing');
    var to=closing?s.offsetHeight+1:s.offsetHeight+b.offsetHeight+1;an=d.animate({height:[from+'px',to+'px']},{duration:420,easing:'cubic-bezier(.22,.75,.2,1)'});
    an.onfinish=function(){if(closing){d.open=false;d.classList.remove('closing')}an=null}})});

/* Enquiry form */
var form=$('[data-form]');
if(form){(function(){
  var err=$('[data-form-err]'),btn=$('[data-send]'),msg={name:'Please add your name.',company:'Please add your company.',email:'Please add an email address like name@company.com.',country:'Please add your country.'};
  function check(f){var ok=f.value.trim()&&(f.type!=='email'||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value.trim())),id='e-'+f.name,m=document.getElementById(id);f.setAttribute('aria-invalid',!ok);
    if(!ok&&!m){m=document.createElement('span');m.className='f-msg';m.id=id;f.after(m)}if(m)m.textContent=ok?'':msg[f.name];ok?f.removeAttribute('aria-describedby'):f.setAttribute('aria-describedby',id);return !!ok}
  var need=$$('[required]',form);need.forEach(function(f){f.addEventListener('blur',function(){if(f.value||f.getAttribute('aria-invalid')==='true')check(f)})});
  form.addEventListener('submit',function(e){e.preventDefault();err.hidden=true;var bad=need.filter(function(f){return !check(f)});if(bad.length){bad[0].focus();return}
    var d={};new FormData(form).forEach(function(v,k){d[k]=v});d.straps=load().map(function(s){return{ref:cat[s].ref,name:cat[s].name+', '+cat[s].colour}});btn.disabled=true;btn.firstElementChild.textContent='Sending';
    fetch('https://horologyhouse.vercel.app/api/enquiry/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){if(!r.ok)throw r.status;$('[data-sent-to]').textContent=d.email;form.hidden=true;$('.enq-l').hidden=true;var s=$('[data-sent]');s.hidden=false;save([]);scrollTo({top:0});s.focus({preventScroll:true})})
    .catch(function(x){err.textContent='Your enquiry was not sent. '+(typeof x==='number'?'Please try again in a few minutes.':'Check your connection and try again.')+' Nothing you typed has been lost.';err.hidden=false;err.focus();btn.disabled=false;btn.firstElementChild.textContent='Send enquiry'})});
})()}
renderLists();tick();
}

/* Page changes without a reload. The photo you tap travels to its place on the next page, and back again.
   Works in every current browser; older ones get a short fade, and without JavaScript the links are ordinary links. */
var store={},now=0,here=location.pathname,cache={},trip=0;
try{store=JSON.parse(sessionStorage.getItem('hh-pos')||'{}')}catch(e){}
function mark(){if(!history.state||!history.state.id)history.replaceState({id:Date.now()+Math.random()},'');now=history.state.id}
function remember(){store[now]=Math.round(scrollY)}
addEventListener('pagehide',function(){remember();try{sessionStorage.setItem('hh-pos',JSON.stringify(store))}catch(e){}});
function jump(hash,y){var t=hash&&document.getElementById(decodeURIComponent(hash.slice(1)));if(t)t.scrollIntoView({behavior:'instant'});else scrollTo({top:y||0,behavior:'instant'})}
function fetchPage(path){return cache[path]||(cache[path]=fetch(path).then(function(r){if(!r.ok||!/html/.test(r.headers.get('content-type')))throw 0;return r.text()}).catch(function(e){delete cache[path];throw e}))}
function wants(a,e){if(!a||a.target||a.hasAttribute('download')||a.origin!==location.origin||/\.\w+$/.test(a.pathname))return false;if(e&&(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return false;return true}
function seen(el){if(!el)return false;var r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}
function tile(path){return $$('#main a[href="'+path+'"] .frame').find(seen)}
function hero(){var h=$('#main [data-morph]');return seen(h)?h:null}
function travel(url,back){
  var u=new URL(url,location.href),from=here,id=++trip;if(!back)remember();
  fetchPage(u.pathname).then(function(html){
    if(id!==trip)return;
    var doc=new DOMParser().parseFromString(html,'text/html'),main=document.adoptNode(doc.getElementById('main')),lead=$('[data-morph] img, .scene.on img',main);
    return Promise.race([lead?lead.decode().catch(function(){}):0,new Promise(function(r){setTimeout(r,450)})]).then(function(){
      if(id!==trip)return;
      var a=tile(u.pathname)||hero(),b;
      function swap(){
        if(!back){history.pushState({id:Date.now()+Math.random()},'',u.href)}
        now=history.state&&history.state.id||(mark(),now);here=u.pathname;
        document.title=doc.title;document.body.className=doc.body.className;$('#main').replaceWith(main);
        var d=$('meta[name=description]'),n=$('meta[name=description]',doc);if(d&&n)d.content=n.content;
        [['.nav a'],['[data-menu] a']].forEach(function(q){var w=$$(q[0],doc);$$(q[0]).forEach(function(l,i){var c=w[i]&&w[i].getAttribute('aria-current');c?l.setAttribute('aria-current',c):l.removeAttribute('aria-current')})});
        setMenu(false);if(drawer.open)drawer.close();
        jump(back?'':u.hash,back?store[now]:0);boot();
        main.tabIndex=-1;main.focus({preventScroll:true});
      }
      if(calm.matches){swap();return}
      if(!document.startViewTransition){swap();main.classList.add('enter');return}
      if(a)a.style.viewTransitionName='photo';
      var vt=morph(function(){if(a)a.style.viewTransitionName='';swap();b=hero()||tile(from);if(a&&b)b.style.viewTransitionName='photo'});
      vt.ready.catch(function(){});vt.finished.catch(function(){}).then(function(){if(b)b.style.viewTransitionName=''});
    });
  }).catch(function(){if(id===trip)location.href=u.href});
}
if(window.AbortController&&window.DOMParser&&history.pushState){
  mark();var kept=store[now];
  addEventListener('scroll',function(){if(history.state&&history.state.id===now)store[now]=Math.round(scrollY)},{passive:true});
  history.scrollRestoration='manual';if(!location.hash&&kept)scrollTo({top:kept,behavior:'instant'});
  document.addEventListener('click',function(e){var a=e.target.closest('a[href]');if(!wants(a,e))return;
    if(a.pathname===here){if(a.hash)return;e.preventDefault();setMenu(false);if(drawer.open)drawer.close();scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});return}
    e.preventDefault();travel(a.href)});
  addEventListener('popstate',function(){if(location.pathname===here){mark();jump(location.hash,store[now]);return}travel(location.href,true)});
  ['pointerover','touchstart','focusin'].forEach(function(t){document.addEventListener(t,function(e){var a=e.target.closest&&e.target.closest('a[href]');if(wants(a)&&a.pathname!==here)fetchPage(a.pathname).catch(function(){})},{passive:true})});
}
boot();
})();
