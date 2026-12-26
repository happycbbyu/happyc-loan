import {guidance} from './calculator.mjs';
const money=n=>`${(n/10000).toLocaleString('ko-KR',{maximumFractionDigits:2})}만원`;
const net=n=>`${n<0?'부족 ':n>0?'잉여 ':''}${money(Math.abs(n))}`;
export async function makeImage({v,r,g=guidance(v),isExample,pause=false},hidePrivate){
 await document.fonts.load('700 32px Pretendard');
 await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=3200;
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');ctx.textBaseline='top';
 const colors=getComputedStyle(document.documentElement),color=key=>colors.getPropertyValue(key).trim();
 ctx.fillStyle=color('--paper');ctx.fillRect(0,0,canvas.width,canvas.height);
 let y=70;const left=64,right=1016;
 function text(value,size=28,bold=false,c=color('--ink')){ctx.font=`${bold?700:400} ${size}px Pretendard, "Malgun Gothic", sans-serif`;ctx.fillStyle=c;ctx.fillText(value,left,y);y+=size+22;}
 function wrap(value,size=25){ctx.font=`${size}px Pretendard, "Malgun Gothic", sans-serif`;ctx.fillStyle=color('--muted');let line='';for(const ch of value){if(ctx.measureText(line+ch).width>right-left){ctx.fillText(line,left,y);y+=size+14;line='';}line+=ch;}if(line){ctx.fillText(line,left,y);y+=size+18;}}
 function rule(){ctx.fillStyle=color('--line');ctx.fillRect(left,y,right-left,2);y+=38;}
 function row(label,value){ctx.font='25px Pretendard, "Malgun Gothic", sans-serif';ctx.fillStyle=color('--muted');ctx.fillText(label,left,y);if(ctx.measureText(label).width+ctx.measureText(value).width+32>right-left)y+=38;ctx.fillStyle=color('--ink');ctx.textAlign='right';ctx.fillText(value,right,y);ctx.textAlign='left';y+=44;}
 text('해피씨쀼  happyc_bbyu',32,true);text('우리 부부 대출, 얼마까지 괜찮을까?',40,true);
 if(isExample)text('예시 가계부 결과',25,false,color('--danger'));
 text('지금 살펴보는 대출 금액',25);text(money(r.principal),56,true);
 if(!hidePrivate)row('해피씨쀼 소득 40~45% 비교 기준',money(g.reference40)+' ~ '+money(g.reference45));
 row('생활비 기준 최대치',money(g.maximum));row('비상금 없이 버틸 대출',money(g.resilient));
 row('매달 갚는 돈',money(r.monthlyPayment));row('대출 조건',`연 ${v.rate}% / ${v.years}년 / 원리금균등상환`);
 if(!hidePrivate){row('합산 월 실수령액',money(r.income));row('월 지출 합계',money(r.expenses));row('보유 현금 / 실제 남길 비상금',`${money(v.cash)} / ${money(r.actualReserve)}`);row('투입 가능 현금',money(r.available));row('이론적 주택 구매 예산',money(r.purchase));}
 rule();text('소득이 줄어든다면',30,true);
 if(!hidePrivate)row('감소 후 월 소득 / 추가 지출',`${money(v.reduced)} / ${money(v.extra)}`);
 function pair(p){row('월 현금흐름 · 저축 유지 / 중단',`${net(p.keep.net)} / ${net(p.pause.net)}`);row(`${v.months}개월 누적 부족 · 유지 / 중단`,`${money(p.keep.total)} / ${money(p.pause.total)}`);const runway=s=>s.runway===null?'부족 없음':`약 ${s.runway.toLocaleString('ko-KR',{maximumFractionDigits:1})}개월`;row('비상금 버팀 기간 · 유지 / 중단',`${runway(p.keep)} / ${runway(p.pause)}`);}
 pair(r.incomeShock);rule();text('금리 상승 시 월 상환액',30,true);
 for(const s of r.rates)row(`연 ${s.rate}% ${s.delta?'(+'+s.delta+'%p)':'(현재)'}`,money(s.keep.payment));
 rule();text(`소득 감소 + 금리 ${v.shock}%p 상승`,30,true);pair(r.combined);
 row('화면에서 고른 저축 계획',pause?'잠깐 쉬기':'유지하기');
 rule();wrap('40~45%는 해피씨쀼의 코칭 비교 기준이며 안전 보증값이 아닙니다. 비상금 없이 버틸 대출은 소득 40% 이하, 평소 예산, 소득 감소·금리 상승 시 예산을 모두 반영합니다. 저축을 유지하고 비상금은 쓰지 않는 조건입니다.');wrap(r.rawBudget<=0?'현재 현금흐름에서 신규 대출 상환 예산이 없습니다. 소득과 지출을 먼저 점검해 주세요.':'지금 선택한 대출 금액의 결과예요. 평소 갚을 수 있는지와 소득이 줄어도 버티는지를 함께 살펴보세요.');
 if(r.cashShortfall>0)wrap('보유 현금이 목표 비상금과 부대비용 합계보다 부족합니다. 실제 확보 가능한 비상금으로 버팀 기간을 계산했습니다.');
 wrap('금리 비교는 같은 원금과 전체 기간을 적용한 단순 계산입니다. 실제 재산정 시점과 남은 만기에 따라 달라질 수 있습니다.');
 wrap('실제 승인 한도나 안전한 대출금을 보증하지 않습니다. DSR·LTV·지역 규제 및 상품별 승인 금액은 금융기관에 별도 확인하세요.');
 wrap('위기 시 월 여유자금 유지, 비상금 이자·물가 변화 미반영. 소득·지출이 입력한 기간 동안 동일하다고 가정합니다.');
 if(hidePrivate)wrap('소득·보유 현금은 직접 표시하지 않았습니다. 대출 범위와 위기 결과로 일부 정보가 추정될 수 있습니다.');
 // Crop to content, preserving full-resolution Korean text on mobile.
 const output=document.createElement('canvas');output.width=1080;output.height=y+40;output.getContext('2d').drawImage(canvas,0,0);
 return new Promise((resolve,reject)=>output.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG failed')),'image/png'));
}

