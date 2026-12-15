'use strict';
const $ = s => document.querySelector(s);
const grades = {E:'초등학교', M:'중학교', H:'고등학교'};
const cats = ['수업 준비','학급 운영','평가·기록','가정 소통','진로·활동','행정 업무'];
const icon = name => `<i class="icon ${name}" aria-hidden="true"></i>`;
const groupIcons = ['pen','people','list','talk','compass','folder'];
const text = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const typeOf = kind => ({form:'문구 작성',pick:'무작위 추첨',count:'줄 수 집계',lines:'일괄 변환'}[kind] || '계산');
function scope(kind){
 return ({
  form:'입력한 내용을 정해진 문구에 넣어 결과 창에 표시합니다.',
  lines:'비어 있지 않은 줄마다 같은 양식을 붙여 결과 창에 표시합니다.',
  count:'비어 있지 않은 줄을 셉니다. 중복이나 유효 여부는 직접 확인하세요.',
  pick:'입력한 목록에서 한 줄을 무작위로 뽑습니다. 같은 항목이 다시 나올 수 있습니다.',
  add:'입력한 두 수를 더합니다.', sub:'첫 번째 입력값에서 두 번째 값을 뺍니다.',
  mul:'입력한 두 수를 곱합니다.', div:'첫 번째 입력값을 두 번째 값으로 나눕니다.',
  ceil:'첫 번째 입력값을 두 번째 값으로 나눈 뒤 정수로 올림합니다.'
 })[kind];
}
const clean = s => s.toLowerCase().normalize('NFC').replace(/[\s·]/g,'');
const hasICloud = e => typeof e.icloud==='string' && /^https:\/\/www\.icloud\.com\/shortcuts\/[0-9a-fA-F]{32}$/.test(e.icloud);
const sharedCount = catalog.items.filter(hasICloud).length;
const hasSharedLinks = sharedCount > 0;
const installKey = document.querySelector('meta[name="install-key"]')?.getAttribute('content');
function installHelp(shared){
 const routes=[];
 if(installKey) routes.push('‘설치 시작’을 누르면 이 Mac의 단축어 앱이 열립니다.');
 if(shared) routes.push('‘iCloud로 추가’를 누르고 Safari가 단축어 앱 열기를 물으면 ‘허용’을 선택하세요. 앱이 열리지 않거나 App Store로 연결되면 파일을 받으세요.');
 routes.push(`‘${installKey?'다운로드':'설치 파일 받기'}’로 받은 .shortcut 파일은 Finder에서 두 번 클릭하세요.`);
 return routes.join(' ')+' 단축어 앱에서 이름과 동작을 확인한 뒤 ‘단축어 추가’를 누르세요.';
}

