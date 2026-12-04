'use strict';
const lots = [24000,25000,24500,25500,25000,26000].map((defects,index)=>({
  id: '2026-'+String(9+Math.floor(index/2)).padStart(2,'0')+'-'+(index%2?'B':'A'),
  produced:500000, defects
}));
const risks=['높음','중간','낮음'];
const states=['미확인','점검 중','검사 확인 대기','종결'];
const checks=['이상 없음','이상 발견','확인 불가'];
function requireRule(condition,message) { if (!condition) throw new Error(message); }
function event(actor,label) { return {actor,label,at:new Date().toISOString()}; }
function update(alert, fields, actor, label) {
  return {...alert,...fields,history:[...alert.history,event(actor,label)]};
}
function createAlert(lotId,risk) {
  requireRule(lots.some(lot=>lot.id===lotId) && risks.includes(risk),'로트와 위험도를 선택하세요.');
  return {id:globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+Math.random().toString(36).slice(2),lotId,risk,state:states[0],inspections:[],history:[event('시연 담당','모의 경보 생성')]};
}
function orderedAlerts(alerts,state='') {
  return alerts.filter(alert=>!state || alert.state===state).sort((a,b)=>risks.indexOf(a.risk)-risks.indexOf(b.risk) || b.history[0].at.localeCompare(a.history[0].at));
}
function accept(alert,actor) {
  requireRule(actor==='현장반장' && alert.state===states[0],'현장반장이 미확인 경보를 접수할 수 있습니다.');
  return update(alert,{state:states[1]},actor,'경보 접수');
}
function inspect(alert, input, actor) {
  const {forming,sealing,action,reason=''}=input;
  requireRule(actor==='현장반장' && alert.state===states[1],'경보를 접수한 뒤 점검을 기록하세요.');
  requireRule(checks.includes(forming) && checks.includes(sealing) && action.trim(),'성형·실링 점검 결과와 조치 내용을 입력하세요.');
  requireRule(![forming,sealing].includes('확인 불가') || reason.trim(),'확인 불가 사유를 입력하세요.');
  return update(alert,{state:states[2],check:{forming,sealing,action:action.trim(),reason:reason.trim()}},actor,'현장점검과 조치 저장');
}
function record(alert,input,actor) {
  const {type,quantity,defects,recheck=false}=input;
  requireRule(actor==='품질 담당' && alert.state===states[2],'현장점검 후 품질 담당자가 검사 결과를 등록할 수 있습니다.');
  const first=alert.inspections.find(row=>row.type==='최초 검사');
  requireRule((!first && type==='최초 검사') || (first?.recheck && type==='재검' && alert.inspections.length===1),'최초 검사와 필요한 재검을 순서대로 등록하세요.');
  requireRule(Number.isSafeInteger(quantity) && quantity>0 && Number.isSafeInteger(defects) && defects>=0 && defects<=quantity,'검사 수량과 불량 수량을 확인하세요.');
  const inspection={type,quantity,defects,recheck:type==='최초 검사' && Boolean(recheck),...event(actor,type+' 등록')};
  return update(alert,{inspections:[...alert.inspections,inspection]},actor,type+' 등록');
}
function close(alert,actor) {
  requireRule(actor==='품질 담당' && alert.state===states[2] && alert.inspections.length>0,'점검과 최초 검사를 기록한 뒤 종결하세요.');
  requireRule(!alert.inspections[0].recheck || alert.inspections.length>1,'재검 결과를 먼저 등록하세요.');
  return update(alert,{state:states[3]},actor,'경보 건 종결');
}
function initialRate(alert) {
  const row=alert.inspections.find(item=>item.type==='최초 검사');
  return row ? row.defects/row.quantity*100 : null;
}
const dmaskModel={lots,risks,states,checks,createAlert,orderedAlerts,accept,inspect,record,close,initialRate};
if (typeof module==='object') module.exports=dmaskModel;
else globalThis.Dmask=dmaskModel;


