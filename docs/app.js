{
/* 과목 데이터 OFFER 는 offer.js, 요건·학점 계산은 calc.js 에 있다 */
const {PASS,cleanPass,missing,REQ,TERMS,GR,norm,offInfo,reqInfo,reqByName,full,only,senior,yearLabel,cleanLeave,conflict,gpa,judge,overLimit,requirements}=makeCalc(OFFER);
const yrs=a=>a.length<3?' · '+a.map(y=>"'"+y).join('·')+'년만 개설':'';
function offDesc(o){
 if(!o)return '';
 const w=only(o);
 return (w?w+'학기에만 개설':'1·2학기 모두 개설')+yrs(w===2?o[4]:o[3])+(o[5]?' · '+o[5]:'')+' (24~26년 시간표)';
}
const KN={k1:'전공기초',k2:'전공필수',k3:'전공선택',k4:'교양·기타'};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const blank=()=>({v:2,items:[],leave:[],pass:[]}); // leave: 휴학한 정규학기, pass: 직접 켠 요건(졸업시험)
let st=blank(),hist=[],editId=null;

const status=(t,bad)=>{const s=$('status');s.textContent=t;s.className=bad?'bad':''};
const find=id=>st.items.find(i=>i.id===id);
function clean(d){
 if(d&&Array.isArray(d.items)){const items=d.items.filter(i=>i&&i.id).map(i=>({id:String(i.id),n:String(i.n||''),c:+i.c||0,k:KN[i.k]?i.k:'k4',t:String(i.t||''),g:GR[i.g]!==undefined?i.g:''}));return{v:2,items,leave:cleanLeave(Array.isArray(d.leave)?d.leave:[],items),pass:cleanPass(d.pass)}}
 if(d&&d.assign){ // v1 → v2
  const items=[];
  for(const[c,t]of Object.entries(d.assign))if(reqInfo(c))items.push({id:c,t:t.slice(2),g:''});
  for(const[t,v]of Object.entries(d.totals||{})){const tt=t.slice(2);const req=items.filter(i=>i.t===tt).reduce((a,i)=>a+reqInfo(i.id).c,0);if(v-req>0)items.push({id:'u'+tt,n:'기타 과목(미입력)',c:v-req,k:'k4',t:tt,g:''})}
  return{v:2,items,leave:[],pass:[]};
 }
 return blank();
}
function meters(res){
 const q=requirements(res),g=gpa(res.graded),f2=x=>x===null?'–':x.toFixed(2);
 const m=(lbl,x)=>{const pd=Math.min(100,x.done/x.need*100),pp=Math.min(100-pd,x.plan/x.need*100);
  const line=x.state==='done'?'<p class="ok">이수 완료</p>':x.state==='plan'?'<p class="pl">계획대로 들으면 충족</p>':`<p class="no">${x.left}학점 부족</p>`;
  return `<div class="m"><b>${lbl}</b><span class="num">${x.done+x.plan}<small> / ${x.need}</small></span><div class="bar"><i class="d" style="width:${pd}%"></i><i class="p" style="width:${pp}%"></i></div><p>완료 ${x.done} · 계획 ${x.plan}</p>${line}</div>`};
 const T=q.total;
 $('stat').innerHTML=`<div><b>${T.done}</b><span>이수학점</span></div><div><b>${T.plan}</b><span>계획학점</span></div><div><b>${T.need}</b><span>졸업학점</span></div><div><b>${f2(g)}</b><span>평점</span></div>`;
 $('meters').innerHTML=m('전공기초',q.basic)+m('전공필수',q.required)+m('전공(필수+선택)',q.major)+m('본교 총 학점',T);
 final(missing(res,st.pass));
}
/* 졸업시험 스위치와 최종 결과. 스위치는 새로 그리지 않고 값만 바꿔야 부드럽게 움직인다 */
function final(left){
 for(const b of document.querySelectorAll('[data-pass] button'))b.setAttribute('aria-checked',st.pass.includes(b.parentNode.dataset.pass));
 $('light').className='light '+(left.length?'red':'green');
 $('light-t').textContent=left.length?'졸업요건 미충족':'졸업요건 충족';
 $('light-d').textContent=left.length?'남은 요건: '+left.join(', '):'최종 판정은 학교 졸업사정을 따르세요.';
}
/* 휴대폰의 좁은 칸에서는 가운데 점을 숨기고 다음 줄로 내린다 */
const sub=t=>`<span class="sub2"><i> · </i>${t}</span>`;
function tile(i,out){
 const f=full(i),o=offInfo(f.n),w=only(o),bad=conflict(o,f.t,st.items,st.leave)||out.get(f.id)||'';
 return `<button type="button" class="tile ${f.k}${f.g==='F'?' f':''}${bad?' w':''}" data-id="${esc(f.id)}" aria-label="${esc(f.n)} ${f.c}학점 ${f.g||'성적 미입력'}${senior(o)?' 4학년만':''}${bad?' '+bad:''}"><span>${esc(f.n)}</span><span class="meta"><span>${f.c}학점${w?sub(w+'학기만'):''}${senior(o)?sub('4학년만'):''}</span><span class="g">${esc(f.g||'')}</span></span>${bad?`<span class="wn">${bad}</span>`:''}</button>`;
}
function render(){
 const res=judge(st.items,st.leave),draw=i=>tile(i,res.out);
 meters(res);
 $('cols').innerHTML=TERMS.map(t=>{
  const list=st.items.filter(i=>i.t===t.id).map(full);
  const cr=list.reduce((a,i)=>a+i.c,0),g=gpa(list),off=st.leave.includes(t.id),yr=yearLabel(t.id,st.items,st.leave),over=off?'':overLimit(t.id,list);
  const lv=t.s||list.some(i=>i.g)?'':`<button type="button" class="lv" data-leave="${t.id}" aria-pressed="${off}" aria-label="${t.n} 휴학">휴학</button>`; // 성적이 있으면 다닌 학기
  return `<div class="col${t.s?' s':''}${off?' off':''}" data-col="${t.id}"><div class="ch"><b>${t.n}</b>${yr?`<em class="yr">${yr}</em>`:''}<span>${cr}학점${g!==null?sub('평점 '+g.toFixed(2)):''}</span>${lv}</div><div class="zone" data-term="${t.id}">${over?`<p class="over-lim">${over}</p>`:''}${list.map(draw).join('')}<button type="button" class="add" data-add="${t.id}" aria-label="${t.n}에 과목 추가">+ <span class="wide">과목 </span>추가</button></div></div>`;
 }).join('');
 const tray=REQ.filter(r=>!find(r.id)||!find(r.id).t).map(r=>find(r.id)||{id:r.id,t:'',g:''}).concat(st.items.filter(i=>!reqInfo(i.id)&&!i.t));
 $('tray').innerHTML=(tray.length?tray.map(draw).join(''):'<p>모든 과목이 학기에 들어갔어요.</p>')+'<button type="button" class="add" data-add="">+ 과목 추가</button>';
 $('undo').disabled=!hist.length;$('reset').disabled=$('down').disabled=!st.items.length&&!st.leave.length&&!st.pass.length;
}
function offerList(){
 const ord={k1:0,k2:1,k3:2};
 const sort=a=>a.slice().sort((x,y)=>ord[x[1]]-ord[y[1]]||x[0].localeCompare(y[0],'ko'));
 const item=o=>`<button type="button" class="oi" data-offer="${esc(o[0])}"><i class="sw ${o[1]}"></i><span class="on">${esc(o[0])}</span><span class="om">${KN[o[1]]} · ${o[2]}학점${yrs(only(o)===2?o[4]:o[3])}${o[5]?' · <b>'+esc(o[5])+'</b>':''}</span></button>`;
 const col=(s,lbl)=>{const l=sort(OFFER.filter(o=>only(o)===s));return `<div><h3>${lbl}<span>${l.length}과목</span></h3>${l.map(item).join('')}</div>`};
 $('ogrid').innerHTML=col(1,'1학기에만 열림')+col(2,'2학기에만 열림');
 const both=sort(OFFER.filter(o=>!only(o)));
 $('both-n').textContent=both.length+'과목';
 $('both').innerHTML=both.map(o=>`<li><i class="sw ${o[1]}" style="display:inline-block;width:10px;height:10px;margin-right:6px"></i>${esc(o[0])}${o[5]?' · '+esc(o[5]):''}</li>`).join('');
 $('dl').innerHTML=OFFER.filter(o=>o[1]==='k3').map(o=>`<option value="${esc(o[0])}">`).join('');
}
function commit(fn){
 hist.push(JSON.stringify(st));if(hist.length>50)hist.shift();
 fn();st.leave=cleanLeave(st.leave,st.items);render();save();
}
function place(id,term){
 commit(()=>{let it=find(id);if(!it){it={id,t:'',g:''};st.items.push(it)}it.t=term;if(!term&&reqInfo(id)&&!it.g)st.items=st.items.filter(i=>i!==it)});
}
/* 수강표가 20칸이라 연도별로 바로 간다. 처음에는 과목이 있는 가장 이른 해, 없으면 26년을 보여 준다 */
let jumpTo=null;
function jump(y,smooth){
 const bd=$('board'),c=bd.querySelector(`[data-col="${y}-1"]`);
 if(!bd.offsetWidth){jumpTo=y;return} // 다른 메뉴를 보는 중이면 마이페이지로 올 때 옮긴다
 jumpTo=null;bd.scrollTo({left:bd.scrollLeft+c.getBoundingClientRect().left-bd.getBoundingClientRect().left-bd.clientLeft,behavior:smooth&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'smooth':'instant'});
}
function jumpFirst(){const t=TERMS.find(x=>st.items.some(i=>i.t===x.id));jump(t?t.id.slice(0,2):'26')}
$('years').innerHTML=[...new Set(TERMS.map(t=>t.id.slice(0,2)))].map(y=>`<button type="button" data-year="${y}">${y}년</button>`).join('');
$('years').addEventListener('click',e=>{const b=e.target.closest('[data-year]');if(b)jump(b.dataset.year,true)});
$('cols').addEventListener('click',e=>{
 const b=e.target.closest('[data-leave]');if(!b)return;const t=b.dataset.leave;
 commit(()=>{st.leave=st.leave.includes(t)?st.leave.filter(x=>x!==t):st.leave.concat(t)});
 $('cols').querySelector(`[data-leave="${t}"]`)?.focus({preventScroll:true});
});
/* 글자를 눌러도 스위치가 움직이게 줄 전체에서 받는다 */
$('passes').addEventListener('click',e=>{
 const r=e.target.closest('[data-pass]');if(!r)return;const p=r.dataset.pass;
 commit(()=>{st.pass=cleanPass(st.pass.includes(p)?st.pass.filter(x=>x!==p):st.pass.concat(p))});
});
/* 저장
   - 로그인 전: 이 브라우저(GUEST)에만 저장한다.
   - 로그인 후: 바뀐 내용을 먼저 이 브라우저(pendingKey)에 적어 두고 서버로 보낸 뒤, 성공하면 지운다.
     인터넷이 끊겨도 다음 접속 때 남아 있는 사본을 다시 보낸다. */
const GUEST='gradcheck-v2';
const pendingKey=id=>'gradcheck-pending-'+id;
let uid=null,timer=null,sending=null,saved=0;
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const writeLocal=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const dropLocal=k=>{try{localStorage.removeItem(k)}catch(e){}};
const clock=()=>new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});
let dirty=false;
function save(){
 if(!uid){
  const ok=writeLocal(GUEST,st);
  status(ok?'이 브라우저에만 저장됐어요'+(Account.enabled?' · 로그인하면 계정에 저장돼요':''):'이 브라우저에 저장할 수 없어요. 창을 닫으면 사라져요.',!ok);
  return;
 }
 saved=Date.now();dirty=true;
 writeLocal(pendingKey(uid),{...st,saved});
 status('저장 중…');
 clearTimeout(timer);timer=setTimeout(push,600);
}
/* 서버로 보내기. 한 번에 하나씩만 보내서 먼저 보낸 것이 나중 것을 덮어쓰지 않게 한다. 성공하면 true */
async function push(){
 clearTimeout(timer);
 while(sending)await sending;
 if(!uid||!dirty)return true;
 const who=uid,mark=saved;
 let ok=false;
 sending=(async()=>{try{await Account.save(who,{...st,saved:mark});ok=true}catch(e){}})();
 await sending;sending=null;
 if(uid!==who)return ok;
 if(!ok){status('계정에 저장하지 못했어요. 이 브라우저에 보관했다가 다시 보낼게요.',true);return false}
 if(saved!==mark)return push(); // 보내는 사이에 또 바뀐 경우
 dirty=false;dropLocal(pendingKey(who));status('계정에 저장됨 · '+clock());
 return true;
}