const saved = new Set();
const items = [...catalog.items].sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
const byId = new Map(items.map(e=>[e.id,e]));
let school='', category='', onlySaved=false, limit=18, noticeTimer;
const field=$('#query'), select=$('#type'), dialog=$('dialog');
const options = [['','전체'], ...Object.entries(grades)];
function tabs(){
 $('#schools').innerHTML=options.map(([k,v],i)=>`<button data-grade="${k}" aria-pressed="${school===k}">${icon(['grid','pack','book','cap'][i])}${v}<b>${items.filter(e=>e.id.startsWith(k)).length}</b></button>`).join('');
 $('#cats').innerHTML=['전체',...cats].map((v,i)=>`<button data-cat="${i?v:''}" aria-pressed="${(category||'전체')===v}">${i?icon(groupIcons[i-1]):''}${v}</button>`).join('');
}
function metadata({row:[title,group,,kind],id}){
 const idx=cats.indexOf(group);
 const formIcon = /마감|일정|날짜/.test(title)?'calendar':/신청 안내|공지/.test(title)?'megaphone':
   idx===3?'mail':groupIcons[idx];
 const symbol={lines:'list',count:'list',pick:'pick',form:formIcon}[kind]||'calc';
 return `<span class="tile c${idx}">${icon(symbol)}</span><div class="tags"><b class="grade ${id[0]}">${grades[id[0]]}</b>${group}<em></em>${typeOf(kind)}</div>`;
}
function download(e,primary=false){
 const name=text(e.row[0]);
 const cloud=hasICloud(e)?`<a class="icloud" href="${text(e.icloud)}" target="_blank" rel="noopener noreferrer" aria-label="${name} iCloud로 추가 (새 탭)">${icon('cloud')}iCloud로 추가</a>`:'';
 const local=installKey?`<button class="install" data-install="${e.id}" aria-label="${name} 설치 시작">설치 시작 ${icon('right')}</button>`:'';
 const link=`<a class="download${!cloud&&!local&&primary?' primary':''}" href="files/${encodeURIComponent(e.file)}" download="${text(e.file)}" aria-label="${name} 설치 파일 다운로드">${icon('get')}${installKey?'다운로드':'설치 파일 받기'}</a>`;
 if(!cloud&&!local) return link;
 return `<div class="actions${primary?' wide':''}">${link}${cloud}${local}</div>`;
}
async function startInstall(id,btn){
 if(!installKey || !byId.has(id) || btn.disabled) return;
 btn.disabled=true;
 let msg;
 try{
  const response=await fetch(`install/${id}`,{method:'POST',headers:{'X-Install-Key':installKey},redirect:'error'});
  if(response.status!==202) throw new Error('open failed');
  msg=`${id} 열기를 요청했습니다. 단축어 앱에서 이름을 확인하고 ‘단축어 추가’를 누르세요.`;
 }catch{
  msg='앱을 열지 못했습니다. 페이지를 새로고침하거나 다운로드한 파일을 직접 여세요.';
 }finally{btn.disabled=false}
 if(dialog.open) $('#install-state').textContent=msg;
 else notify(msg);
}
function card(e){
 const {id,row:[title,,,,desc]}=e;
 const infoButton=`<button class="info" data-detail="${id}">사용 예시 ${icon('right')}</button>`;
 return `<article data-id="${id}"><div class="meta">${metadata(e)}
 <button class="save" aria-label="${text(title)} 보관" aria-pressed="${saved.has(id)}" data-save="${id}">${icon('bookmark')}</button></div>
 <div class="title"><h3><button data-detail="${id}">${text(title)}</button></h3>${installKey?infoButton:''}</div><p>${text(desc)}</p>
 <div class="end">${installKey?'':infoButton}${download(e)}</div></article>`;
}
function render(reset=true){
 if(reset) limit=18;
 const words=field.value.trim().split(/\s+/).map(clean);
 const rows=items.filter(({id,row:[title,group,,kind,desc,prompts]})=>
   (!onlySaved||saved.has(id)) && id.startsWith(school) && (!category||group===category)
   && (!select.value||typeOf(kind)===select.value)
   && words.every(q=>clean([id,grades[id[0]],title,group,desc,...prompts,typeOf(kind)].join(' ')).includes(q)));
 $('#saved').setAttribute('aria-pressed',onlySaved);
 $('#saved b').textContent=saved.size;
 $('#status').innerHTML=(onlySaved||field.value||category||select.value||!rows.length)?
   `${onlySaved?'보관함 · ':''}${rows.length?rows.length+'개 단축어':onlySaved&&!saved.size?'책갈피를 눌러 이 페이지에 보관하세요.':'조건에 맞는 단축어가 없습니다.'}<button data-reset>전체 보기</button>`:'';
 updateScreen(rows.length);
 const cards=$('#cards');
 if(reset) cards.replaceChildren();
 const first=cards.childElementCount;
 cards.insertAdjacentHTML('beforeend',rows.slice(first,limit).map(card).join(''));
 revealCards(first);
 $('#more').hidden=rows.length<=limit;
 $('#more').innerHTML=`더 보기 <span>${Math.min(limit,rows.length)} / ${rows.length}</span> ${icon('down')}`;
}
function example([,,,kind,,,inputs,template]){
 const lines=inputs[0].split(/\r?\n/).filter(s=>s.trim());
 const [a,b]=inputs.map(Number);
 const result={add:a+b,sub:a-b,mul:a*b,div:a/b,ceil:Math.ceil(a/b),count:lines.length,pick:lines[0]}[kind];
 if(kind==='lines') return lines.map(s=>template.replaceAll('{1}',()=>s)).join('\n');
 return template.replace(/\{([123R])\}/g,(_,k)=>k==='R'?result:inputs[Number(k)-1]);
}
function source(k){
 const [org,title,url,reason]=catalog.sources[k];
 return `<p><a href="${text(url)}" target="_blank" rel="noreferrer">${text(org)} · ${text(title)}${icon('right')}</a></p><p class="note">${text(reason)}</p>`;
}
function show(html){
 $('#body').innerHTML=html;
 const origin=document.activeElement?.getBoundingClientRect();
 dialog.showModal();
 if(origin&&moving()){
   const bounds=dialog.getBoundingClientRect();
   const x=(origin.left+origin.width/2-bounds.left-bounds.width/2)*.18;
   const y=(origin.top+origin.height/2-bounds.top-bounds.height/2)*.18;
   animate(dialog,[{opacity:0,transform:`translate(${x}px,${y}px) scale(.88)`},{opacity:1,transform:'none'}],{duration:360,easing:'cubic-bezier(.16,1,.3,1)'});
 }
 dialog.scrollTop=0;
}
function detail(e){
 const {row,id}=e;
 const [title,,src,kind,desc,prompts,values]=row;
 const verified=checks.native.includes(id);
 const route=checks.installButton?.includes(id)?'브라우저 설치 시작 버튼':checks.installPost?.includes(id)?'로컬 설치 요청':'다운로드한 파일';
 show(`<div class="meta">${metadata(e)}</div>
 <h2 id="heading">${text(title)}</h2><p>${text(desc)}</p>
 <p class="note">${id} · ${typeOf(kind)} · 입력 ${prompts.length}회<br>${scope(kind)}</p>
 <h3>입력 예시</h3><dl>${prompts.map((q,i)=>`<dt>${text(q)}</dt><dd>${text(values[i])}</dd>`).join('')}</dl>
 <h3>결과 예시${kind==='pick'?' · 실행할 때마다 무작위 선택':''}</h3>
 <div class="preview">${text(example(row))}</div>
 <p class="note">단축어가 결과를 보여 줍니다. 자동 예약·외부 조회·발송·AI 판단은 하지 않습니다.</p>
 ${download(e,true)}
 <p class="note"><span id="install-state" role="status">${installHelp(hasICloud(e))}</span></p>
 ${location.protocol==='file:'?'':`<a class="permalink" href="${id}.html">${id} 상세 페이지 열기 ${icon('right')}</a>`}
 <h3>확인 범위</h3><p class="note">서명·내용 대조 완료 · ${checks.browser.includes(id)?'브라우저 다운로드 확인':checks.download.includes(id)?'HTTP 다운로드 확인':'다운로드 미확인'}<br>${verified?route+' → 검증용 Mac에서 동일한 파일 내용으로 추가·가상 입력 결과 확인':'이 항목은 앱에서 추가·실행 결과 미확인'}${checks.changedExample.includes(id)?'<br>검증 당시 줄바꿈으로 입력한 범위를 예시에서 ~로 고쳤습니다. 새 예시는 앱에서 재실행하지 않았습니다.':''}</p>
 <h3>관련 업무 근거</h3>${source(src)}`);
}
function info(which){
 if(which==='guide') return show(`<h2 id="heading">${icon('guide')}단축어 사용법</h2><ol>
 <li>학교급과 업무를 고르고 제목을 눌러 입력값과 결과 예시를 확인하세요.</li>
 <li>${installHelp(hasSharedLinks)} 브라우저나 macOS가 다운로드나 앱 열기를 물으면 선택한 항목이 맞는지 확인하세요. 같은 이름이 있다면 기존 항목을 덮어쓰지 마세요.</li>
 <li>단축어 앱에서 파일 이름 앞의 번호를 검색하고 실행 버튼을 누르세요. 질문에 차례로 답한 뒤 결과 창에서 필요한 내용을 복사하세요.</li></ol>
 <h3>설치 전 확인</h3><p>${installKey?'‘설치 시작’은 로컬 서버가 서명 파일을 단축어 앱에 전달하는 기능입니다. ':''}${hasSharedLinks?'Apple 공유 페이지가 표시되면 가져오기 버튼을 누르세요. 브라우저에 따라 App Store로 연결될 수 있습니다. 그럴 때는 ‘설치 파일 받기’를 이용하세요. ':''}받은 파일은 Finder에서 두 번 클릭하거나 단축어 앱으로 드래그하세요.</p>
 <p>‘열기’나 ‘단축어 추가’를 취소하면 설치되지 않습니다. 설치 후에는 앱에서 번호를 검색해 직접 확인하세요.</p>
 <h3>입력할 때</h3><p>학생 이름과 학번 대신 가상 기호나 집계한 수를 쓰세요. 계산은 양의 정수로, 목록은 빈 줄 없이 한 줄에 하나씩 입력하세요. 나눗셈은 분모에 0을 넣지 마세요.</p>
 <p>문구와 양식은 직접 검토하고 필요한 곳에 복사하세요. 단축어는 예약, 외부 자료 조회, 발송, 나이스 등록이나 AI 분석·판정을 하지 않습니다.</p>
 <h3>보관함</h3><p>책갈피를 누르면 현재 페이지에서만 모아 봅니다. 새로고침하면 초기화됩니다. Mac의 단축어 보관함과는 별개입니다.</p>
 <p class="note">Mac의 기존 iCloud 설정에 따라 가져온 단축어가 본인의 다른 기기에도 표시될 수 있습니다.</p>`);
 show(`<h2 id="heading">${icon('docs')}출처와 검증 기록</h2>
 <p>2026. 12. 15. · macOS 27.2.1</p>
 <h3>파일과 실행 확인</h3>
 <p>서명 및 원본 동작 대조 ${items.length}개<br>로컬 HTTP 다운로드 대조 ${checks.download.length}개<br>로컬 브라우저 클릭 다운로드 ${checks.browser.length}개<br>검증용 Mac에서 추가·가상 입력 결과 확인 ${checks.native.length}개<br>앱 동작 미확인 ${items.length-checks.native.length}개</p>
 <p class="note">개별 검증 결과는 제목을 눌러 확인하세요. 다운로드와 실행 기록은 파일 내용(SHA-256) 기준입니다. 앱 검증 후 제목과 파일명 31개를 바꾸고, 입력 예시 6개의 범위 표기를 고쳤습니다. 이 사이트는 사용자의 설치 상태를 조회하지 않습니다. 결과 예시는 가상 입력으로 만든 미리보기입니다.</p>
 ${checks.installButton?.length?`<p class="note">설치 시작 버튼부터 실행한 항목은 ${checks.installButton.join(', ')}입니다. ${checks.installPost.length}개는 같은 로컬 설치 요청을 보내 앱에서 직접 실행했습니다. 추가한 테스트 항목은 모두 삭제했습니다.</p>`:''}
 <h3>공개 사이트에서 설치 확인</h3>
 <p>설치 파일 300개의 SHA-256을 배포본과 대조했습니다. E001은 ‘설치 파일 받기’로 내려받아 열고 Mac 단축어 앱에 추가해 가상 입력 결과를 확인했습니다.</p>
 ${hasSharedLinks?`<p>Apple 공유 링크 ${sharedCount}개에서 이름과 서명된 동작을 원본과 대조했습니다. Safari에서 ‘iCloud로 추가’를 눌러 초등 E002, 중등 M002, 고등 H002를 추가하고 가상 입력 결과를 확인했습니다. E001은 별도로 iCloud 주소를 앱에서 열어 실행했습니다. 나머지 296개는 iCloud를 통한 추가·실행을 확인하지 않았습니다.</p>`:''}
 <p class="note">시험 항목은 삭제했습니다. 공개 경로 시험은 위 로컬 실행 건수에 더하지 않았습니다. E001의 .shortcut 파일 주소를 앱에 직접 전달한 시험은 로컬 HTTP와 공개 HTTPS에서 각각 한 번 실패했습니다.</p>
 <h3>교사 업무 조사</h3><p>교육부와 교육청 자료에서 학교급별 반복 업무를 추렸습니다. 업무별 도구와 예시는 자체 제작했습니다. 아래 링크는 외부 기관의 공개 자료입니다.</p>
 ${Object.keys(catalog.sources).map(source).join('')}
 <h3>Apple 서명</h3><p><a href="https://support.apple.com/en-gb/guide/shortcuts-mac/apd455c82f02/mac" target="_blank" rel="noreferrer">Apple의 명령줄 서명 안내${icon('right')}</a></p><p class="note">서명할 때 Apple에서 생성 파일의 사본을 받아 검증합니다. 사이트에서 학생 정보나 입력 내용을 수집하지 않습니다.</p>`);
}
function notify(s){
 clearTimeout(noticeTimer);
 $('#notice').textContent=s;
 noticeTimer=setTimeout(()=>$('#notice').textContent='',5200);
}
function reset(){
 field.value=''; select.value=''; category=''; school=''; onlySaved=false;
 tabs();moveIndicator();render();
}
document.addEventListener('click',ev=>{
 if (!(ev.target instanceof Element)) return;
 const btn=ev.target.closest('button,a');
 if(!(btn instanceof HTMLElement)) return;
 const d=btn.dataset;
 if(d.install){startInstall(d.install,btn);return}
 if('grade' in d||'cat' in d){
   if('grade' in d) school=d.grade; else category=d.cat;
   for(const b of btn.parentNode.children) b.setAttribute("aria-pressed", String(b===btn));
   if('grade' in d) moveIndicator();
   celebrate();
   render();
 }else if(d.save){
   if(saved.has(d.save)) saved.delete(d.save); else saved.add(d.save);
   btn.setAttribute("aria-pressed",String(saved.has(d.save)));$('#saved b').textContent=saved.size;
   if(saved.has(d.save)) saveFlight(btn);
   notify(saved.has(d.save)?'이 페이지의 보관함에 추가했습니다.':'보관함에서 뺐습니다.');
   if(onlySaved) render();
 }else if(btn.id==='saved'){
   const on=!onlySaved;reset();onlySaved=on;render();
 }else if('reset' in d) reset();
 else if(d.detail) detail(byId.get(d.detail));
 else if(d.info) info(d.info);
 else if(btn.id==='close') dialog.close();
 else if(btn.id==='more'){
   const firstNew=limit;
   limit+=18; render(false);
   $('#cards').children[firstNew]?.querySelector('h3 button').focus({preventScroll:true});
 }else if(btn.hasAttribute('download')&&!dialog.open) notify('파일을 열어 ‘단축어 추가’를 눌러 주세요.');
});
dialog.addEventListener('click',e=>{
 const r=dialog.getBoundingClientRect();
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) dialog.close();
});
$('#clear').addEventListener('click',()=>{
 field.value='';
 field.focus();
 render();
});
field.addEventListener('input',()=>render());
select.addEventListener('change',()=>render());
document.addEventListener('keydown',ev=>{
 if(ev.key==='/'&&!ev.metaKey&&!ev.ctrlKey&&!dialog.open&&ev.target!==field){ev.preventDefault();field.focus()}
});
// 밑줄 위치는 글꼴 크기와 현재 화면 너비를 따른다.
const schools = $('#schools');
function moveIndicator(){
 const active = schools.querySelector('[aria-pressed=true]');
 schools.style.setProperty('--left',active.offsetLeft+'px');
 schools.style.setProperty('--width',active.offsetWidth+'px');
}

