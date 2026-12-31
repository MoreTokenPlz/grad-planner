{
const REQ=[
 ['b1','경영학원론',3,'k1'],['b2','경제학원론',3,'k1'],['b3','회계학원론',3,'k1'],['b4','경영통계학',3,'k1'],['b5','Debate in Business',2,'k1'],
 ['r1','재무관리',3,'k2'],['r2','조직행동론',3,'k2'],['r3','마케팅',3,'k2'],['r4','경영정보시스템',3,'k2'],['r5','관리회계',3,'k2'],['r6','중급재무회계1',3,'k2'],['r7','경영과학',3,'k2'],['r8','경영전략',3,'k2']
].map(([id,n,c,k])=>({id,n,c,k,fixed:1}));
const TERMS=[['26-1','26-1',0],['26-S','26 여름',1],['26-2','26-2',0],['26-W','26 겨울',1],['27-1','27-1',0],['27-S','27 여름',1],['27-2','27-2',0],['27-W','27 겨울',1],['28-1','28-1',0],['28-S','28 여름',1],['28-2','28-2',0]].map(([id,n,s])=>({id,n,s}));
// 과목 데이터 OFFER 는 offer.js 에 있다.
const norm=s=>String(s||'').toLowerCase().replace(/\(캡스톤디자인\)/g,'').replace(/[ⅰⅠ]/g,'1').replace(/[ⅱⅡ]/g,'2').replace(/\bii\b/g,'2').replace(/[\s()·:]/g,'');
const OIDX=new Map(OFFER.map(o=>[norm(o[0]),o]));
const offInfo=n=>OIDX.get(norm(n))||null;
const only=o=>o?(o[3].length&&!o[4].length?1:!o[3].length&&o[4].length?2:0):0;
const yrs=a=>a.length<3?' · '+a.map(y=>"'"+y).join('·')+'년만 개설':'';
/* 4학년이 시작되는 학기. 26-1에 과목이 있으면 26-1을, 없으면 26-2를 3학년 1학기로 본다 */
const seniorFrom=items=>items.some(i=>i.t==='26-1')?'27-1':'27-2';
const senior=o=>!!o&&o[5]==='4학년만 수강 가능';
/* 그 학기에 들을 수 없는 이유. 문제없으면 빈 글 */
function conflict(o,t,items=st.items){
 const w=only(o),sem=/-[12]$/.test(t||'')?+t.slice(-1):0,at=id=>TERMS.findIndex(x=>x.id===id);
 if(w&&sem&&sem!==w)return w+'학기에만 열려요';
 if(senior(o)&&t&&at(t)>=0&&at(t)<at(seniorFrom(items)))return '4학년만 가능해요';
 return '';
}
function offDesc(o){
 if(!o)return '';
 const w=only(o);
 return (w?w+'학기에만 개설':'1·2학기 모두 개설')+yrs(w===2?o[4]:o[3])+(o[5]?' · '+o[5]:'')+' (24~26년 시간표)';
}
const GR={'A+':4.5,'A0':4,'B+':3.5,'B0':3,'C+':2.5,'C0':2,'D+':1.5,'D0':1,'F':0,'P':null};
const KN={k1:'전공기초',k2:'전공필수',k3:'전공선택',k4:'교양·기타'};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let st={v:2,items:[]},hist=[],editId=null;

const status=(t,bad)=>{const s=$('status');s.textContent=t;s.className=bad?'bad':''};
const find=id=>st.items.find(i=>i.id===id);
const reqInfo=id=>REQ.find(r=>r.id===id);
const full=it=>{const r=reqInfo(it.id);return r?{...it,n:r.n,c:r.c,k:r.k,fixed:1}:it};
function clean(d){
 if(d&&Array.isArray(d.items))return{v:2,items:d.items.filter(i=>i&&i.id).map(i=>({id:String(i.id),n:String(i.n||''),c:+i.c||0,k:KN[i.k]?i.k:'k4',t:String(i.t||''),g:GR[i.g]!==undefined?i.g:''}))};
 if(d&&d.assign){ // v1 → v2
  const items=[];
  for(const[c,t]of Object.entries(d.assign))if(reqInfo(c))items.push({id:c,t:t.slice(2),g:''});
  for(const[t,v]of Object.entries(d.totals||{})){const tt=t.slice(2);const req=items.filter(i=>i.t===tt).reduce((a,i)=>a+reqInfo(i.id).c,0);if(v-req>0)items.push({id:'u'+tt,n:'기타 과목(미입력)',c:v-req,k:'k4',t:tt,g:''})}
  return{v:2,items};
 }
 return{v:2,items:[]};
}
function gpa(list){let p=0,c=0;for(const i of list){const v=GR[i.g];if(i.g&&v!==null){p+=v*i.c;c+=i.c}}return c?p/c:null}
function earned(i){return i.g&&i.g!=='F'}
function meters(){
 const placed=st.items.map(full).filter(i=>i.t);
 const sum=f=>{let d=0,p=0;for(const i of placed.filter(f)){if(earned(i))d+=i.c;else if(!i.g)p+=i.c}return{d,p}};
 const m=(lbl,x,need)=>{const tot=x.d+x.p,pd=Math.min(100,x.d/need*100),pp=Math.min(100-pd,x.p/need*100),left=need-tot;
  return `<div class="m"><b>${lbl}</b><span class="num">${tot}<small> / ${need}</small></span><div class="bar"><i class="d" style="width:${pd}%"></i><i class="p" style="width:${pp}%"></i></div><p>완료 ${x.d} · 계획 ${x.p}</p>${left>0?`<p class="no">${left}학점 부족</p>`:'<p class="ok">충족</p>'}</div>`};
 const g=gpa(placed);
 const T=sum(()=>1),mg=gpa(placed.filter(i=>i.k!=='k4')),f2=x=>x===null?'–':x.toFixed(2);
 $('stat').innerHTML=`<div><b>${T.d}</b><span>이수학점</span></div><div><b>${T.p}</b><span>계획학점</span></div><div><b>66</b><span>졸업학점</span></div><div><b>${f2(g)}</b><span>평점</span></div>`;
 $('gnote').innerHTML=g===null?'성적을 입력하면 평점이 계산돼요.':`전공 평점 ${f2(mg)} · 졸업 기준 2.0 ${g>=2?'<b>충족</b>':'<b class="no">미달</b>'} · 66학점까지 <b${T.d+T.p>=66?'':' class="no"'}>${Math.max(0,66-T.d-T.p)}학점</b> 남음`;
 $('meters').innerHTML=m('전공기초',sum(i=>i.k==='k1'),14)+m('전공필수',sum(i=>i.k==='k2'),24)+m('전공(필수+선택)',sum(i=>i.k==='k2'||i.k==='k3'),45)+m('본교 총 학점',T,66);
}
function tile(i){
 const f=full(i),o=offInfo(f.n),w=only(o),bad=conflict(o,f.t);
 return `<button type="button" class="tile ${f.k}${f.g==='F'?' f':''}${bad?' w':''}" data-id="${esc(f.id)}" aria-label="${esc(f.n)} ${f.c}학점 ${f.g||'성적 미입력'}${senior(o)?' 4학년만':''}${bad?' '+bad:''}"><span>${esc(f.n)}</span><span class="meta"><span>${f.c}학점${w?' · '+w+'학기만':''}${senior(o)?' · 4학년만':''}</span><span class="g">${esc(f.g||'')}</span></span>${bad?`<span class="wn">${bad}</span>`:''}</button>`;
}
function render(){
 meters();
 $('cols').innerHTML=TERMS.map(t=>{
  const list=st.items.filter(i=>i.t===t.id).map(full);
  const cr=list.reduce((a,i)=>a+i.c,0),g=gpa(list);
  return `<div class="col${t.s?' s':''}"><div class="ch"><b>${t.n}</b><span>${cr}학점${g!==null?' · 평점 '+g.toFixed(2):''}</span></div><div class="zone" data-term="${t.id}">${list.map(tile).join('')}<button type="button" class="add" data-add="${t.id}">+ 과목 추가</button></div></div>`;
 }).join('');
 const tray=REQ.filter(r=>!find(r.id)||!find(r.id).t).map(r=>find(r.id)||{id:r.id,t:'',g:''}).concat(st.items.filter(i=>!reqInfo(i.id)&&!i.t));
 $('tray').innerHTML=(tray.length?tray.map(tile).join(''):'<p>모든 과목이 학기에 들어갔어요.</p>')+'<button type="button" class="add" data-add="">+ 과목 추가</button>';
 $('undo').disabled=!hist.length;$('reset').disabled=!st.items.length;
}
function offerList(){
 const ord={k1:0,k2:1,k3:2};
 const sort=a=>a.slice().sort((x,y)=>ord[x[1]]-ord[y[1]]||x[0].localeCompare(y[0],'ko'));
 const item=o=>`<button type="button" class="oi" data-offer="${esc(o[0])}"><i class="sw ${o[1]}"></i><span class="on">${esc(o[0])}</span><span class="om">${KN[o[1]]} · ${o[2]}학점${yrs(only(o)===2?o[4]:o[3])}${o[5]?' · <b>'+esc(o[5])+'</b>':''}</span></button>`;
 const col=(s,lbl)=>{const l=sort(OFFER.filter(o=>only(o)===s));return `<div><h3>${lbl}<span>${l.length}과목</span></h3>${l.map(item).join('')}</div>`};
 $('ogrid').innerHTML=col(1,'1학기에만 열림')+col(2,'2학기에만 열림');
 $('both').innerHTML=sort(OFFER.filter(o=>!only(o))).map(o=>`<li><i class="sw ${o[1]}" style="display:inline-block;width:10px;height:10px;margin-right:6px"></i>${esc(o[0])}${o[5]?' · '+esc(o[5]):''}</li>`).join('');
 $('dl').innerHTML=OFFER.filter(o=>o[1]==='k3').map(o=>`<option value="${esc(o[0])}">`).join('');
}
function commit(fn){
 hist.push(JSON.stringify(st));if(hist.length>50)hist.shift();
 fn();render();save();
}
function place(id,term){
 commit(()=>{let it=find(id);if(!it){it={id,t:'',g:''};st.items.push(it)}it.t=term;if(!term&&reqInfo(id)&&!it.g)st.items=st.items.filter(i=>i!==it)});
}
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
let tap={id:null,timer:0};
function dropTap(){clearTimeout(tap.timer);const id=tap.timer?tap.id:null;tap={id:null,timer:0};return id}
function tapTile(id,second){
 const it=find(id);
 if(second&&it&&it.t){place(id,'');return}
 tap={id,timer:setTimeout(()=>{dropTap();openEd(id)},280)};
}
function startDrag(){
 const d=drag;d.on=true;clearTimeout(d.timer);
 const g=d.el.cloneNode(true);g.classList.add('ghost');document.body.appendChild(g);d.ghost=g;d.el.style.opacity='.3';
 document.body.classList.add('dragging');
 try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}
 moveGhost();
 loop=setInterval(autoScroll,16);
}
function moveGhost(){
 const d=drag;if(!d||!d.ghost)return;
 d.ghost.style.left=(d.cx-60)+'px';d.ghost.style.top=(d.cy-24)+'px';
 const z=document.elementFromPoint(d.cx,d.cy)?.closest('[data-term]')||null;
 if(z!==d.zone){d.zone?.classList.remove('over');z?.classList.add('over');d.zone=z}
}
function autoScroll(){
 const d=drag;if(!d||!d.on)return;
 const edge=Math.min(70,innerHeight*.12);
 if(d.cy<edge)scrollBy(0,-12);else if(d.cy>innerHeight-edge)scrollBy(0,12);
 const bd=$('board'),b=bd.getBoundingClientRect();
 if(d.cy>b.top&&d.cy<b.bottom){if(d.cx>b.right-44)bd.scrollLeft+=10;else if(d.cx<b.left+44)bd.scrollLeft-=10}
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
document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const t=e.target.closest?.('.tile');if(t){e.preventDefault();openEd(t.dataset.id)}}if(e.key==='Escape'){if($('ov').classList.contains('on'))closeEd();closeLogin();closeReset()}});

