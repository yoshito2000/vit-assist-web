/* Local planning only. No credentials, purchase sessions or automatic dispatch. */
(function(root){
  'use strict';
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160&&!/[\x00-\x1f\x7f]/.test(s);
  function date(day){need(/^\d{4}-\d{2}-\d{2}$/.test(day||''),'鑑賞日を指定してください');const d=new Date(day+'T00:00:00Z');need(Number.isFinite(+d)&&d.toISOString().slice(0,10)===day,'鑑賞日が不正です');return d}
  function saleTime(day,plan='guest',special='',eligible=null,rule=null){
    const d=date(day);need(['guest','light','standard','premium'].includes(plan),'会員プランが不正です');
    if(special){
      need(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(special),'特別販売日時にはタイムゾーンが必要です');
      date(special.slice(0,10));const n=Date.parse(special);need(Number.isFinite(n),'特別販売日時が不正です');return n;
    }
    const early=['standard','premium'].includes(plan)&&eligible===true&&rule!=='ordinary';d.setUTCDate(d.getUTCDate()-(early?3:2));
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
    const metadata=saleMetadata(raw);
    const sale=saleTime(raw.day,raw.plan,raw.sale_at,metadata.member_early_eligible,metadata.sale_rule);
    const window=raw.window??(raw.preferred?[raw.preferred,raw.preferred]:null);
    need(window===null||Array.isArray(window)&&window.length===2&&window.every(t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))&&window[0]<=window[1]&&(!raw.preferred||window[0]<=raw.preferred&&raw.preferred<=window[1]),'希望時間帯が不正です');
    const version=raw.version??'指定なし',format=raw.format??'指定なし';need(text(version)&&text(format),'上映形式の条件が不正です');
    if(raw.preferred)need(sale<Date.parse(raw.day+'T'+raw.preferred+':00+09:00'),'販売日時が上映開始以降です');
    return {...metadata,window,version,format,schema:raw.schema,theater:raw.theater,day:raw.day,title:raw.title,preferred:raw.preferred,screen:raw.screen,kinds:[...raw.kinds],preference:raw.preference,seatText:raw.seatText,plan:raw.plan,sale_at:raw.sale_at,wait:raw.wait,poll_attempts:raw.poll_attempts};
  }
  function toRequest(raw,theaters){const d=validateDraft(raw,theaters);need(d.preferred,'上映時刻が未定です。保存後、公式発表を確認して入力してください');const tickets=Object.create(null);d.kinds.forEach(k=>tickets[k]=(tickets[k]||0)+1);return {theater:d.theater,day:d.day,title:d.title,preferred:d.preferred,window:d.window||[d.preferred,d.preferred],screen:d.screen||null,selection_id:null,count:d.kinds.length,tickets,preference:d.preference,exact:d.preference==='exact'?d.seatText.split(/[,、，]/).map(s=>s.trim()):[],max_yen:5000,version:d.version,format:d.format,event_limit:6,mode:'CONFIRM',split:false,plan:d.plan,wait:d.wait,sale_at:d.sale_at||null,poll_attempts:d.poll_attempts,...saleMetadata(d)};}

  function saleMetadata(raw){
    const m={sale_rule:raw.sale_rule??null,sale_source_url:raw.sale_source_url||null,sale_verified_at:raw.sale_verified_at||null,member_early_eligible:raw.member_early_eligible??null,sales_channel:raw.sales_channel??'vit'};
    need([null,'ordinary','member_early','special','unknown'].includes(m.sale_rule),'販売規則が不正です');
    need(['vit','external','lottery','unknown'].includes(m.sales_channel),'販売経路が不正です');
    need([null,true,false].includes(m.member_early_eligible),'先行対象の確認状態が不正です');
    need(Boolean(m.sale_source_url)===Boolean(m.sale_verified_at),'根拠URLと本人確認日時は両方必要です');
    if(m.sale_source_url){let u;try{u=new URL(m.sale_source_url)}catch{throw Error('根拠URLが不正です')};need(u.protocol==='https:'&&['www.tohotheater.jp','help.tohotheater.jp','toho-one-faq.toho.co.jp'].includes(u.hostname)&&!u.username&&!u.password&&(!u.port||u.port==='443'),'TOHO公式の根拠URLが必要です');need(typeof m.sale_verified_at==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/.test(m.sale_verified_at)&&Number.isFinite(Date.parse(m.sale_verified_at)),'本人確認日時にタイムゾーンが必要です')}
    if(m.sale_rule==='special')need(raw.sale_at,'特別販売日時を入力してください');
    if(m.sale_rule==='member_early')need(['standard','premium'].includes(raw.plan)&&m.member_early_eligible===true,'当該興行の先行対象を確認してください');
    if(raw.sale_at)need([null,'special','unknown'].includes(m.sale_rule),'特別日時と販売規則が矛盾しています');
    return m;
  }
  function executionReady(c,now=Date.now()){
    const m=saleMetadata(c);need(m.sales_channel==='vit','外部・抽選・不明経路はvitで実行できません');need(m.sale_rule!=='unknown','販売条件が未確定です');
    const early=['standard','premium'].includes(c.plan)&&m.member_early_eligible===true&&m.sale_rule!=='ordinary';
    if(c.sale_at||early)need(m.sale_source_url&&m.sale_verified_at,'当該興行の公式告知を本人が確認し、根拠URLと確認日時を登録してください');
    if(m.sale_verified_at)need(Date.parse(m.sale_verified_at)<=now,'確認日時が未来です');
    need(c.poll_attempts===1,'反復アクセスは許諾未確認のため無効です');
    return true;
  }

  function saleLabel(ms){return new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms)+' JST';}
  root.VitPreregistration={saleTime,validateDraft,toRequest,saleLabel,saleMetadata,executionReady};
  if(typeof module!=='undefined')module.exports=root.VitPreregistration;
})(globalThis);
