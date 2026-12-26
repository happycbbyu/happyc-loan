import {parseNumber,calculate,guidance} from './calculator.mjs';
import {PRODUCT_URL} from './config.mjs';
import {makeImage} from './image.mjs';
const $=id=>document.getElementById(id);
const fields=[
 ['husband','남편 월 소득','income',350,'만원',null,''],['wife','아내 월 소득','income',300,'만원',null,''],
 ['living','매달 생활비','expense',200,'만원',null,'','식비, 보험료, 통신비, 관리비 등을 합쳐요.'],['existing','지금 갚고 있는 대출','expense',0,'만원',null,0,'원금과 이자를 합친 월 상환액이에요.'],['saving','매달 모으는 돈','expense',50,'만원',null,'','적금·투자·목돈 마련에 넣는 돈이에요.'],['buffer','매달 더 남겨둘 돈','expense',30,'만원',null,0,'예상 못 한 지출을 위한 여유예요.'],
 ['cash','집 살 때 쓸 수 있는 모아 둔 돈','cash',15000,'만원',null,''],['reserve','그중 손대지 않고 남길 비상금','cash',2000,'만원',null,''],['costs','세금·중개비·이사에 쓸 돈','cash',1500,'만원',null,''],
 ['rate','예상 금리','loan',4,'%',null,4],['years','몇 년 동안 갚을까요?','loan',30,'년',[10,20,30,40],30],
 ['reduced','소득이 줄면, 둘이 합쳐 한 달에','crisis',450,'만원',null,''],['months','그 기간은 얼마나 될까요?','crisis',12,'개월',null,12],['extra','육아 등으로 더 들 생활비','crisis',30,'만원',null,0],['shock','금리가 이만큼 오른다면','crisis',1,'%p',[0.5,1,2],1]
];
const groups=[['income'],['expense'],['loan','cash'],['crisis']];
for(const[id,label,group,sample,unit,options,initial,note]of fields){
 const el=document.createElement('div');el.className='field';
 el.innerHTML=`<label for="${id}">${label}</label>${options?`<select id="${id}" aria-describedby="${id}-error">${options.map(n=>`<option value="${n}" ${n===initial?'selected':''}>${id==='shock'?'+':''}${n}${unit}</option>`).join('')}</select>`:`<div class="input-wrap"><input id="${id}" type="text" inputmode="${id==='months'?'numeric':'decimal'}" autocomplete="off" maxlength="16" placeholder="예: ${sample}" value="${initial}" aria-describedby="${id}-error${note?' '+id+'-note':''}"><span>${unit}</span></div>`}${note?`<p class="field-note" id="${id}-note">${note}</p>`:''}<p class="field-error" id="${id}-error"></p>`;
 $(group+'-fields').append(el);
}
let step=0,current=null,imageURL=null,imageFile=null,isExample=false,pause=false,pendingLoan=false;
const money=n=>`${(n/10000).toLocaleString('ko-KR',{maximumFractionDigits:1})}만원`;
const compact=n=>{const m=Math.round(n/10000);return m>=10000?`${Math.floor(m/10000)}억${m%10000?' '+(m%10000).toLocaleString('ko-KR')+'만원':'원'}`:money(n)};
const net=n=>`${money(Math.abs(n))} ${n<0?'부족':n>0?'남아요':'남아요'}`;
function clearImage(){if(imageURL)URL.revokeObjectURL(imageURL);imageURL=null;imageFile=null;$('preview').src='data:,';$('image-actions').hidden=true;$('save-status').textContent='';}
function showStep(n,focus=true){
 step=n;document.querySelectorAll('[data-panel]').forEach(el=>el.hidden=Number(el.dataset.panel)!==n);
 document.querySelectorAll('[data-step]').forEach(el=>{if(Number(el.dataset.step)===n)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');el.dataset.done=Number(el.dataset.step)<n;});
 $('back').hidden=n===0;$('step-counter').textContent=`${n+1} / 4 단계`;
 $('next').innerHTML=['월 지출 입력하기','집 살 준비 이어가기','만약의 상황 살펴보기','우리 부부 결과 보기'][n]+' <span aria-hidden="true">→</span>';
 if(focus)document.querySelector(`[data-panel="${n}"] h2`).focus({preventScroll:true});
}
function read(onlyGroups){let first=null;const v={};
 for(const[id,,, ,unit]of fields){if(onlyGroups&&!onlyGroups.includes(fields.find(f=>f[0]===id)[2]))continue;
  const input=$(id);$(id+'-error').textContent='';input.removeAttribute('aria-invalid');
  try{const max=id==='rate'?100:id==='months'?600:id==='years'?40:id==='shock'?2:1000000;const n=parseNumber(input.value,{max,integer:id==='months'});if(id==='months'&&n<1)throw new Error('1개월 이상 입력해 주세요.');v[id]=unit==='만원'?Math.round(n*10000):n;
  }catch(e){$(id+'-error').textContent=e.message;input.setAttribute('aria-invalid','true');first??=input;}
 }
 if(first){if(!onlyGroups){const group=fields.find(f=>f[0]===first.id)[2];showStep(groups.findIndex(g=>g.includes(group)),false);}$('form-error').textContent='비어 있거나 잘못 적은 곳을 확인해 주세요. 해당 없으면 0을 적어 주세요.';first.focus();return null;}
 $('form-error').textContent='';return v;
}
function updateTotals(){const val=id=>{const n=Number($(id).value);return Number.isFinite(n)&&n>=0?n:0;};const income=val('husband')+val('wife');$('income-total').textContent=money(income*10000);const left=income-val('living')-val('existing')-val('saving')-val('buffer');$('budget-total').textContent=left<0?money(-left*10000)+' 부족':money(left*10000);}
$('finance').addEventListener('input',()=>{isExample=false;clearImage();updateTotals();});
$('finance').addEventListener('change',()=>{isExample=false;clearImage();updateTotals();});
$('finance').addEventListener('submit',e=>{e.preventDefault();if(!read(groups[step]))return;if(step<3)showStep(step+1);else submit();});
$('back').addEventListener('click',()=>showStep(Math.max(0,step-1)));
for(const btn of document.querySelectorAll('[data-step]'))btn.addEventListener('click',()=>{const n=Number(btn.dataset.step);if(n<=step){showStep(n);return;}for(let i=step;i<n;i++){if(!read(groups[i])){showStep(i,false);document.querySelector('[aria-invalid=true]')?.focus();return;}}showStep(n);});
function runway(s){return s.runway===null?'비상금 쓸 일 없어요':`약 ${s.runway.toLocaleString('ko-KR',{maximumFractionDigits:1})}개월`;}
function comparison(pair,months){const row=(label,a,b)=>`<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`;return `<table><caption>매달 같은 상황이 ${months}개월 이어진다면</caption><thead><tr><th scope="col">살펴볼 것</th><th scope="col">저축 유지</th><th scope="col">저축 쉬기</th></tr></thead><tbody>${row('한 달 살림',net(pair.keep.net),net(pair.pause.net))}${row('기간 중 부족한 돈',money(pair.keep.total),money(pair.pause.total))}${row('비상금으로 버틸 기간',runway(pair.keep),runway(pair.pause))}${row('비상금으로도 모자란 돈',money(pair.keep.uncovered),money(pair.pause.uncovered))}</tbody></table>`;}
function updateStress(){const{v,r}=current,s=r.combined[pause?'pause':'keep'];$('keep-saving').setAttribute('aria-pressed',!pause);$('pause-saving').setAttribute('aria-pressed',pause);$('crisis-net').textContent=net(s.net);$('crisis-net').className=s.net<0?'negative':'positive';$('crisis-explanation').textContent=pause?`매달 모으던 돈(${money(v.saving)})은 잠시 쉬는 조건이에요.`:'계획한 저축과 여유자금을 그대로 남기는 조건이에요.';$('crisis-runway').textContent=runway(s);$('crisis-total').textContent=`${v.months}개월 동안 부족한 돈 ${money(s.total)} / 남길 비상금 ${money(r.actualReserve)}`;$('stress-verdict').textContent=s.deficit===0?'이 조건에서는 비상금을 쓰지 않고 월 지출을 감당할 수 있어요.':s.uncovered===0?'입력한 기간은 비상금으로 버틸 수 있어요. 그 뒤 비상금을 다시 모을 계획도 함께 세워 보세요.':`비상금을 다 써도 ${money(s.uncovered)}만큼 모자라요. 대출 금액을 줄이거나 지출 계획을 조정해 보세요.`;current={...current,pause};clearImage();}
function render(v,r,g){
 $('loan-error').textContent='';$('chosen-loan').removeAttribute('aria-invalid');$('input-screen').hidden=true;$('results').hidden=false;$('sample').hidden=!isExample;pendingLoan=false;$('save').disabled=false;
 $('reference-range').textContent=`${compact(g.reference40)} ~ ${compact(g.reference45)}`;
 const lower=Math.max(0,r.income*.4-v.existing),upper=Math.max(0,r.income*.45-v.existing);
 $('reference-monthly').textContent=`새 주택대출을 매달 ${money(lower)} ~ ${money(upper)} 갚는 경우`;
 $('maximum').textContent=compact(g.maximum);$('resilient').textContent=compact(g.resilient);
 $('resilient-copy').textContent=(g.resilient===0?'예상한 위기 상황에서는 새 대출을 추가할 여유가 없어요. ':'')+`소득이 줄고 금리가 ${v.shock}%p 올라도 저축을 유지하는 조건. 저축을 쉬면 ${compact(g.resilientPause)}까지 같은 기준으로 계산돼요.`;
 $('principal').textContent=compact(r.principal);$('terms').textContent=`금리 ${v.rate}% / ${v.years}년 / 원금+이자`;
 $('monthly-payment').textContent=money(r.monthlyPayment);$('payment-ratio').textContent=r.ratio===null?'소득이 없어 비율을 계산할 수 없어요.':`기존 대출까지 합치면 월 소득의 ${r.ratio.toFixed(1)}%`;
 $('normal-left').textContent=net(r.rates[0].keep.net);$('normal-left').className=r.rates[0].keep.net<0?'negative':'';
 $('chosen-loan').value=(r.principal/10000).toFixed(2).replace(/\.?0+$/,'');
 $('interpretation').textContent=r.rawBudget<=0?'지금은 생활비와 계획한 저축만으로도 월 소득을 모두 써요. 대출금보다 한 달 지출부터 점검해 봐요.':r.principal>g.maximum+.01?'이 금액은 평소에도 생활비와 저축을 유지하기 어려워요. 생활비 기준 최대치 아래로 조정해 보세요.':r.principal<=g.resilient+.01&&r.combined.keep.net>=0?'입력한 소득 감소와 금리 상승 조건에서도 비상금을 쓰지 않고 버틸 수 있는 범위예요. 예상 밖의 지출은 별도로 대비해 주세요.':'평소에는 갚을 수 있지만, 소득이 줄었을 때는 이야기가 달라질 수 있어요. 아래에서 비상금으로 얼마나 버티는지 확인해 보세요.';
 $('cash-warning').hidden=r.cashShortfall===0;$('cash-warning').textContent=`모아 둔 돈이 비상금과 세금·이사비 합계보다 ${money(r.cashShortfall)} 부족해요. 실제 남길 수 있는 비상금 ${money(r.actualReserve)}으로 계산했어요.`;
 $('combined-scenario').textContent=`월 소득 ${money(v.reduced)} / ${v.months}개월 / 추가 생활비 ${money(v.extra)} / 금리 ${v.rate+v.shock}%`;
 $('income-scenario').textContent=`금리는 ${v.rate}% 그대로, 월 소득 ${money(v.reduced)}와 추가 생활비 ${money(v.extra)} 기준이에요.`;
 $('income-comparison').innerHTML=comparison(r.incomeShock,v.months);$('combined-comparison').innerHTML=comparison(r.combined,v.months);
 $('rate-comparison').innerHTML=`<table><caption>같은 대출을 ${v.years}년 동안 갚는 조건</caption><thead><tr><th scope="col">금리</th><th scope="col">매달 갚는 돈</th><th scope="col">저축 유지</th><th scope="col">저축 쉬기</th></tr></thead><tbody>${r.rates.map(s=>`<tr><th scope="row">${s.rate}%<br>${s.delta?'(+'+s.delta+'%p)':'(현재)'}</th><td data-label="매달 갚는 돈">${money(s.keep.payment)}</td><td data-label="저축 유지">${net(s.keep.net)}</td><td data-label="저축 쉬기">${net(s.pause.net)}</td></tr>`).join('')}</tbody></table>`;
 const entries=[['우리 부부 월 소득',money(r.income)],['매달 쓰고 모으고 남겨두는 돈',money(r.expenses)],['새 대출에 쓸 수 있는 월 예산',money(r.budget)],['모아 둔 돈',money(v.cash)],['남길 비상금',money(r.actualReserve)],['세금·중개비·이사 비용',money(v.costs)],['집값에 보탤 내 돈',money(r.available)],['내 돈 + 지금 선택한 대출',compact(r.purchase)]];
 $('metrics').innerHTML=entries.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
 current={v,r,g,isExample,pause};updateStress();
}
function submit(){const v=read();if(!v)return;try{const g=guidance(v);render(v,calculate(v,g.suggested),g);$('results').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}catch(e){$('form-error').textContent=e.message;}}
$('example').addEventListener('click',()=>{for(const[id,,,sample]of fields)$(id).value=sample;isExample=true;submit();});
$('edit').addEventListener('click',()=>{$('results').hidden=true;$('input-screen').hidden=false;clearImage();showStep(0);window.scrollTo({top:0,behavior:'instant'});});
$('reset').addEventListener('click',()=>{HTMLFormElement.prototype.reset.call($('finance'));for(const[id]of fields){$(id).removeAttribute('aria-invalid');$(id+'-error').textContent='';}current=null;isExample=false;pause=false;clearImage();$('form-error').textContent='';$('results').hidden=true;$('input-screen').hidden=false;showStep(0);updateTotals();});
function applyLoan(){if(!current)return;try{const n=parseNumber($('chosen-loan').value,{max:1000000000});$('loan-error').textContent='';$('chosen-loan').removeAttribute('aria-invalid');render(current.v,calculate(current.v,Math.round(n*10000)),current.g);}catch(e){$('loan-error').textContent=e.message;$('chosen-loan').setAttribute('aria-invalid','true');$('chosen-loan').focus();}}
$('chosen-loan').addEventListener('input',()=>{pendingLoan=true;$('save').disabled=true;clearImage();$('loan-error').textContent='「이 금액 확인」을 누르면 아래 결과가 바뀌어요.';});
$('chosen-loan').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyLoan();}});$('apply-loan').addEventListener('click',applyLoan);
for(const[id,key]of [['pick-stable','resilient'],['pick-reference','reference45'],['pick-max','maximum']])$(id).addEventListener('click',()=>{render(current.v,calculate(current.v,current.g[key]),current.g);$('loan-error').textContent='';});
$('keep-saving').addEventListener('click',()=>{pause=false;updateStress();});$('pause-saving').addEventListener('click',()=>{pause=true;updateStress();});
showStep(0,false);
$('hide-private').addEventListener('change',clearImage);
$('save').addEventListener('click',async()=>{
 if(!current||pendingLoan)return;
 const snapshot=current,hide=$('hide-private').checked;
 $('save').disabled=true;$('save-status').textContent='이미지를 만들고 있어요…';
 try{const blob=await makeImage(snapshot,hide);if(snapshot!==current||pendingLoan||hide!==$('hide-private').checked)return;
  clearImage();imageURL=URL.createObjectURL(blob);imageFile=new File([blob],'해피씨쀼-대출예산.png',{type:'image/png'});
  $('preview').src=imageURL;$('download').href=imageURL;$('image-actions').hidden=false;
  $('share-native').hidden=!(navigator.canShare&&navigator.canShare({files:[imageFile]}));
  $('save-status').textContent='이미지가 준비됐어요. 아래 저장 버튼을 눌러 주세요.';
 }catch{ $('save-status').textContent='이미지를 만들지 못했어요. 다시 시도해 주세요.'; }
 finally{$('save').disabled=pendingLoan;}
});
$('share-native').addEventListener('click',async()=>{if(!imageFile)return;try{await navigator.share({files:[imageFile],title:'해피씨쀼 대출 예산'});}catch(e){if(e.name!=='AbortError')$('save-status').textContent='공유 메뉴를 열지 못했어요. PNG 이미지 저장을 이용해 주세요.';}});
try{const url=new URL(PRODUCT_URL);if(url.protocol==='https:'){$('product-link').href=url.href;$('product-link').hidden=false;}}catch{}