document.addEventListener('click',e=>{
 const a=e.target.closest('[data-add]');if(a){openEd(null,a.dataset.add);return}
 const of=e.target.closest('[data-offer]');
 if(of){const o=offInfo(of.dataset.offer);if(!o)return;const r=REQ.find(x=>norm(x.n)===norm(o[0]));
  if(r){openEd(r.id);return}
  const ex=st.items.find(i=>!reqInfo(i.id)&&norm(i.n)===norm(o[0]));
  if(ex){openEd(ex.id);return}
  openEd(null,'',{n:o[0],c:o[2],k:o[1]});return}
});

/* 편집창 */
$('f-t').innerHTML='<option value="">보관함(미정)</option>'+TERMS.map(t=>`<option value="${t.id}">${t.n}</option>`).join('');
$('f-g').innerHTML='<option value="">미입력(계획)</option>'+Object.keys(GR).map(g=>`<option>${g}</option>`).join('');
function edInfo(){
 const o=offInfo($('f-n').value),t=$('f-t').value;
 const bad=conflict(o,t,st.items.filter(i=>i.id!==editId).concat({t})); // 저장했을 때의 배치로 미리 판단
 const p=$('f-info');
 p.textContent=bad?`이 과목은 ${bad}. 학기를 확인하세요.`:offDesc(o);
 p.className=bad?'no':'';
}
$('f-n').addEventListener('input',()=>{
 const o=offInfo($('f-n').value);
 if(o&&!$('f-c').disabled){$('f-c').value=String(o[2]);$('f-k').value=o[1]}
 edInfo();
});
$('f-t').addEventListener('change',edInfo);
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
$('f-del').onclick=()=>{const id=editId;closeEd();commit(()=>{st.items=st.items.filter(i=>i.id!==id)}) /* 필수 과목은 지워도 보관함에 다시 나타난다 */};
$('dlg').addEventListener('submit',e=>{
 e.preventDefault();
 const id=editId,t=$('f-t').value,g=$('f-g').value;
 const n=$('f-n').value.trim();if(!id&&!n){$('f-n').focus();return}
 closeEd();
 commit(()=>{
  if(id&&reqInfo(id)){let it=find(id);if(!it){it={id};st.items.push(it)}it.t=t;it.g=g;if(!t&&!g)st.items=st.items.filter(i=>i!==it);return}
  if(id){const it=find(id);Object.assign(it,{n,c:+$('f-c').value,k:$('f-k').value,t,g});return}
  st.items.push({id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n,c:+$('f-c').value,k:$('f-k').value,t,g});
 });
});
$('undo').onclick=()=>{if(!hist.length)return;st=JSON.parse(hist.pop());render();save()};
/* 전부 지우기: 확인 팝업을 거친다. 빠르게 두 번 눌러도 지워지지 않게 팝업의 지우기 버튼은 1초 뒤에 켠다 */
let resetTimer=null;
function closeReset(){clearTimeout(resetTimer);$('rov').classList.remove('on')}
$('reset').onclick=()=>{
 $('r-msg').textContent=`넣어 둔 과목 ${st.items.length}개와 성적이 모두 지워져요.${uid?' 계정에 저장된 계획도 함께 지워져요.':''} 창을 닫거나 새로고침하기 전까지는 되돌리기로 살릴 수 있어요.`;
 $('r-ok').disabled=true;clearTimeout(resetTimer);resetTimer=setTimeout(()=>{$('r-ok').disabled=false},1000);
 $('rov').classList.add('on');$('r-x').focus();
};
$('r-x').onclick=closeReset;
$('rov').addEventListener('click',e=>{if(e.target===$('rov')&&!$('r-ok').disabled)closeReset()});
$('r-ok').onclick=()=>{closeReset();commit(()=>{st={v:2,items:[]}})};

/* 로그인·로그아웃 */
function showAccount(){$('login').hidden=!Account.enabled||!!uid;$('logout').hidden=!uid}
function openGuest(msg,bad){
 clearTimeout(timer);uid=null;dirty=false;hist=[];
 st=clean(readLocal(GUEST)||readLocal('gradcheck-v1'));
 render();showAccount();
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
 else if(guest.items.length){st=guest;save();if(await push()){dropLocal(GUEST);dropLocal('gradcheck-v1')}}
 else{st=clean(null);status('바꾸면 계정에 자동으로 저장돼요')}
 render();showAccount();
}
let joining=false,busy=false;
function setMode(j){
 joining=j;$('lt').textContent=$('l-ok').textContent=j?'가입하기':'로그인';
 $('l-mode').textContent=j?'이미 가입했어요':'처음이에요';
 $('l-pw2-row').hidden=!j;$('l-pw2').required=j;$('l-pw').autocomplete=j?'new-password':'current-password';$('l-err').textContent='';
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
