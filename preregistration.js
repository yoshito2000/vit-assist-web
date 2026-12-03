/* Local planning only. No credentials, purchase sessions or automatic dispatch. */
(function(root){
  'use strict';
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160&&!/[\x00-\x1f\x7f]/.test(s);
  function date(day){need(/^\d{4}-\d{2}-\d{2}$/.test(day||''),'鑑賞日を指定してください');const d=new Date(day+'T00:00:00Z');need(Number.isFinite(+d)&&d.toISOString().slice(0,10)===day,'鑑賞日が不正です');return d}
  function saleTime(day,plan='guest',special=''){
    const d=date(day);need(['guest','light','standard','premium'].includes(plan),'会員プランが不正です');
    if(special){
      need(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(special),'特別販売日時にはタイムゾーンが必要です');
      date(special.slice(0,10));const n=Date.parse(special);need(Number.isFinite(n),'特別販売日時が不正です');return n;
    }
    const early=['standard','premium'].includes(plan);d.setUTCDate(d.getUTCDate()-(early?3:2));
    return Date.parse(d.toISOString().slice(0,10)+(early?'T21:00:00+09:00':'T00:00:00+09:00'));
  }
  function validateDraft(raw,theaters){
    need(raw&&raw.schema==='vit-preregistration-v1','事前登録ファイルの形式が違います');
    need(Object.hasOwn(theaters,raw.theater),'映画館を指定してください');date(raw.day);
    need(text(raw.title)&&raw.title!=='*','正式作品名を入力してください');
    need(raw.preferred===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw.preferred),'上映時刻が不正です');
    need(raw.screen===''||text(raw.screen),'スクリーン名が不正です');
    need(Array.isArray(raw.kinds)&&raw.kinds.length>=1&&raw.kinds.length<=2&&raw.kinds.every(text),'券種を人数分入力してください');
    need(['center','front','back','aisle','exact','any'].includes(raw.preference),'座席希望が不正です');
    need(typeof raw.seatText==='string'&&raw.seatText.length<=80,'座席番号が不正です');
    if(raw.preference==='exact'){const ids=raw.seatText.split(/[,、，]/).map(s=>s.trim().toUpperCase().replace('-',''));need(ids.length===raw.kinds.length&&new Set(ids).size===ids.length&&ids.every(s=>/^[A-Z]{1,3}[1-9]\d{0,2}$/.test(s)&&!s.startsWith('HC')),'人数分の異なる通常座席を指定してください')}
    need(typeof raw.wait==='boolean'&&[1,2,3].includes(raw.poll_attempts),'待機・再確認設定が不正です');
    need(typeof raw.sale_at==='string','特別販売日時が不正です');
    const sale=saleTime(raw.day,raw.plan,raw.sale_at);
    if(raw.preferred)need(sale<Date.parse(raw.day+'T'+raw.preferred+':00+09:00'),'販売日時が上映開始以降です');
    return {schema:raw.schema,theater:raw.theater,day:raw.day,title:raw.title,preferred:raw.preferred,screen:raw.screen,kinds:[...raw.kinds],preference:raw.preference,seatText:raw.seatText,plan:raw.plan,sale_at:raw.sale_at,wait:raw.wait,poll_attempts:raw.poll_attempts};
  }
  function toRequest(raw,theaters){const d=validateDraft(raw,theaters);need(d.preferred,'上映時刻が未定です。保存後、公式発表を確認して入力してください');const tickets=Object.create(null);d.kinds.forEach(k=>tickets[k]=(tickets[k]||0)+1);return {theater:d.theater,day:d.day,title:d.title,preferred:d.preferred,window:[d.preferred,d.preferred],screen:d.screen||null,selection_id:null,count:d.kinds.length,tickets,preference:d.preference,exact:d.preference==='exact'?d.seatText.split(/[,、，]/).map(s=>s.trim()):[],max_yen:5000,version:'指定なし',format:'指定なし',event_limit:6,mode:'CONFIRM',split:false,plan:d.plan,wait:d.wait,sale_at:d.sale_at||null,poll_attempts:d.poll_attempts};}
  function saleLabel(ms){return new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms)+' JST';}
  root.VitPreregistration={saleTime,validateDraft,toRequest,saleLabel};
  if(typeof module!=='undefined')module.exports=root.VitPreregistration;
})(globalThis);
