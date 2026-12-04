'use strict';
const model=globalThis.Dmask;
const $=id=>document.getElementById(id);
const options=values=>values.map(value=>'<option>'+value+'</option>').join('');
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatDate=value=>new Date(value).toLocaleString('ko-KR');
const key='dmask-mvp-v1';
let alerts=[];
let storage=true;
try { alerts=JSON.parse(localStorage.getItem(key) || '[]'); if(!Array.isArray(alerts)) alerts=[]; }
catch { storage=false; }
let selected=null;
$('lot').innerHTML=options(model.lots.map(lot=>lot.id));
$('risk').innerHTML=options(model.risks);
$('filter').insertAdjacentHTML('beforeend',options(model.states));
function feedback(message='') { $('notice').textContent=message || (storage?'':'이 브라우저에서 저장할 수 없어 현재 탭에서만 기록합니다.'); }
function save() {
  if (!storage) return;
  try { localStorage.setItem(key,JSON.stringify(alerts)); } catch { storage=false; }
}
function assigned(alert) {
  if (alert.state==='종결') return '처리 완료';
  return alert.state==='검사 확인 대기'?'품질 담당':'현장반장';
}
function render() {
  const role=$('role').value;
  $('generator').hidden=role!=='시연 담당';
  $('unread').textContent=alerts.filter(alert=>alert.state==='미확인').length+'건';
  const shown=model.orderedAlerts(alerts,$('filter').value);
  $('alerts').innerHTML=shown.length ? shown.map(alert=>
    '<button class="alert-card" type="button" data-id="'+escape(alert.id)+'" aria-pressed="'+(selected===alert.id)+'"><span class="badge '+(alert.risk==='높음'?'high':'')+'">'+escape(alert.risk)+'</span><strong>'+escape(alert.lotId)+'</strong><span>'+escape(alert.state)+' · '+assigned(alert)+'</span><small>모의 경보 · '+escape(formatDate(alert.history[0].at))+'</small></button>').join('')
    : '<p class="empty">이 상태에 해당하는 경보가 없어요. 다른 상태를 고르거나 시연 담당으로 경보를 만들어 보세요.</p>';
  const alert=alerts.find(item=>item.id===selected);
  $('detail').innerHTML=alert?detailMarkup(alert,role):'<h2>로트 상세</h2><p class="empty">목록에서 경보 하나를 열어 보세요. 어떤 로트를 점검해야 하는지 여기서 볼 수 있어요.</p>';
}
function detailMarkup(alert,role) {
  const lot=model.lots.find(item=>item.id===alert.lotId);
  const check=alert.check;
  const first=alert.inspections[0];
  const next=first?'재검':'최초 검사';
  const rate=model.initialRate(alert);
  let inputs='';
  if(role==='현장반장' && alert.state==='미확인') inputs='<button type="button" data-action="accept">경보 접수</button>';
  else if(role==='현장반장' && alert.state==='점검 중') inputs='<form data-action="inspect"><div class="row"><label>성형 점검<select name="forming">'+options(model.checks)+'</select></label><label>실링 점검<select name="sealing">'+options(model.checks)+'</select></label></div><label>확인 불가 사유<input name="reason" maxlength="200"></label><label>조치 내용<textarea name="action" required maxlength="600"></textarea></label><button>점검 결과와 조치 저장</button></form>';
  else if(role==='품질 담당' && alert.state==='검사 확인 대기') {
    if(!first || (first.recheck && alert.inspections.length===1)) inputs='<form data-action="record"><h3>'+next+' 등록</h3><p class="muted">연습용 검사 수량과 불량 수량을 입력해 주세요.</p><div class="row"><label>검사 수량<input name="quantity" type="number" min="1" step="1" required></label><label>불량 수량<input name="defects" type="number" min="0" step="1" required></label></div>'+(first?'':'<label class="check"><input type="checkbox" name="recheck"> 재검 필요</label>')+'<button>검사 결과 저장</button></form>';
    else inputs='<button type="button" data-action="close">검사 확인하고 마치기</button>';
  }
  const history=alert.history.map(item=>'<li><strong>'+escape(item.label)+'</strong><small>'+escape(item.actor)+' · '+escape(formatDate(item.at))+'</small></li>').join('');
  const records=alert.inspections.map(row=>'<li>'+escape(row.type)+' · '+row.quantity.toLocaleString()+'개 중 불량 '+row.defects.toLocaleString()+'개'+(row.recheck?' · 재검 필요':'')+'<small>'+escape(row.actor)+' · '+escape(formatDate(row.at))+'</small></li>').join('');
  return '<div class="section-head"><h2>로트 '+escape(alert.lotId)+'</h2><span class="badge">'+escape(alert.state)+'</span></div>'+
    '<p class="muted">모의 경보 · 위험도 '+escape(alert.risk)+' · '+assigned(alert)+'</p>'+
    '<p>교육용 원장 생산 '+lot.produced.toLocaleString()+'개 · 기록 불량 '+lot.defects.toLocaleString()+'개</p>'+
    '<p class="muted">성형과 실링 작업 기록부터 살펴보세요. 실습 자료에는 기계별 번호가 없어요.</p>'+
    (check?'<section class="sub"><h3>현장점검</h3><p>성형 '+escape(check.forming)+' · 실링 '+escape(check.sealing)+'</p><p>'+escape(check.action)+'</p>'+(check.reason?'<p>확인 불가 사유 · '+escape(check.reason)+'</p>':'')+'</section>':'')+
    (records?'<section class="sub"><h3>검사 결과 <small>교육용 합성값</small></h3><ul>'+records+'</ul><p>최초 검사 불량률 <strong>'+rate.toFixed(2)+'%</strong></p></section>':'')+
    (inputs?'<div class="sub">'+inputs+'</div>':'')+'<section class="sub"><h3>처리 이력</h3><ol>'+history+'</ol></section>';
}
function change(action,data={}) {
  const alert=alerts.find(item=>item.id===selected);
  if(!alert) return;
  const role=$('role').value;
  try {
    let updated;
    if(action==='accept') updated=model.accept(alert,role);
    if(action==='inspect') updated=model.inspect(alert,data,role);
    if(action==='record') updated=model.record(alert,{type:alert.inspections.length?'재검':'최초 검사',quantity:Number(data.quantity),defects:Number(data.defects),recheck:Boolean(data.recheck)},role);
    if(action==='close') updated=model.close(alert,role);
    if(!updated) return;
    alerts=alerts.map(item=>item.id===selected?updated:item);
    save(); render(); feedback(({accept:'경보를 받았어요. 이 로트의 성형과 실링부터 확인해 주세요.',inspect:'점검 결과를 저장했어요. 품질 담당으로 바꿔 검사 결과를 남겨 주세요.',record:'검사 결과를 저장했어요. 화면에 표시된 다음 단계를 진행해 주세요.',close:'이 건을 마쳤어요. 아래 처리 이력에서 경보부터 검사까지 확인할 수 있습니다.'}[action])+(storage?'':' 현재 탭에서만 기록이 유지됩니다.'));
    $('detail').querySelector('h2').setAttribute('tabindex','-1');
    $('detail').querySelector('h2').focus();
  } catch(error) { feedback(error.message); }
}
$('generator').addEventListener('submit',event=>{
  event.preventDefault();
  try {
    const alert=model.createAlert($('lot').value,$('risk').value);
    alerts=[...alerts,alert]; selected=alert.id; $('filter').value='';
    save(); render(); feedback('연습용 경보를 만들었어요. 오른쪽 위 시연 역할을 현장반장으로 바꾼 뒤 경보를 접수해 주세요.');
  } catch(error) { feedback(error.message); }
});
$('alerts').addEventListener('click',event=>{
  const card=event.target.closest('[data-id]');
  if(card) { selected=card.dataset.id; render(); $('detail').querySelector('h2').setAttribute('tabindex','-1'); $('detail').querySelector('h2').focus(); }
});
$('detail').addEventListener('click',event=>{
  const button=event.target.closest('button[data-action]');
  if(button) change(button.dataset.action);
});
$('detail').addEventListener('submit',event=>{
  event.preventDefault();
  change(event.target.dataset.action,Object.fromEntries(new FormData(event.target)));
});
$('filter').addEventListener('change',render);
$('role').addEventListener('change',()=>{feedback();render();});
feedback();
render();