const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const motion=$('#motion'), hero=$('.hero'), scene=$('.scene');
let paused=false;
function syncMotion(){
 const off=paused||motionPreference.matches;
 document.documentElement.classList.toggle('still',off);
 motion.hidden=motionPreference.matches;
 magic.hidden=off;
 motion.title=paused?'모션 재생':'모션 정지';
 motion.setAttribute('aria-label',motion.title);
 motion.innerHTML=icon(paused?'play':'pause');
 if(off){
   scene.removeAttribute('style');
   for(const effect of flying) effect.cancel();
 }
 scheduleFlight();
}
motionPreference.addEventListener('change',syncMotion);
motion.addEventListener('click',()=>{paused=!paused;syncMotion()});

// 포인터에 가까운 장식일수록 조금 더 멀리 움직인다.
hero.addEventListener('pointermove',ev=>{
 if(ev.pointerType!=='mouse'||paused||motionPreference.matches) return;
 const rect=hero.getBoundingClientRect();
 scene.style.setProperty('--x',((ev.clientX-rect.left)/rect.width-.5)*24+'px');
 scene.style.setProperty('--y',((ev.clientY-rect.top)/rect.height-.5)*20+'px');
});
hero.addEventListener('pointerleave',()=>scene.removeAttribute('style'));
// 종이비행기의 위치와 방향을 같은 곡선에서 샘플링한다.
// 미리 계산한 프레임을 사용해 매번 레이아웃을 읽지 않는다.
const flight=$('.flight'), plane=$('.plane'), path=$('.flight path');
const length=path.getTotalLength(), route=[];
let angle=0;
for(let i=0;i<=96;i++){
 const d=length*i/96;
 const p=path.getPointAtLength(d), a=path.getPointAtLength(d-.5), b=path.getPointAtLength(d+.5);
 const heading=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+34;
 angle+=((heading-angle+900)%360)-180;
 // SVG 가로 82%, 비행기 25%, 시작점은 SVG 높이의 13%만큼 내려온다.
 const unit=82/25*100/240;
 const x=p.x*unit-50, y=(p.y+14.3)*unit-50;
 const size=.45+.55*(i/96)+.2*Math.sin(i*Math.PI/48);
 route.push({offset:i/96,transform:`translate(${x}%,${y}%) rotate(${angle}deg) scale(${size})`,opacity:Math.min(i/8,1)});
}
let flyTimer, visible=false;
const moving=()=>!paused&&!motionPreference.matches;
const flying=new Set();
function animate(el, frames, options){
 if(!moving()) return;
 const effect=el.animate(frames,options);
 flying.add(effect);
 effect.finished.then(()=>flying.delete(effect),()=>flying.delete(effect));
 return effect;
}
function fly(){
 clearTimeout(flyTimer);
 if(!visible||!moving()||dialog.open) return;
 for(const effect of plane.getAnimations()) if(flying.has(effect)) effect.cancel();
 const duration=2050;
 animate(plane,route,{duration,easing:'cubic-bezier(.34,.02,.23,1)'});
 // 비행기의 뒤에 남는 짧은 빛 궤적
 for(let i=0;i<3;i++){
   const tail=flight.querySelectorAll('.wake')[i];
   animate(tail,route.map((f,j)=>({...f,opacity:f.opacity*Math.min(1,(96-j)/13)*(.9-i*.22)})),
    {duration,delay:55*(i+1),easing:'cubic-bezier(.34,.02,.23,1)'});
 }
 flyTimer=setTimeout(fly,12500);
}
for(let i=0;i<3;i++){
 const tail=document.createElement('span');
 tail.className='wake';
 flight.insertBefore(tail,plane);
}
function scheduleFlight(){
 clearTimeout(flyTimer);
 if(moving()&&visible&&!dialog.open) flyTimer=setTimeout(fly,220);
}
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;
 hero.classList.toggle('outside',!visible);
 if(visible) scheduleFlight();
 else clearTimeout(flyTimer);
}).observe(hero);
dialog.addEventListener('close',scheduleFlight);

