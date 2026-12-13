(function(){
var cur=null,curBtn=null,rate=1;
var sp=document.getElementById('speed');
try{if(localStorage.getItem('fzb-rate')==='0.8'){rate=0.8}}catch(e){}
function showRate(){sp.textContent=(rate===1?'1.0':'0.8')+'×';sp.classList.toggle('slow',rate!==1);sp.title=rate===1?'Нормална скорост (натисни за бавно 0.8×)':'Бавен режим 0.8× (натисни за нормална)';}
showRate();
sp.addEventListener('click',function(){rate=rate===1?0.8:1;try{localStorage.setItem('fzb-rate',String(rate))}catch(e){}showRate();if(cur){cur.playbackRate=rate}});
function stop(){if(cur){cur.pause();cur.onended=null;try{cur.currentTime=0}catch(e){}}if(curBtn){curBtn.classList.remove('playing','loading')}cur=null;curBtn=null;}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('button.au');if(!b)return;e.preventDefault();
 var same=(b===curBtn);stop();if(same)return;
 var a=new Audio('audio/'+b.getAttribute('data-a')+'.mp3');
 a.preload='auto';a.playbackRate=rate;try{a.preservesPitch=true;a.webkitPreservesPitch=true}catch(x){}
 cur=a;curBtn=b;b.classList.add('loading');
 a.addEventListener('playing',function(){if(cur===a){b.classList.remove('loading');b.classList.add('playing');a.playbackRate=rate}});
 a.onended=function(){if(cur===a)stop()};a.onerror=function(){if(cur===a)stop()};
 var p=a.play();if(p&&p.catch)p.catch(function(){if(cur===a)stop()});
});
var body=document.body;
document.getElementById('menu').addEventListener('click',function(){body.classList.toggle('open')});
document.getElementById('scrim').addEventListener('click',function(){body.classList.remove('open')});
var links=[].slice.call(document.querySelectorAll('nav#side a'));
links.forEach(function(l){l.addEventListener('click',function(){body.classList.remove('open')})});
if('IntersectionObserver' in window){
 var map={};links.forEach(function(l){map[l.getAttribute('data-s')]=l});
 var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){var id=en.target.id;if(id==='home')id='intro';if(map[id]){links.forEach(function(x){x.classList.remove('on')});map[id].classList.add('on');}}})},{rootMargin:'-40% 0px -55% 0px'});
 document.querySelectorAll('main section[id]').forEach(function(s){io.observe(s)});
}
})();