/* 끌어다 놓기 (마우스·터치 공통) */
/* 마우스: 누른 채 움직이면 바로 끌기. 터치: 0.3초 길게 누른 뒤 끌기(그 전에 움직이면 화면 스크롤) */
let drag=null,loop=null;
/* 한 번 누르면 편집창, 두 번 빠르게 누르면 학기에서 빼서 보관함으로.
   두 번째 누름이 올 수 있으므로 편집창은 0.28초 기다렸다가 연다. */
let tap={id:null,timer:0},mute=0;
/* 터치로 두 번 눌러 블록을 빼면 아래 버튼이 손가락 밑으로 올라와 함께 눌릴 수 있어서, 잠깐 동안의 클릭은 무시한다 */
document.addEventListener('click',e=>{if(e.isTrusted&&Date.now()<mute){e.preventDefault();e.stopPropagation()}},true);
function dropTap(){clearTimeout(tap.timer);const id=tap.timer?tap.id:null;tap={id:null,timer:0};return id}
function tapTile(id,second){
 const it=find(id);
 if(second&&it&&it.t){mute=Date.now()+400;place(id,'');return}
 tap={id,timer:setTimeout(()=>{dropTap();openEd(id)},280)};
}
function startDrag(){
 const d=drag;d.on=true;clearTimeout(d.timer);
 const g=d.el.cloneNode(true);g.classList.add('ghost');g.style.width=Math.min(150,d.el.offsetWidth)+'px';document.body.appendChild(g);d.ghost=g;d.el.style.opacity='.3';
 document.body.classList.add('dragging');
 try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}
 moveGhost();
 loop=setInterval(autoScroll,16);
}
function moveGhost(){
 const d=drag;if(!d||!d.ghost)return;
 d.ghost.style.left=(d.cx-d.ghost.offsetWidth*.4)+'px';d.ghost.style.top=(d.cy-24)+'px';
 const z=document.elementFromPoint(d.cx,d.cy)?.closest('[data-term]')||null;
 if(z!==d.zone){d.zone?.classList.remove('over');z?.classList.add('over');d.zone=z}
}
function autoScroll(){
 const d=drag;if(!d||!d.on)return;
 const edge=Math.min(70,innerHeight*.12);
 if(d.cy<edge)scrollBy(0,-12);else if(d.cy>innerHeight-edge)scrollBy(0,12);
 const bd=$('board'),b=bd.getBoundingClientRect(),cw=$('cols').firstElementChild.offsetWidth,side=cw*.29,step=cw/(cw<110?24:15); // 칸 너비에 맞춘 옆 넘김
 if(d.cy>b.top&&d.cy<b.bottom){if(d.cx>b.right-side)bd.scrollLeft+=step;else if(d.cx<b.left+side)bd.scrollLeft-=step}
 moveGhost();
}
function endDrag(){
 const d=drag;drag=null;clearInterval(loop);loop=null;if(!d)return d;
 clearTimeout(d.timer);document.body.classList.remove('dragging');
 if(d.ghost)d.ghost.remove();d.el.style.opacity='';d.zone?.classList.remove('over');
 return d;
}
document.addEventListener('pointerdown',e=>{
 const t=e.target.closest('.tile');if(!t||e.button>0||drag)return;
 const second=dropTap()===t.dataset.id;
 drag={id:t.dataset.id,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,el:t,on:false,ghost:null,zone:null,touch:e.pointerType!=='mouse',moved:false,second};
 if(drag.touch)drag.timer=setTimeout(()=>{if(drag&&!drag.moved)startDrag()},300);
});
document.addEventListener('pointermove',e=>{
 if(!drag)return;
 drag.cx=e.clientX;drag.cy=e.clientY;
 if(!drag.on){
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
  if(drag.touch){drag.moved=true;clearTimeout(drag.timer);drag=null;return} // 스크롤하려는 손짓
  startDrag();return;
 }
 moveGhost();
});
document.addEventListener('touchmove',e=>{if(drag&&drag.on)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('.tile'))e.preventDefault()});
document.addEventListener('pointerup',()=>{
 if(!drag)return;const wasOn=drag.on,d=endDrag();
 if(!wasOn){tapTile(d.id,d.second);return}
 if(d.zone){const term=d.zone.dataset.term;const cur=find(d.id);if((cur?cur.t:'')!==term)place(d.id,term)}
});
document.addEventListener('pointercancel',()=>{if(drag)endDrag()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const t=e.target.closest?.('.tile');if(t){e.preventDefault();openEd(t.dataset.id)}}if(e.key==='Escape'){if(closeInfo())return;closeLeave();if($('ov').classList.contains('on'))closeEd();closeLogin();closeReset()}});