const glints=$('.glints');
for(let i=0;i<12;i++){
 const star=document.createElement('span');
 const t=i*2.4, r=13+7*(i%3);
 star.style.setProperty('--dx',Math.cos(t)*r+'px');
 star.style.setProperty('--dy',Math.sin(t)*r+'px');
 star.style.animationDelay=-(i/12)*3+'s';
 glints.append(star);
}

// 필터 상태를 맥북에 비춘다. 검색어는 표시하지 않고 개수만 쓴다.
const display=$('.display');
let previousScreen='';
function updateScreen(count){
 const gradeIndex=options.findIndex(pair=>pair[0]===school);
 const idx=cats.indexOf(category);
 const searching=field.value.trim()!=='';
 const name=searching?'검색 결과':onlySaved?'보관함':category||select.value||grades[school];
 const sceneIcon=searching?'search':onlySaved?'bookmark':idx>=0?groupIcons[idx]:select.value?'filter':['grid','pack','book','cap'][gradeIndex];
 const key=name?name+count:'';
 if(key===previousScreen) return;
 previousScreen=key;
 display.classList.toggle('on',Boolean(key));
 if(key) display.innerHTML=`<div>${icon(sceneIcon)}<strong>${text(name)} · ${count}개</strong></div>`;
 if(moving()){
  animate($('.command'),[{transform:'scale(1)'},{transform:'translateY(4px) scale(.76)',offset:.25},{transform:'scale(1.1)'},{transform:'none'}],{duration:520});
 }
}
function saveFlight(btn){
 if(!moving()) return;
 const target=$('#saved'), a=btn.getBoundingClientRect(), b=target.getBoundingClientRect();
 const x=a.left+a.width/2-15,y=a.top+a.height/2-15;
 const dx=b.left+b.width/2-15-x,dy=Math.max(b.top,-10)-y;
 const spark=document.createElement('i');
 spark.className='icon bookmark traveller';
 spark.setAttribute('aria-hidden','true');
 document.body.append(spark);
 const points=[];
 for(let i=0;i<=24;i++){
  const t=i/24;
  points.push({transform:`translate(${x+dx*t+Math.sin(Math.PI*t)*Math.sign(dx)*55}px,${y+dy*t-110*t*(1-t)}px) rotate(${35*Math.sin(Math.PI*t)}deg) scale(${1+.55*Math.sin(Math.PI*t)})`,opacity:Math.min(1,(1-t)*6)});
 }
 const effect=animate(spark,points,{duration:680,easing:'cubic-bezier(.25,.1,.36,1)'});
 effect.finished.then(()=>spark.remove(),()=>spark.remove());
 animate(target,[{transform:'scale(1)'},{transform:'scale(1.1)'},{transform:'scale(1)'}],{delay:510,duration:310});
}
if(location.protocol==='file:') $('.browse').hidden=true;

