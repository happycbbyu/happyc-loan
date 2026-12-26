export const MONEY_MAX = 1000000; // 입력 단위: 만원 (최대 100억원)
export const TERMS = [10,20,30,40];
export function parseNumber(raw, {max=MONEY_MAX, integer=false}={}) {
  const text=String(raw??'').trim();
  if (!text) throw new Error('금액이 없으면 0을 입력해 주세요.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('0 이상의 숫자를 소수 둘째 자리까지 입력해 주세요.');
  const value=Number(text);
  if (!Number.isFinite(value)||value>max) throw new Error(`${max.toLocaleString('ko-KR')} 이하로 입력해 주세요.`);
  if(integer&&!Number.isInteger(value)) throw new Error('정수로 입력해 주세요.');
  return value;
}
function conditions(rate,years){
  if(!Number.isFinite(rate)||rate<0||rate>102||!TERMS.includes(years)) throw new RangeError('금리 또는 기간을 확인해 주세요.');
}
function amount(value){if(!Number.isFinite(value)||value<0)throw new RangeError('금액을 확인해 주세요.');}
export function payment(principal,rate,years){
  amount(principal); conditions(rate,years);
  const months=years*12, r=rate/1200;
  return r===0 ? principal/months : principal*r/(-Math.expm1(-months*Math.log1p(r)));
}
export function principalForBudget(budget,rate,years){
  conditions(rate,years);
  if(!Number.isFinite(budget))throw new RangeError('월 예산을 확인해 주세요.');
  if(budget<=0)return 0;
  const months=years*12,r=rate/1200;
  return r===0 ? budget*months : budget*(-Math.expm1(-months*Math.log1p(r)))/r;
}
export function calculate(v,selectedPrincipal){
  for(const key of ['husband','wife','living','existing','saving','buffer','cash','reserve','costs','reduced','extra'])amount(v[key]);
  conditions(v.rate,v.years);
  if(!Number.isInteger(v.months)||v.months<1||v.months>600)throw new RangeError('소득 감소 기간은 1~600개월입니다.');
  if(![0.5,1,2].includes(v.shock))throw new RangeError('금리 상승폭을 확인해 주세요.');
  const income=v.husband+v.wife;
  const expenses=v.living+v.existing+v.saving+v.buffer;
  const rawBudget=income-expenses, budget=Math.max(0,rawBudget);
  const maximum=principalForBudget(budget,v.rate,v.years);
  if(selectedPrincipal!==undefined)amount(selectedPrincipal);
  const principal=selectedPrincipal??maximum;
  const monthlyPayment=payment(principal,v.rate,v.years);
  const available=Math.max(0,v.cash-v.reserve-v.costs);
  const cashShortfall=Math.max(0,v.reserve+v.costs-v.cash);
  const actualReserve=Math.min(v.reserve,Math.max(0,v.cash-v.costs));
  const ratio=income>0?(v.existing+monthlyPayment)/income*100:null;
  function scenario(scenarioIncome,rate,extra,pause){
    const repayment=payment(principal,rate,v.years);
    const net=scenarioIncome-v.living-v.existing-(pause?0:v.saving)-v.buffer-extra-repayment;
    const monthly=Math.abs(net)<0.01?0:net;
    const deficit=Math.max(0,-monthly), total=deficit*v.months;
    return {payment:repayment,net:monthly,deficit,total,runway:deficit>0?actualReserve/deficit:null,uncovered:Math.max(0,total-actualReserve)};
  }
  const pair=(i,r,e)=>({keep:scenario(i,r,e,false),pause:scenario(i,r,e,true)});
  return {income,expenses,rawBudget,budget,maximum,monthlyPayment,principal,available,cashShortfall,actualReserve,ratio,purchase:available+principal,
    incomeShock:pair(v.reduced,v.rate,v.extra),
    combined:pair(v.reduced,v.rate+v.shock,v.extra),
    rates:[0,0.5,1,2].map(delta=>({delta,rate:v.rate+delta,...pair(income,v.rate+delta,0)}))};
}
export function guidance(v){
  const base=calculate(v);
  const incomeBudget=percent=>Math.max(0,base.income*percent-v.existing);
  const reference40=principalForBudget(incomeBudget(.4),v.rate,v.years);
  const reference45=principalForBudget(incomeBudget(.45),v.rate,v.years);
  const resilient=pause=>{
    const crisisBudget=Math.max(0,v.reduced-v.living-v.existing-(pause?0:v.saving)-v.buffer-v.extra);
    return Math.min(base.maximum,reference40,principalForBudget(crisisBudget,v.rate+v.shock,v.years));
  };
  return {reference40,reference45,maximum:base.maximum,resilient:resilient(false),resilientPause:resilient(true),suggested:Math.min(reference45,base.maximum)};
}