document.addEventListener('click',e=>{
 const a=e.target.closest('[data-add]');if(a){openEd(null,a.dataset.add);return}
 const of=e.target.closest('[data-offer]');
 if(of){const o=offInfo(of.dataset.offer);if(!o)return;const r=reqByName(o[0]);
  if(r){openEd(r.id);return}
  const ex=st.items.find(i=>!reqInfo(i.id)&&norm(i.n)===norm(o[0]));
  if(ex){openEd(ex.id);return}
  openEd(null,'',{n:o[0],c:o[2],k:o[1]});return}
});

/* 위쪽 메뉴. 주소의 #plan, #terms, #howto, #help 로 나누어 뒤로 가기와 새로고침이 그대로 통한다 */
const TABS=['plan','terms','howto','help'];let tab='plan',toastTimer=null;
function showTab(){
 const k=location.hash.slice(1);tab=TABS.includes(k)?k:'plan';
 for(const t of TABS)$('tab-'+t).hidden=t!==tab;
 for(const e of document.querySelectorAll('[data-plan]'))e.hidden=tab!=='plan';
 for(const l of $('tabs').querySelectorAll('a'))l.hash==='#'+tab?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current');
 $('toast').hidden=true;
 if(tab==='plan'&&jumpTo)jump(jumpTo);
}
addEventListener('hashchange',()=>{showTab();const y=$('tabs').previousElementSibling.offsetHeight;if(scrollY>y)scrollTo(0,y)});
showTab();
/* 수강표가 안 보이는 메뉴에서 계획을 바꾸면 바뀌었다고 알려 준다 */
function tell(t){if(tab==='plan')return;$('toast-t').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true},8000)}