// 연필 끝에서 퍼지는 작은 교구. 속도에 따라 포물선의 높이와 회전이 달라진다.
const magic=$('.magic');
let lastBurst=-Infinity;
function celebrate(full=false){
 const now=performance.now();
 if(!moving()||!visible||now-lastBurst<380) return;
 lastBurst=now;
 const items=['pack','book','cap','pen','mail','compass','megaphone','calendar'];
 const width=scene.offsetWidth;
 const group=document.createElement('div');
 group.className='fireworks';
 scene.append(group);
 const howMany=full?32:15;
 for(let i=0;i<howMany;i++){
  const piece=document.createElement('i');
  const large=i%5===0, star=i%3===0;
  const symbol=large?items[(i/5+Math.floor(now/1000))%items.length]:'sparkle';
  piece.className=large||star?'icon '+symbol:'petal';
  if(large) piece.classList.add('big');
  group.append(piece);
  const t=i/howMany;
  const velocity=(.44+.27*Math.sin(i*7.2)**2)*(full?1:.58);
  const dx=velocity*(Math.cos(t*6.28)-(full ? .42 : .07));
  const dy=velocity*(Math.sin(t*6.28)-.9);
  const startX=full ? .68 : .31;
  const startY=full ? .36 : .42;
  const frames=[];
  for(let j=0;j<=16;j++){
    const u=j/16, v=1-(1-u)**2;
    const x=startX+dx*v;
    const y=startY+dy*u+.83*u*u;
    const turn=(i%2?1:-1)*(large?80:405)*u;
    const scale=Math.min(1,4*u)*(1-.34*u);
    frames.push({
     transform:`translate3d(${width*x}px,${width*y}px,0) rotate(${turn}deg) rotateY(${large?0:360*u}deg) scale(${scale})`,
     opacity:Math.max(0,Math.min(1,(1-u)*4))
    });
  }
  animate(piece,frames,{duration:980+(i%7)*90,delay:i%6*25,fill:'both'});
 }
 const done=animate(group,[{opacity:1},{opacity:1}],{duration:1690});
 done.finished.then(()=>group.remove(),()=>group.remove());
}
magic.addEventListener('click',()=>{
 celebrate(true);
 fly();
});

