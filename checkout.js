function canonicalTicket(value){
  if(typeof value!=="string")throw Error("券種が不正です");
  const s=value.normalize("NFKC").trim().replace(/\s+/g,"");
  const aliases={"一般":"一般","大学生":"大学・専門","専門学生":"大学・専門","大学・専門":"大学・専門","高校生":"高校生","18才以上の高校生":"18才以上の高校生","障がい者割引(高校生R18)":"障がい者割引(高校生R18)","中学生":"中学・小学","小学生":"中学・小学","中学・小学":"中学・小学","幼児":"幼児(3才以上)","幼児(3才以上)":"幼児(3才以上)","シニア":"シニア(60才以上)","シニア(60才以上)":"シニア(60才以上)","障がい者割引(一般・大専)":"障がい者割引(一般・大専)","障がい者割引(高校生以下)":"障がい者割引(高校生以下)"};
  if(!Object.hasOwn(aliases,s))throw Error("未対応の券種です。公式画面で確認してください");
  return aliases[s];
}

function canonicalSeat(value){
  const m=typeof value==="string"&&value.normalize("NFKC").trim().toUpperCase().match(/^([A-Z]{1,3})-?([1-9]\d{0,2})$/);
  if(!m||m[1]==="HC")throw Error("通常座席番号を確認してください");
  return m[1]+"-"+m[2];
}

function makeCheckoutHandoff(request,screen){
  const need=(v,m)=>{if(!v)throw Error(m)};
  const label=(s,max=160)=>typeof s==="string"&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
  need(request&&label(request.theater)&&request.theater.startsWith("TOHOシネマズ")&&label(request.title)&&request.title!=="*","劇場・作品を確認してください");
  need(label(screen,80)&&/スクリーン\s*\d+$/.test(screen.normalize("NFKC")),"スクリーンを確認してください");
  need(typeof request.day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(request.day),"鑑賞日が不正です");
  const d=new Date(request.day+"T00:00:00Z");need(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===request.day,"鑑賞日が不正です");
  need(typeof request.preferred==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(request.preferred),"上映時刻が不正です");
  need(typeof request.selection_id==="string"&&/^[0-9a-f]{64}$/.test(request.selection_id),"上映候補を取得し直してください");
  need([1,2].includes(request.count)&&request.max_yen===5000&&request.split===false&&request.plan==="guest","人数・上限・購入条件を確認してください");
  need(["exact","center","front","back","aisle","any"].includes(request.preference)&&Array.isArray(request.exact),"座席条件が不正です");
  const exact=request.exact.map(canonicalSeat);
  need(request.preference==="exact"?exact.length===request.count&&new Set(exact).size===exact.length:exact.length===0,"指定席と人数が一致しません");
  need(request.tickets&&typeof request.tickets==="object"&&!Array.isArray(request.tickets),"券種が不正です");
  const tickets={};
  for(const [k,v] of Object.entries(request.tickets)){
    need(Number.isInteger(v)&&v>0&&v<=2,"券種枚数が不正です");
    const key=canonicalTicket(k);tickets[key]=(tickets[key]||0)+v;
  }
  need(Object.values(tickets).reduce((a,b)=>a+b,0)===request.count,"券種と人数が一致しません");
  return {schema:"vit-checkout-v1",theater:request.theater,title:request.title,day:request.day,preferred:request.preferred,screen,selection_id:request.selection_id,count:request.count,tickets,preference:request.preference,exact,max_yen:5000,split:false,plan:"guest"};
}