/* 편집창 */
$('f-t').innerHTML='<option value="">보관함(미정)</option>'+TERMS.map(t=>`<option value="${t.id}">${t.n}</option>`).join('');
$('f-g').innerHTML='<option value="">미입력(계획)</option>'+Object.keys(GR).map(g=>`<option>${g}</option>`).join('');
/* 새로 넣는 과목이 아직 안 놓은 필수 과목이면, 똑같은 과목을 하나 더 만들지 않고 그 필수 과목을 쓴다 */
function sameReq(n){const r=reqByName(n),it=r&&find(r.id);return r&&!(it&&(it.t||it.g))?r.id:null}
function edInfo(){
 const n=$('f-n').value,o=offInfo(n),t=$('f-t').value,g=$('f-g').value,id=editId||sameReq(n)||'new';
 // 저장했을 때의 배치로 미리 판단
 const next=st.items.filter(i=>i.id!==id).concat({id,n,c:+$('f-c').value,k:$('f-k').value,t,g});
 const leave=cleanLeave(st.leave,next),bad=conflict(o,t,next,leave),dup=bad?'':judge(next,leave).out.get(id);
 const p=$('f-info');
 p.textContent=leave.includes(t)?'휴학으로 표시한 학기예요. 학기를 확인하세요.':bad?`이 과목은 ${bad}. 학기를 확인하세요.`:dup?'같은 과목이 이미 있어서 학점은 한 번만 계산돼요.':offDesc(o);
 p.className=bad||dup?'no':'';
}
$('f-n').addEventListener('input',()=>{
 const o=offInfo($('f-n').value);
 if(o&&!$('f-c').disabled){$('f-c').value=String(o[2]);$('f-k').value=o[1]}
 edInfo();
});
$('f-t').addEventListener('change',edInfo);$('f-g').addEventListener('change',edInfo);
function openEd(id,term,preset){
 editId=id;
 const it=id?full(find(id)||{...reqInfo(id),t:'',g:''}):{n:'',c:3,k:'k3',t:term||'',g:'',...(preset||{})};
 $('dt').textContent=id?'과목 수정':'과목 추가';
 $('f-n').value=it.n;$('f-c').value=String(it.c);$('f-k').value=it.k;$('f-t').value=it.t||'';$('f-g').value=it.g||'';
 const fx=!!(id&&reqInfo(id));
 for(const f of['f-n','f-c','f-k'])$(f).disabled=fx;
 $('f-del').style.display=id&&(!fx||it.t||it.g)?'':'none'; // 필수 과목은 학기나 성적이 있을 때만
 edInfo();
 $('ov').classList.add('on');(fx||preset?$('f-t'):$('f-n')).focus();
}
function closeEd(){$('ov').classList.remove('on');editId=null}
$('f-x').onclick=closeEd;
$('ov').addEventListener('click',e=>{if(e.target===$('ov'))closeEd()});
$('f-del').onclick=()=>{const id=editId;closeEd();commit(()=>{st.items=st.items.filter(i=>i.id!==id)});tell('과목을 뺐어요.') /* 필수 과목은 지워도 보관함에 다시 나타난다 */};
$('dlg').addEventListener('submit',e=>{
 e.preventDefault();
 const n=$('f-n').value.trim();if(!editId&&!n){$('f-n').focus();return}
 const id=editId||sameReq(n),t=$('f-t').value,g=$('f-g').value;
 closeEd();
 commit(()=>{
  if(id&&reqInfo(id)){let it=find(id);if(!it){it={id};st.items.push(it)}it.t=t;it.g=g;if(!t&&!g)st.items=st.items.filter(i=>i!==it);return}
  if(id){const it=find(id);Object.assign(it,{n,c:+$('f-c').value,k:$('f-k').value,t,g});return}
  st.items.push({id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n,c:+$('f-c').value,k:$('f-k').value,t,g});
 });
 tell(t?TERMS.find(x=>x.id===t).n+' 칸에 넣었어요.':'보관함에 넣었어요.');
});
$('undo').onclick=()=>{if(!hist.length)return;st=JSON.parse(hist.pop());render();save()};
/* 계획을 통째로 바꾸는 일(전부 지우기, 불러오기)은 확인 팝업을 거친다. 빠르게 두 번 눌러도 실행되지 않게 실행 버튼은 1초 뒤에 켠다 */
let resetTimer=null,resetRun=null;
function closeReset(){clearTimeout(resetTimer);resetRun=null;$('rov').classList.remove('on')}
function askFirst(title,ok,msg,run){
 $('rt').textContent=title;$('r-ok').textContent=ok;$('r-ok').className='del';$('r-msg').textContent=msg;resetRun=run;
 $('r-ok').disabled=true;clearTimeout(resetTimer);resetTimer=setTimeout(()=>{$('r-ok').disabled=false},1000);
 $('rov').classList.add('on');$('r-x').focus({preventScroll:true});$('rov').firstElementChild.scrollTop=0;
}
$('reset').onclick=()=>askFirst('정말 전부 지울까요?','전부 지우기',`넣어 둔 과목 ${st.items.length}개와 성적, 휴학 표시, 졸업시험 표시가 모두 지워져요.${uid?' 계정에 저장된 계획도 함께 지워져요.':''} 창을 닫거나 새로고침하기 전까지는 마이페이지의 되돌리기로 살릴 수 있어요.`,()=>{st=blank()});
$('r-x').onclick=closeReset;
$('rov').addEventListener('click',e=>{if(e.target===$('rov')&&!$('r-ok').disabled)closeReset()});
$('r-ok').onclick=()=>{const run=resetRun;closeReset();if(run){commit(run);jumpFirst();tell('계획을 바꿨어요.')}};

