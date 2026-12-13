(function(){
'use strict';
/* ---------- storage ---------- */
var LS={
  get:function(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};
var learned=LS.get('fzb-learned',{})||{};
var writes=LS.get('fzb-write',{})||{};
function saveLearned(){LS.set('fzb-learned',learned)}
function saveWrites(){LS.set('fzb-write',writes)}

/* ---------- audio (single shared element, unlocked on first tap) ---------- */
var player=new Audio();
player.preload='none';
var curBtn=null, rate=1, unlocked=false;
var sp=document.getElementById('speed');
try{if(localStorage.getItem('fzb-rate')==='0.8'){rate=0.8}}catch(e){}
function showRate(){if(!sp)return;sp.textContent=(rate===1?'1.0':'0.8')+'×';sp.classList.toggle('slow',rate!==1);sp.title=rate===1?'Нормална скорост (натисни за бавно 0.8×)':'Бавен режим 0.8× (натисни за нормална)';}
showRate();
if(sp)sp.addEventListener('click',function(){rate=rate===1?0.8:1;try{localStorage.setItem('fzb-rate',String(rate))}catch(e){}showRate();player.playbackRate=rate});
function clearBtn(){if(curBtn){curBtn.classList.remove('playing','loading')}curBtn=null}
function stopAudio(){try{player.pause()}catch(e){}clearBtn()}
player.addEventListener('playing',function(){if(curBtn){curBtn.classList.remove('loading');curBtn.classList.add('playing')}player.playbackRate=rate});
player.addEventListener('ended',clearBtn);
player.addEventListener('error',function(){if(curBtn)clearBtn()});
function playBtn(b){
  var id=b.getAttribute('data-a'); if(!id)return;
  if(curBtn===b && !player.paused){stopAudio();return}
  clearBtn();
  curBtn=b; b.classList.add('loading');
  player.src='audio/'+id+'.mp3';
  player.playbackRate=rate;
  var p=player.play();
  if(p&&p.catch)p.catch(function(err){ if(curBtn===b && err && err.name!=='AbortError'){ /* keep button state clean */ clearBtn(); } });
}

/* ---------- helpers ---------- */
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function phFmt(s){return esc(s).replace(/\(г\)/g,"<sup class='ng'>г</sup>")}
function audioBtn(id,label){return '<button class="au" type="button" data-a="'+esc(id)+'" aria-label="Чуй: '+esc(label)+'" title="Чуй произношението"><span class="ic"></span></button>'}

/* ---------- word card renderer (daily words) ---------- */
function card4(w){
  return '<div class="w4" data-wid="'+esc(w.id)+'" data-fr="'+esc(w.fr)+'">'
   +'<button class="learn" type="button" aria-pressed="false" title="Маркирай като научена" aria-label="Маркирай като научена"><span class="lk">✓</span></button>'
   +'<div class="r1 fr big">'+audioBtn(w.audio,w.fr)+'<span>'+esc(w.fr)+'</span><span class="rk" title="Честотен ранг">#'+esc(w.rank||'')+'</span></div>'
   +'<div class="r2 en"><span class="lbl">EN</span><span>'+esc(w.en)+'</span></div>'
   +'<div class="r3 bg"><span class="lbl">БГ</span><span>'+esc(w.bg)+'</span></div>'
   +'<div class="r4 ph"><span class="lbl">произн.</span><span>['+phFmt(w.ph)+']</span></div>'
   +'<details class="wp"><summary>✍️ Пиши думата <span class="wpc"></span></summary><div class="wpb"></div></details>'
   +'</div>';
}

/* ---------- learned marks ---------- */
function applyLearned(card){
  var id=card.getAttribute('data-wid'); var on=!!learned[id];
  card.classList.toggle('learned',on);
  var b=card.querySelector('.learn'); if(b){b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('on',on)}
}
function refreshAllCards(){document.querySelectorAll('.w4[data-wid]').forEach(applyLearned)}
var dailyData=null;
function countLearned(prefix,total){var n=0;for(var k in learned){if(learned[k]&&k.indexOf(prefix)===0)n++}return n}
function updateCounters(){
  var dl=countLearned('daily:');
  var e=document.getElementById('gp-daily'); if(e)e.textContent=dl+' / 1000';
  var bar=document.getElementById('gp-daily-bar'); if(bar)bar.style.width=(dl/10)+'%';
  var pm=document.querySelectorAll('#premiers .w4[data-wid]').length;
  var ls=document.querySelectorAll('section.lesson .w4[data-wid]').length;
  var av=document.querySelectorAll('#avia .w4[data-wid]').length;
  var set=function(id,pre,tot){var x=document.getElementById(id);if(x)x.textContent=countLearned(pre)+' / '+tot};
  set('gp-premiers','premiers:',pm); set('gp-lessons','lesson-',ls); set('gp-avia','avia:',av);
  document.querySelectorAll('.secprog').forEach(function(s){
    var sec=s.getAttribute('data-sec');
    if(sec==='premiers')s.textContent='Научени: '+countLearned('premiers:')+' / '+pm;
    if(sec==='daily')s.textContent='Научени думи: '+dl+' / 1000';
  });
  // per-day progress
  if(dailyData && currentDay){
    var d=dailyData.days[currentDay-1]; var ids=dayIds(d); var n=ids.filter(function(i){return learned[i]}).length;
    var dp=document.getElementById('dayprog'); if(dp)dp.textContent='Научени: '+n+' / '+ids.length;
  }
  document.querySelectorAll('.dday').forEach(function(b){
    var dnum=+b.getAttribute('data-day'); if(!dailyData)return;
    var ids=dayIds(dailyData.days[dnum-1]); var n=ids.filter(function(i){return learned[i]}).length;
    var f=b.querySelector('.dfill'); if(f)f.style.width=(n/ids.length*100)+'%';
    b.classList.toggle('done',n===ids.length); 
    var ck=b.querySelector('.dcheck'); if(ck)ck.textContent=(n===ids.length?'✓':'');
  });
  applyFilters();
}
function dayIds(d){var a=[];d.blocks.forEach(function(b){b.words.forEach(function(w){a.push(w.id)})});return a}

/* ---------- filters ---------- */
function applyFilters(){
  document.querySelectorAll('input[data-filter]').forEach(function(inp){
    var sec=document.getElementById(inp.getAttribute('data-filter')); if(!sec)return;
    sec.classList.toggle('only-unlearned',inp.checked);
  });
  var df=document.getElementById('dayfilter');
  var dv=document.getElementById('dayview');
  if(df&&dv)dv.classList.toggle('only-unlearned',df.checked);
}

/* ---------- writing practice ---------- */
function norm(s){return String(s).normalize('NFC').replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g,"'").replace(/\s+/g,' ').trim().toLowerCase()}
function stripAcc(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC')}
function targetOf(fr){return fr.replace(/\s*\([^)]*\)/g,'').trim()}
function checkLine(inp,fr){
  var v=norm(inp.value); var t=norm(targetOf(fr));
  var line=inp.parentElement; var mark=line.querySelector('.wm'); var hint=line.querySelector('.wh');
  line.classList.remove('ok','bad','accent');
  if(!v){mark.textContent='';hint.textContent='';return null}
  if(v===t){line.classList.add('ok');mark.textContent='✓';hint.textContent='';return true}
  if(stripAcc(v)===stripAcc(t)){line.classList.add('ok','accent');mark.textContent='✓';hint.textContent='точно: '+targetOf(fr);return true}
  line.classList.add('bad');mark.textContent='✗';hint.textContent='';return false
}
function buildPractice(det){
  if(det.getAttribute('data-built'))return;
  det.setAttribute('data-built','1');
  var card=det.closest('.w4'); var id=card.getAttribute('data-wid'); var fr=card.getAttribute('data-fr');
  var saved=writes[id]||[];
  var h='<div class="wpl">';
  for(var i=0;i<10;i++){
    h+='<label class="wl"><span class="wn">'+(i+1)+'.</span><input type="text" lang="fr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" aria-label="Ред '+(i+1)+'" value="'+esc(saved[i]||'')+'"><span class="wm"></span><span class="wh"></span></label>';
  }
  h+='</div><div class="wpf"><span class="wps"></span><button type="button" class="wlearn">✓ Маркирай като научена</button><button type="button" class="wclear">Изчисти</button></div>';
  det.querySelector('.wpb').innerHTML=h;
  det.querySelectorAll('input').forEach(function(inp){checkLine(inp,fr)});
  updatePractice(det);
}
function updatePractice(det){
  var card=det.closest('.w4'); var fr=card.getAttribute('data-fr');
  var n=0; det.querySelectorAll('input').forEach(function(inp){ if(checkLine(inp,fr)===true)n++ });
  var c=det.querySelector('.wpc'); if(c)c.textContent=n+'/10';
  var s=det.querySelector('.wps'); if(s)s.textContent='Верни: '+n+' / 10';
  var wl=det.querySelector('.wlearn'); if(wl)wl.style.display=(n===10)?'inline-block':'none';
}
function savePractice(det){
  var card=det.closest('.w4'); var id=card.getAttribute('data-wid');
  var vals=[]; det.querySelectorAll('input').forEach(function(inp){vals.push(inp.value)});
  if(vals.some(function(v){return v}))writes[id]=vals; else delete writes[id];
  saveWrites();
}
function restorePracticeCounts(){
  document.querySelectorAll('.w4[data-wid]').forEach(function(card){
    var id=card.getAttribute('data-wid'); var v=writes[id]; var c=card.querySelector('.wpc'); if(!c)return;
    if(!v){c.textContent='';return}
    var fr=card.getAttribute('data-fr'); var t=norm(targetOf(fr)); var n=0;
    v.forEach(function(x){var q=norm(x); if(q && (q===t||stripAcc(q)===stripAcc(t)))n++});
    c.textContent=n+'/10';
  });
}
document.addEventListener('toggle',function(e){var d=e.target; if(d.classList&&d.classList.contains('wp')&&d.open){buildPractice(d)}},true);

/* ---------- daily words ---------- */
var currentDay=1;
var BANDS={easy:'Много лесни',medium:'Средни',hard:'По-трудни'};
function dayIdsAll(){}
function renderDay(n,pushHash){
  if(!dailyData)return;
  n=Math.max(1,Math.min(dailyData.days.length,n|0));
  currentDay=n;
  var d=dailyData.days[n-1];
  var sim=d.type==='similarity';
  var h='<div class="dayhead'+(sim?' sim':'')+'" id="day-'+n+'"><div class="dh1"><span class="dnum">Ден '+n+' / '+dailyData.days.length+'</span>'
    +(sim?'<span class="simtag">По сходство · '+esc(d.similarity.short)+'</span>':'<span class="gentag">Общи думи</span>')
    +'<span class="dayprog" id="dayprog"></span></div>'
    +(sim?'<p class="simnote"><b>'+esc(d.similarity.pattern)+'.</b> '+esc(d.similarity.note)+'</p>':'')
    +'<label class="flt"><input type="checkbox" id="dayfilter"> Покажи само ненаучените</label></div>';
  d.blocks.forEach(function(b){
    h+='<h3 class="bandh band-'+b.band+'">'+BANDS[b.band]+' <small>('+b.words.length+')</small></h3><div class="wgrid">';
    b.words.forEach(function(w){h+='<div class="pmcard band-'+b.band+'">'+card4(w)+'</div>'});
    h+='</div>';
  });
  h+='<div class="pn"><button type="button" class="dpv"'+(n===1?' disabled':'')+'>← Предишен ден</button><button type="button" class="dnx"'+(n===dailyData.days.length?' disabled':'')+'>Следващ ден →</button></div>';
  var dv=document.getElementById('dayview'); dv.innerHTML=h;
  // nav state
  var grp=Math.floor((n-1)/10);
  renderGroups(grp);
  document.getElementById('dlabel').textContent='Ден '+n+' / '+dailyData.days.length;
  document.getElementById('dprev').disabled=(n===1);
  document.getElementById('dnext').disabled=(n===dailyData.days.length);
  LS.set('fzb-day',n);
  if(pushHash){try{history.replaceState(null,'','#day-'+n)}catch(e){}}
  refreshAllCards(); restorePracticeCounts(); updateCounters();
}
var shownGroup=0;
function renderGroups(g){
  shownGroup=g;
  var gs=document.getElementById('dgroups'); var ds=document.getElementById('ddays');
  var total=dailyData.days.length; var ng=Math.ceil(total/10);
  var h='';
  for(var i=0;i<ng;i++){h+='<button type="button" class="dgrp'+(i===g?' on':'')+'" data-g="'+i+'">Дни '+(i*10+1)+'–'+Math.min(total,(i+1)*10)+'</button>'}
  gs.innerHTML=h;
  h='';
  for(var d=g*10+1; d<=Math.min(total,(g+1)*10); d++){
    var dd=dailyData.days[d-1]; var sim=dd.type==='similarity';
    h+='<button type="button" class="dday'+(sim?' sim':'')+(d===currentDay?' on':'')+'" data-day="'+d+'"><span class="dn">'+d+'</span><span class="dcheck"></span>'
      +(sim?'<small>По сходство<br>'+esc(dd.similarity.short)+'</small>':'<small>&nbsp;<br>&nbsp;</small>')
      +'<span class="dbar"><i class="dfill"></i></span></button>';
  }
  ds.innerHTML=h;
}
function loadDaily(cb){
  if(dailyData){cb();return}
  fetch('data/daily_words.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(j){dailyData=j;cb()}).catch(function(){var dv=document.getElementById('dayview'); if(dv)dv.innerHTML='<p>Грешка при зареждане на данните.</p>'});
}
function dayFromHash(){var m=/^#day-(\d+)$/.exec(location.hash); return m?+m[1]:null}
function initDaily(){
  if(!document.getElementById('daily'))return;
  loadDaily(function(){
    var hd=dayFromHash();
    var n=hd||LS.get('fzb-day',1)||1;
    renderDay(n,false);
    if(hd){var el=document.getElementById('daily'); if(el)setTimeout(function(){el.scrollIntoView()},50)}
  });
}
window.addEventListener('hashchange',function(){var n=dayFromHash(); if(n){loadDaily(function(){renderDay(n,false); var el=document.getElementById('daily'); if(el)el.scrollIntoView()})}});

/* ---------- settings ---------- */
function openSettings(){
  var m=document.getElementById('setmodal');
  if(!m){
    m=document.createElement('div'); m.id='setmodal'; m.className='modal';
    m.innerHTML='<div class="modalbox"><h3>Настройки на напредъка</h3><p>Научени думи и упражнения за писане.</p>'
     +'<button type="button" id="expbtn">⬇ Експорт на напредъка</button> <button type="button" id="impbtn">⬆ Импорт</button> <button type="button" id="resetbtn" class="danger">Изчисти всичко</button>'
     +'<textarea id="exparea" placeholder="Тук се показва експортът; за импорт поставете текста тук и натиснете Импорт отново."></textarea>'
     +'<div><button type="button" id="closebtn">Затвори</button></div></div>';
    document.body.appendChild(m);
  }
  m.classList.add('open');
}

/* ---------- global click ---------- */
document.addEventListener('click',function(e){
  var t=e.target;
  var b=t.closest&&t.closest('button.au[data-a]');
  if(b){e.preventDefault();playBtn(b);return}
  var lb=t.closest&&t.closest('button.learn');
  if(lb){var card=lb.closest('.w4');var id=card.getAttribute('data-wid'); if(learned[id])delete learned[id]; else learned[id]=1; saveLearned(); applyLearned(card); updateCounters(); return}
  var wl=t.closest&&t.closest('button.wlearn');
  if(wl){var c2=wl.closest('.w4'); learned[c2.getAttribute('data-wid')]=1; saveLearned(); applyLearned(c2); updateCounters(); return}
  var wc=t.closest&&t.closest('button.wclear');
  if(wc){var det=wc.closest('details.wp'); det.querySelectorAll('input').forEach(function(i){i.value=''}); savePractice(det); updatePractice(det); restorePracticeCounts(); return}
  var dd=t.closest&&t.closest('.dday');
  if(dd){renderDay(+dd.getAttribute('data-day'),true); document.getElementById('daily').scrollIntoView(); return}
  var dg=t.closest&&t.closest('.dgrp');
  if(dg){renderGroups(+dg.getAttribute('data-g')); updateCounters(); return}
  if(t.closest&&(t.closest('#dprev')||t.closest('.dpv'))){renderDay(currentDay-1,true); document.getElementById('daily').scrollIntoView(); return}
  if(t.closest&&(t.closest('#dnext')||t.closest('.dnx'))){renderDay(currentDay+1,true); document.getElementById('daily').scrollIntoView(); return}
  if(t.closest&&t.closest('#settings')){openSettings();return}
  if(t.closest&&t.closest('#closebtn')){document.getElementById('setmodal').classList.remove('open');return}
  if(t.id==='setmodal'){t.classList.remove('open');return}
  if(t.closest&&t.closest('#expbtn')){document.getElementById('exparea').value=JSON.stringify({learned:learned,writes:writes});return}
  if(t.closest&&t.closest('#impbtn')){
    var ta=document.getElementById('exparea');
    if(!ta.value.trim()){ta.focus();ta.placeholder='Поставете тук експортирания текст и натиснете „Импорт“ отново.';return}
    try{var o=JSON.parse(ta.value); if(o.learned)learned=o.learned; if(o.writes)writes=o.writes; saveLearned(); saveWrites(); refreshAllCards(); restorePracticeCounts(); updateCounters(); if(dailyData)renderDay(currentDay,false); alert('Напредъкът е импортиран.')}catch(err){alert('Невалидни данни.')}
    return
  }
  if(t.closest&&t.closest('#resetbtn')){
    if(confirm('Да изтрия ли всички маркирани научени думи и написаните упражнения?')){learned={};writes={};saveLearned();saveWrites();document.querySelectorAll('details.wp[data-built]').forEach(function(d){d.removeAttribute('data-built');d.querySelector('.wpb').innerHTML='';d.open=false});refreshAllCards();restorePracticeCounts();updateCounters(); if(dailyData)renderDay(currentDay,false);}
    return
  }
});
document.addEventListener('input',function(e){
  var inp=e.target; if(!inp.matches||!inp.matches('.wl input'))return;
  var det=inp.closest('details.wp'); updatePractice(det); savePractice(det);
});
document.addEventListener('change',function(e){
  if(e.target.matches&&(e.target.matches('input[data-filter]')||e.target.id==='dayfilter'))applyFilters();
});

/* ---------- nav ---------- */
var body=document.body;
var menu=document.getElementById('menu');
if(menu)menu.addEventListener('click',function(){body.classList.toggle('open')});
var scrim=document.getElementById('scrim');
if(scrim)scrim.addEventListener('click',function(){body.classList.remove('open')});
var links=[].slice.call(document.querySelectorAll('nav#side a'));
links.forEach(function(l){l.addEventListener('click',function(e){
  body.classList.remove('open');
  var href=l.getAttribute('href');
  if(href==='#daily'){ e.preventDefault(); loadDaily(function(){ renderDay(currentDay,false); location.hash='day-'+currentDay; document.getElementById('daily').scrollIntoView(); }); }
})});
if('IntersectionObserver' in window){
  var map={};links.forEach(function(l){map[l.getAttribute('data-s')]=l});
  var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){var id=en.target.id;if(id==='home')id='intro';if(map[id]){links.forEach(function(x){x.classList.remove('on')});map[id].classList.add('on');}}})},{rootMargin:'-40% 0px -55% 0px'});
  document.querySelectorAll('main section[id]').forEach(function(s){io.observe(s)});
}

refreshAllCards(); restorePracticeCounts(); updateCounters();
initDaily();
})();