syncMotion();

// 새 결과만 순서대로 표시하고, 화면 밖의 카드는 진입 시에 한 번만 움직인다.
const reveals=new IntersectionObserver(entries=>{
 let order=0;
 for(const entry of entries){
   if(!entry.isIntersecting) continue;
   const card=entry.target;
   reveals.unobserve(card);
   if(paused||motionPreference.matches) continue;
   card.style.setProperty('--delay',Math.min(order++,5)*45+'ms');
   card.classList.add('reveal');
 }
});
$('#cards').addEventListener('animationend',ev=>{
 if(ev.animationName==='lift') ev.target.classList.remove('reveal');
});
function revealCards(first){
 if(!first) reveals.disconnect();
 const cards=$('#cards').children;
 for(let i=first;i<cards.length;i++) reveals.observe(cards[i]);
}
tabs();moveIndicator();render();
new ResizeObserver(moveIndicator).observe(schools);

// 카드별 포인터 위치에만 은은한 반사광을 표시한다.
$('#cards').addEventListener('pointermove',ev=>{
 if(ev.pointerType!=='mouse'||paused||motionPreference.matches) return;
 const card=ev.target.closest('article');
 if(!card) return;
 const r=card.getBoundingClientRect();
 card.style.setProperty('--light-x',ev.clientX-r.left+'px');
 card.style.setProperty('--light-y',ev.clientY-r.top+'px');
});