/* 내려받기·불러오기 */
const planFile=makePlanFile({PASS,TERMS,GR,full,reqByName},KN);
$('down').onclick=()=>{
 const d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([planFile.toCsv(st.items,st.leave,st.pass)],{type:'text/csv;charset=utf-8'}));
 a.href=url;a.download=`졸업계획-${day}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
 $('f-msg').textContent='계획을 파일로 내려받았어요. 성적이 그대로 보이는 파일이니 보관에 주의하세요.';
};
$('up').onclick=()=>$('upf').click();
$('upf').onchange=async()=>{
 const f=$('upf').files[0];$('upf').value='';if(!f)return;
 let got=null;
 if(f.size<=200000)try{got=planFile.fromCsv(planFile.decode(await f.arrayBuffer()))}catch(e){}
 if(!got||!got.items.length&&!got.leave.length&&!got.pass.length){$('f-msg').textContent='불러오지 못했어요. 이 사이트에서 내려받은 CSV 파일인지 확인해 주세요.';return}
 $('f-msg').textContent='';
 askFirst('이 파일로 바꿀까요?','불러오기',`파일에서 과목 ${got.items.length}개를 찾았어요.${got.bad?` 읽지 못한 ${got.bad}줄은 빠져요.`:''} 지금 넣어 둔 과목 ${st.items.length}개는 파일 내용으로 바뀌어요. 창을 닫거나 새로고침하기 전까지는 마이페이지의 되돌리기로 살릴 수 있어요.`,()=>{st=clean(got)});
};

/* 성적표 PDF: 찾은 과목을 먼저 보여 주고, 확인하면 지금 계획에 합친다 */
const gradePdf=makeGradePdf({TERMS,GR,norm,full,offInfo,reqInfo,reqByName});let pdfJob=0;
$('pdf').onclick=()=>{pdfJob++;$('d-msg').textContent='';$('d-ok').disabled=false;openInfo('dov','d-ok',$('pdf'))};
$('d-ok').onclick=()=>$('pdff').click();
$('d-x').onclick=()=>closeInfo();
$('pdff').onchange=async()=>{
 const f=$('pdff').files[0];$('pdff').value='';if(!f)return;
 const job=++pdfJob,say=t=>{$('d-msg').textContent=t};let got=null,lost=false;
 say('성적표를 읽는 중이에요…');$('d-ok').disabled=true;
 if(f.size<=10000000)try{got=gradePdf.rows(await gradePdf.read(await f.arrayBuffer()))}catch(e){lost=e.code==='lib'}
 if(job!==pdfJob||!$('dov').classList.contains('on'))return; // 읽는 사이에 창을 닫은 경우
 $('d-ok').disabled=false;
 if(!got){say(lost?'PDF를 읽는 프로그램을 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.':'성적표를 읽지 못했어요. 포털의 보관성적조회에서 출력한 PDF인지 확인해 주세요.');return}
 const miss=got.bad.length?`읽지 못했거나 25~29년이 아니어서 빠지는 과목 ${got.bad.length}개: ${got.bad.join(', ')}`:'';
 if(!got.rows.length){say(miss||'성적표에 과목이 없어요.');return}
 if(JSON.stringify(gradePdf.merge(st.items,got.rows))===JSON.stringify(st.items)){say('성적표의 과목이 이미 모두 들어 있어요.'+(miss?' '+miss:''));return}
 closeInfo();
 const at=t=>TERMS.findIndex(x=>x.id===t),line=r=>`${TERMS[at(r.t)].n} · ${r.n} · ${r.c}학점 · ${r.g||'성적 없음(계획)'}`;
 askFirst('이 과목들을 넣을까요?','넣기',`성적표에서 과목 ${got.rows.length}개를 찾았어요.\n\n${got.rows.slice().sort((a,b)=>at(a.t)-at(b.t)).map(line).join('\n')}\n${miss?'\n'+miss+'\n':''}\n성적표와 맞는지 확인하세요. 다른 계획은 그대로 둬요.`,()=>{st.items=gradePdf.merge(st.items,got.rows)});
 $('r-ok').className='pri';
};

/* 읽기만 하는 창: 개인정보 안내, 학점·재수강 규정. 닫으면 열었던 버튼으로 돌아간다 */
const INFO=['pov','gov','dov'];let infoFrom=null;
function openInfo(id,x,from){infoFrom=from;$(id).classList.add('on');$(x).focus({preventScroll:true});$(id).firstElementChild.scrollTop=0}
function closeInfo(){const id=INFO.find(i=>$(i).classList.contains('on'));if(!id)return false;$(id).classList.remove('on');infoFrom?.focus({preventScroll:true});return true}
for(const b of document.querySelectorAll('[data-privacy]'))b.onclick=()=>openInfo('pov','p-x',b);
$('guide').onclick=()=>openInfo('gov','g-x',$('guide'));
$('p-x').onclick=$('g-x').onclick=closeInfo;
for(const id of INFO)$(id).addEventListener('click',e=>{if(e.target===$(id))closeInfo()});

/* 로그인·로그아웃 */
function showAccount(){$('login').hidden=!Account.enabled||!!uid;$('logout').hidden=$('leave').hidden=!uid}
function openGuest(msg,bad){
 clearTimeout(timer);uid=null;dirty=false;hist=[];
 st=clean(readLocal(GUEST)||readLocal('gradcheck-v1'));
 render();jumpFirst();showAccount();
 status(msg||Account.problem||('이 브라우저에만 저장돼요'+(Account.enabled?' · 로그인하면 계정에 저장돼요':'')),bad||!!Account.problem);
}
async function openUser(id){
 status('계정에서 불러오는 중…');
 const cloud=await Account.load(id); // 실패하면 여기서 멈춘다: 못 읽은 계획을 빈 계획으로 덮어쓰지 않기 위해
 const pend=readLocal(pendingKey(id)),guest=clean(readLocal(GUEST)||readLocal('gradcheck-v1'));
 uid=id;hist=[];dirty=false;
 if(pend&&(!cloud||(pend.saved||0)>(cloud.saved||0))){st=clean(pend);save();await push()}
 else if(cloud){
  dropLocal(pendingKey(id));st=clean(cloud);
  if(cloud.encrypted)status('계정에서 불러왔어요');
  else{save();await push()} // 암호화를 넣기 전에 저장한 계획은 바로 암호화해서 다시 저장
 }
 else if(guest.items.length||guest.leave.length||guest.pass.length){st=guest;save();if(await push()){dropLocal(GUEST);dropLocal('gradcheck-v1')}}
 else{st=clean(null);status('바꾸면 계정에 자동으로 저장돼요')}
 render();jumpFirst();showAccount();
}
let joining=false,busy=false;
function setMode(j){
 joining=j;$('lt').textContent=$('l-ok').textContent=j?'가입하기':'로그인';
 $('l-mode').textContent=j?'이미 가입했어요':'처음이에요';
 $('l-pw2-row').hidden=!j;$('l-pw2').required=j;$('l-agree-row').hidden=!j;$('l-agree').required=j;$('l-pw').autocomplete=j?'new-password':'current-password';$('l-err').textContent='';
}
function closeLogin(){if(busy)return;$('lov').classList.remove('on');$('ldlg').reset()}
$('login').onclick=()=>{setMode(false);$('lov').classList.add('on');$('l-id').focus()};
$('l-mode').onclick=()=>setMode(!joining);
$('l-x').onclick=closeLogin;
$('ldlg').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 const id=$('l-id').value.trim(),pw=$('l-pw').value;
 if(joining&&pw!==$('l-pw2').value){$('l-err').textContent='비밀번호가 서로 달라요.';return}
 busy=true;$('l-ok').disabled=true;$('l-err').textContent='';
 let who=null,err='';
 try{who=await(joining?Account.signUp(id,pw):Account.signIn(id,pw))}catch(x){err=x.message}
 if(who)try{await openUser(who)}catch(x){loadFailed(x)}
 busy=false;$('l-ok').disabled=false;
 if(who)closeLogin();else $('l-err').textContent=err;
});
function loadFailed(x){
 openGuest(x&&x.code==='decrypt'?'저장된 계획의 암호를 풀지 못했어요. 지금 바꾸는 내용은 계정에 저장되지 않아요.':'계정의 계획을 불러오지 못했어요. 새로고침해 주세요. 지금 바꾸는 내용은 계정에 저장되지 않아요.',true);
}
$('logout').onclick=async()=>{
 if(!await push()&&!confirm('아직 계정에 저장되지 않은 변경이 있어요. 그래도 로그아웃할까요? 저장 안 된 변경은 사라져요.'))return;
 const who=uid;
 busy=true; // 아래 onChange 가 이 탭의 로그아웃을 다른 탭의 로그아웃으로 착각하지 않게
 try{await Account.signOut()}catch(e){status('로그아웃하지 못했어요. 다시 눌러 주세요.',true);return}finally{busy=false}
 if(who)dropLocal(pendingKey(who));
 openGuest('로그아웃했어요');
};

/* 탈퇴 */
function closeLeave(){if(busy)return;$('wov').classList.remove('on');$('wdlg').reset();$('w-err').textContent=''}
$('leave').onclick=()=>{$('wov').classList.add('on');$('w-pw').focus()};
$('w-x').onclick=closeLeave;
$('wdlg').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!uid)return;
 const who=uid;let err='';
 busy=true;$('w-ok').disabled=true;$('w-err').textContent='';
 clearTimeout(timer);while(sending)await sending;
 try{await Account.remove($('w-pw').value)}catch(x){err=x.message||'탈퇴하지 못했어요. 잠시 뒤에 다시 해 주세요.'}
 busy=false;$('w-ok').disabled=false;
 if(err){$('w-err').textContent=err;if(dirty)push();return}
 dropLocal(pendingKey(who));closeLeave();openGuest('탈퇴했어요. 계정과 저장된 계획을 지웠어요');
});

/* 다른 기기에서 고친 내용이 있으면 이 화면으로 돌아올 때 다시 불러온다 */
async function refresh(){
 if(!uid)return;
 if(dirty){push();return}
 const who=uid;
 try{
  const cloud=await Account.load(who);
  if(uid!==who||dirty||drag||$('ov').classList.contains('on')||$('rov').classList.contains('on')||!cloud)return;
  const next=clean(cloud);
  if(JSON.stringify(next)!==JSON.stringify(st)){st=next;hist=[];render();status('다른 기기에서 바꾼 내용을 불러왔어요')}
 }catch(e){}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();else if(dirty)push()});
addEventListener('online',refresh);

offerList();
openGuest();
if(Account.enabled)(async()=>{
 try{const id=await Account.current();if(id)await openUser(id);
  else if(Account.needsPassword)openGuest('계획을 암호화해서 저장하도록 바뀌었어요. 다시 로그인해 주세요.',true)}catch(e){loadFailed(e)}
 Account.onChange(id=>{if(uid&&id!==uid&&!busy)location.reload()});
})();
}
