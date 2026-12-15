'use strict';
const $ = s => document.querySelector(s);
const grades = {E:'초등학교', M:'중학교', H:'고등학교'};
const cats = ['수업 준비','학급 운영','평가·기록','가정 소통','진로·활동','행정 업무'];
const icons = {
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 docs:'M6 3h9l4 4v14H5V3zM14 3v5h5M9 12h6M9 16h5',
 bookmark:'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4z',
 search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
 filter:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',close:'m6 6 12 12M18 6 6 18',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 calc:'M6 2.5h12a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM8 7h8M8 12h.2m3.7 0h.2m3.7 0h.2M8 16.5h.2m3.7 0h.2m3.7 0h.2',
 mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm-1 2 9 6 9-6',
 list:'M9 4H5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-4M9 2h6v4H9zM8 11l1 1 2-2m3 1h2m-8 5 1 1 2-2m3 1h2',
 pick:'M3 6h2q3 0 5 4m4 4q2 4 5 4h2l-3-3m3 3-3 3M3 18h2Q8 18 12 12T19 6h2l-3-3m3 3-3 3',
 talk:'M4 4h16q2 0 2 2v10q0 2-2 2H10l-5 4v-4H4q-2 0-2-2V6q0-2 2-2Zm3 5h10M7 13h6',
 compass:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
 pen:'M15 5l4 4M4 20l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L5 15zM14 20h7'
};
const svg = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.getAttribute("data-icon")));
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
 if(shared) routes.push('‘iCloud로 추가’로 Apple 공유 링크를 여세요. 앱이 열리지 않거나 App Store로 연결되면 파일을 받으세요.');
 routes.push(`‘${installKey?'다운로드':'설치 파일 받기'}’로 받은 .shortcut 파일은 Finder에서 두 번 클릭하세요.`);
 return routes.join(' ')+' 단축어 앱에서 이름과 동작을 확인한 뒤 ‘단축어 추가’를 누르세요.';
}
$('#install-help').textContent=installHelp(hasSharedLinks);
const saved = new Set();
const items = [...catalog.items].sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
const byId = new Map(items.map(e=>[e.id,e]));
let school='', category='', onlySaved=false, limit=18, noticeTimer;
const field=$('#query'), select=$('#type'), dialog=$('dialog');
const options = [['','전체'], ...Object.entries(grades)];
function tabs(){
 $('#schools').innerHTML=options.map(([k,v])=>`<button data-grade="${k}" aria-pressed="${school===k}">${v}<b>${items.filter(e=>e.id.startsWith(k)).length}</b></button>`).join('');
 $('#cats').innerHTML=['전체',...cats].map((v,i)=>`<button data-cat="${i?v:''}" aria-pressed="${(category||'전체')===v}">${v}</button>`).join('');
}
function metadata({row:[,group,,kind],id}){
 const idx=cats.indexOf(group);
 const icon={lines:'list',count:'list',pick:'pick',form:['book','talk','pen','mail','compass','docs'][idx]}[kind]||'calc';
 return `<span class="c${idx}">${svg(icon)}</span><div>${grades[id[0]]}<em></em>${group}<em></em>${typeOf(kind)}</div>`;
}
function download(e,primary=false){
 const name=text(e.row[0]);
 const cloud=hasICloud(e)?`<a class="icloud" href="${text(e.icloud)}" target="_blank" rel="noopener noreferrer" aria-label="${name} iCloud로 추가 (새 탭)">iCloud로 추가</a>`:'';
 const local=installKey?`<button class="install" data-install="${e.id}" aria-label="${name} 설치 시작">설치 시작 ${svg('right')}</button>`:'';
 const link=`<a class="download${!cloud&&!local&&primary?' primary':''}" href="files/${encodeURIComponent(e.file)}" download="${text(e.file)}" aria-label="${name} 설치 파일 다운로드">${svg('download')}${installKey?'다운로드':'설치 파일 받기'}</a>`;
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
 return `<article data-id="${id}"><div class="meta">${metadata(e)}
 <button class="save" aria-label="${text(title)} 보관" aria-pressed="${saved.has(id)}" data-save="${id}">${svg('bookmark')}</button></div>
 <h3><button data-detail="${id}">${text(title)}</button></h3><p>${text(desc)}</p>
 <div class="end"><button class="info" data-detail="${id}">사용 예시 ${svg('right')}</button>${download(e)}</div></article>`;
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
 $('#cards').innerHTML=rows.slice(0,limit).map(card).join('');
 $('#more').hidden=rows.length<=limit;
 $('#more').textContent=`더 보기  (${Math.min(limit,rows.length)} / ${rows.length})`;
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
 return `<p><a href="${text(url)}" target="_blank" rel="noreferrer">${text(org)} · ${text(title)} ↗</a></p><p class="note">${text(reason)}</p>`;
}
function show(html){
 $('#body').innerHTML=html;
 dialog.showModal();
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
 <h3>확인 범위</h3><p class="note">서명·내용 대조 완료 · ${checks.browser.includes(id)?'브라우저 다운로드 확인':checks.download.includes(id)?'HTTP 다운로드 확인':'다운로드 미확인'}<br>${verified?route+' → 검증용 Mac에서 동일한 파일 내용으로 추가·가상 입력 결과 확인':'이 항목은 앱에서 추가·실행 결과 미확인'}${checks.changedExample.includes(id)?'<br>검증 당시 줄바꿈으로 입력한 범위를 예시에서 ~로 고쳤습니다. 새 예시는 앱에서 재실행하지 않았습니다.':''}</p>
 <h3>관련 업무 근거</h3>${source(src)}`);
}
function info(which){
 if(which==='guide') return show(`<h2 id="heading">단축어 사용법</h2><ol>
 <li>학교급과 업무를 고르고 제목을 눌러 입력값과 결과 예시를 확인하세요.</li>
 <li>${installHelp(hasSharedLinks)} 브라우저나 macOS가 다운로드나 앱 열기를 물으면 선택한 항목이 맞는지 확인하세요. 같은 이름이 있다면 기존 항목을 덮어쓰지 마세요.</li>
 <li>단축어 앱에서 파일 이름 앞의 번호를 검색하고 실행 버튼을 누르세요. 질문에 차례로 답한 뒤 결과 창에서 필요한 내용을 복사하세요.</li></ol>
 <h3>설치 전 확인</h3><p>${installKey?'‘설치 시작’은 로컬 서버가 서명 파일을 단축어 앱에 전달하는 기능입니다. ':''}${hasSharedLinks?'Apple 공유 페이지가 표시되면 가져오기 버튼을 누르세요. 브라우저에 따라 App Store로 연결될 수 있습니다. 그럴 때는 ‘설치 파일 받기’를 이용하세요. ':''}받은 파일은 Finder에서 두 번 클릭하거나 단축어 앱으로 드래그하세요.</p>
 <p>‘열기’나 ‘단축어 추가’를 취소하면 설치되지 않습니다. 설치 후에는 앱에서 번호를 검색해 직접 확인하세요.</p>
 <h3>입력할 때</h3><p>학생 이름과 학번 대신 가상 기호나 집계한 수를 쓰세요. 계산은 양의 정수로, 목록은 빈 줄 없이 한 줄에 하나씩 입력하세요. 나눗셈은 분모에 0을 넣지 마세요.</p>
 <p>문구와 양식은 직접 검토하고 필요한 곳에 복사하세요. 단축어는 예약, 외부 자료 조회, 발송, 나이스 등록이나 AI 분석·판정을 하지 않습니다.</p>
 <h3>보관함</h3><p>책갈피를 누르면 현재 페이지에서만 모아 봅니다. 새로고침하면 초기화됩니다. Mac의 단축어 보관함과는 별개입니다.</p>
 <p class="note">Mac의 기존 iCloud 설정에 따라 가져온 단축어가 본인의 다른 기기에도 표시될 수 있습니다.</p>`);
 show(`<h2 id="heading">출처와 검증 기록</h2>
 <p>2026. 12. 15. · macOS 27.2.1</p>
 <h3>파일과 실행 확인</h3>
 <p>서명 및 원본 동작 대조 ${items.length}개<br>로컬 HTTP 다운로드 대조 ${checks.download.length}개<br>로컬 브라우저 클릭 다운로드 ${checks.browser.length}개<br>검증용 Mac에서 추가·가상 입력 결과 확인 ${checks.native.length}개<br>앱 동작 미확인 ${items.length-checks.native.length}개</p>
 <p class="note">개별 검증 결과는 제목을 눌러 확인하세요. 다운로드와 실행 기록은 파일 내용(SHA-256) 기준입니다. 앱 검증 후 제목과 파일명 31개를 바꾸고, 입력 예시 6개의 범위 표기를 고쳤습니다. 이 사이트는 사용자의 설치 상태를 조회하지 않습니다. 결과 예시는 가상 입력으로 만든 미리보기입니다.</p>
 ${checks.installButton?.length?`<p class="note">설치 시작 버튼부터 실행한 항목은 ${checks.installButton.join(', ')}입니다. ${checks.installPost.length}개는 같은 로컬 설치 요청을 보내 앱에서 직접 실행했습니다. 추가한 테스트 항목은 모두 삭제했습니다.</p>`:''}
 <p class="note">E001의 .shortcut 파일 주소를 단축어 앱에 직접 전달한 시험은 로컬 HTTP와 공개 HTTPS에서 각각 한 번 실패했습니다. 두 건은 성공 집계에서 제외했습니다. 공개 사이트에서 받은 E001 파일을 열어 ‘단축어 추가’ 미리보기까지 확인하고 추가하지 않고 닫았습니다. 위 실행 건수는 로컬 파일 기준이며 Apple의 iCloud 공유 링크를 통한 설치는 포함하지 않습니다.</p>
 ${hasSharedLinks?`<h3>iCloud 공유 링크</h3><p>Apple 공유 링크 ${sharedCount}개에서 이름과 서명된 단축어의 동작을 원본과 대조했습니다. E001은 공유 주소를 Mac 단축어 앱에서 직접 열어 추가하고 가상 입력 결과를 확인한 뒤 시험 항목을 삭제했습니다. 나머지 링크의 앱 설치·실행은 확인하지 않았습니다.</p>`:''}
 <h3>교사 업무 조사</h3><p>교육부와 교육청 자료에서 학교급별 반복 업무를 추렸습니다. 업무별 도구와 예시는 자체 제작했습니다. 아래 링크는 외부 기관의 공개 자료입니다.</p>
 ${Object.keys(catalog.sources).map(source).join('')}
 <h3>Apple 서명</h3><p><a href="https://support.apple.com/en-gb/guide/shortcuts-mac/apd455c82f02/mac" target="_blank" rel="noreferrer">Apple의 명령줄 서명 안내 ↗</a></p><p class="note">서명할 때 Apple에서 생성 파일의 사본을 받아 검증합니다. 사이트에서 학생 정보나 입력 내용을 수집하지 않습니다.</p>`);
}
function notify(s){
 clearTimeout(noticeTimer);
 $('#notice').textContent=s;
 noticeTimer=setTimeout(()=>$('#notice').textContent='',5200);
}
function reset(){
 field.value=''; select.value=''; category=''; school=''; onlySaved=false;
 tabs();render();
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
   render();
 }else if(d.save){
   if(saved.has(d.save)) saved.delete(d.save); else saved.add(d.save);
   btn.setAttribute("aria-pressed",String(saved.has(d.save)));$('#saved b').textContent=saved.size;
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
field.addEventListener('input',()=>render());
select.addEventListener('change',()=>render());
document.addEventListener('keydown',ev=>{
 if(ev.key==='/'&&!ev.metaKey&&!ev.ctrlKey&&!dialog.open&&ev.target!==field){ev.preventDefault();field.focus()}
});
tabs();render();
