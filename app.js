function makeReviewHandoff(request,screen){
  const h=makeCheckoutHandoff(request,screen);
  if(h.preference!=="exact")throw Error("購入照合は座席番号指定のみ対応しています");
  if(/^0{64}$/.test(h.selection_id))throw Error("テスト用上映IDは使用できません");
  return h;
}
function makeRequest(row,theater,day,kinds,pref,seatText,mode,wait) {
  if(!row || !row.request || row.request.theater!==theater || row.request.day!==day || row.request.title!==row.title || !/^[0-9a-f]{64}$/.test(row.request.selection_id) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.request.preferred)) throw Error("上映候補を取得し直してください");
  if(!Array.isArray(kinds)||kinds.length<1||kinds.length>2||kinds.some(k=>typeof k!=="string"||!k.trim()||k!==k.trim()||k.length>80||/[\x00-\x1f\x7f]/.test(k))) throw Error("券種を人数分入力してください");
  if(!["center","exact","front","back","aisle","any"].includes(pref)||!["CHECK","CONFIRM"].includes(mode)) throw Error("選択条件が不正です");
  const exact=pref==="exact"?seatText.split(/[,、，]/).map(s=>s.trim()):[];
  if(pref==="exact"&&(exact.length!==kinds.length||new Set(exact).size!==exact.length||exact.some(s=>!s||s.length>30||!/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)?$/.test(s)))) throw Error("人数分の異なる座席番号を入力してください（例 E-6,E-7）");
  const tickets=Object.create(null);
  for(const k of kinds) tickets[k]=(tickets[k]||0)+1;
  return {theater,day,title:row.title,preferred:row.request.preferred,window:[row.request.preferred,row.request.preferred],selection_id:row.request.selection_id,count:kinds.length,tickets,preference:pref,exact,max_yen:5000,version:"指定なし",format:"指定なし",event_limit:6,mode,split:false,plan:"guest",wait:mode==="CONFIRM"&&wait===true,sale_at:null};
}
function validateCatalog(data,pending) {
  if(!pending||data?.schema_version!==1||data.ok!==true||data.kind!=="showtimes"||String(data.run_id)!==String(pending.id)||data.theater!==pending.theater||data.day!==pending.day||!Array.isArray(data.showings)||data.showings.length===0||data.showings.length>5000) throw Error("候補データと実行ID・劇場・日付が一致しません");
  const ids=new Set();
  for(const row of data.showings){
    if(typeof row?.title!=="string"||!row.title||row.title.length>160||typeof row.display!=="string"||row.display.length>500||typeof row.screen!=="string"||typeof row.status!=="string"||ids.has(row.request?.selection_id))throw Error("上映候補の形式が不正です");
    makeRequest(row,pending.theater,pending.day,["一般"],"center","","CHECK",false);
    ids.add(row.request.selection_id);
  }
  return data.showings;
}

"use strict";
const REPO="yoshito2000/vit-assist", API="https://api.github.com/repos/"+REPO, GH="https://github.com/"+REPO;
const $=id=>document.getElementById(id);
let token="", theaters={}, rows=[], pending=null, busy=false, ready=false, confirmSent=false;
const controls=["preregister","draftTitle","draftTime","draftScreen","salePlan","specialSale","pollAttempts","saveDraft","loadDraft","deleteDraft","resolveDispatch","saleRule","saleSource","saleVerified","memberEligible","salesChannel","windowStart","windowEnd","draftVersion","draftFormat","connect","disconnect","token","theater","day","catalog","movie","showing","count","ticket1","ticket2","preference","exact","mode","wait","approve","submit","copy","checkoutCopy","resume","import"];
function status(message,state=""){ $("status").textContent=message; $("status").dataset.state=state; }
function jstDate(offset=0){const d=new Date(Date.now()+offset*86400000);return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(d)}
function opt(label,value){const o=document.createElement("option");o.textContent=label;o.value=value;return o}
function fill(id,placeholder,options){const e=$(id);e.replaceChildren(opt(placeholder,""));for(const [label,value] of options)e.append(opt(label,value));}
function selected(){return rows.find(r=>r.request.selection_id===$("showing").value)}
function draft(){if(Boolean($("windowStart").value)!==Boolean($("windowEnd").value))throw Error("希望時間帯は開始と終了を両方入力してください");const r=selected();return VitPreregistration.validateDraft({schema:"vit-preregistration-v1",window:$("windowStart").value&&$("windowEnd").value?[$("windowStart").value,$("windowEnd").value]:null,version:$("draftVersion").value,format:$("draftFormat").value,sale_rule:$("saleRule").value||null,sale_source_url:$("saleSource").value||null,sale_verified_at:$("saleVerified").value?$("saleVerified").value+"+09:00":null,member_early_eligible:$("memberEligible").value==="unknown"?null:$("memberEligible").value==="true",sales_channel:$("salesChannel").value,theater:$("theater").value,day:$("day").value,title:$("preregister").checked?$("draftTitle").value:r?.title,preferred:$("preregister").checked?$("draftTime").value:r?.request.preferred,screen:$("preregister").checked?$("draftScreen").value:r?.screen,kinds:[$("ticket1").value,...($("count").value==="2"?[$("ticket2").value]:[])],preference:$("preference").value,seatText:$("exact").value,plan:$("salePlan").value,sale_at:$("specialSale").value?$("specialSale").value+"+09:00":"",wait:$("wait").checked,poll_attempts:Number($("pollAttempts").value)},theaters)}
function request(){
 if($("preregister").checked)return VitPreregistration.toRequest(draft(),theaters);
 const r=makeRequest(selected(),$("theater").value,$("day").value,[$("ticket1").value,...($("count").value==="2"?[$("ticket2").value]:[])],$("preference").value,$("exact").value,$("mode").value,$("wait").checked);
 const d=draft();return {...r,plan:d.plan,sale_at:d.sale_at||null,poll_attempts:d.poll_attempts,version:d.version,format:d.format,...VitPreregistration.saleMetadata(d)};
}
function refresh(){
  $("draftfields").hidden=!$("preregister").checked;
  $("selection").hidden=$("preregister").checked;
  if($("preregister").checked)$("mode").value="CONFIRM";
  try{$("saleDisplay").textContent="販売開始："+VitPreregistration.saleLabel(VitPreregistration.saleTime($("day").value,$("salePlan").value,$("specialSale").value?$("specialSale").value+"+09:00":"",$("memberEligible").value==="true",$("saleRule").value||null))+( $("saleSource").value&&$("saleVerified").value?" ／本人の公式告知確認記録あり（システム未検証）":$("specialSale").value?" ／未確認の入力日時":" ／一般規則から計算・当該興行は未確認")}catch(e){$("saleDisplay").textContent=e.message}
  $("second").hidden=$("count").value!=="2";
  $("exactwrap").hidden=$("preference").value!=="exact";
  $("waitwrap").hidden=$("mode").value!=="CONFIRM";
  let value=null;try{value=request();const r=selected();$("preview").textContent=[value.theater,value.day+" "+value.preferred+" / "+(value.screen||r?.screen||"スクリーン未指定"),value.title,Object.entries(value.tickets).map(([k,n])=>k+" "+n+"枚").join(" / "),$("preference").selectedOptions[0].textContent+(value.exact.length?"："+value.exact.join("、"):""),"上限 ¥5,000 / "+value.mode+(value.wait?" / 販売開始待機":""),"個別座席・料金は未確認"].join("\n")}catch(e){$("preview").textContent=e.message}
  for(const id of controls)$(id).disabled=busy;
  if(busy)return;
  $("mode").disabled=$("preregister").checked;
  $("connect").disabled=!!token;
  $("token").disabled=!!token;
  $("disconnect").disabled=!token;
  $("theater").disabled=!ready;
  const active=!!pending&&!pending.finished&&(pending.kind==="assist"||!pending.importable);
  const uncertain=!!localStorage.getItem("vit-dispatch-uncertain-v1");
  $("resolveDispatch").hidden=!uncertain;
  $("catalog").disabled=!token||!ready||!$("theater").value||!$("day").value||active||uncertain;
  $("movie").disabled=rows.length===0;
  $("showing").disabled=!$("movie").value||rows.length===0;
  $("submit").disabled=!token||!value||!$("approve").checked||confirmSent||active||uncertain||$("preregister").checked;
  $("copy").disabled=!value;
  $("checkoutCopy").disabled=true;
  if(value){try{makeReviewHandoff(value,selected()?.screen);$("checkoutCopy").disabled=false}catch{}}
  $("resume").disabled=!token||!pending||pending.finished;
  $("import").disabled=!(pending&&pending.importable);
}
function invalidate(){rows=[];fill("movie","候補取得後に選択",[]);fill("showing","作品を選択",[]);$("showdetail").textContent="個別座席・料金・購入可否は未確認です。";$("approve").checked=false;confirmSent=false;$("importwrap").hidden=true;if(pending?.kind==="catalog"&&pending.finished){pending=null;$("runlink").hidden=true}refresh()}
function clearApproval(){ $("approve").checked=false;confirmSent=false;refresh() }
function official(){const url=theaters[$("theater").value];$("official").hidden=!url;if(url)$("official").href=url}
async function api(path,options={}){
  if(!token)throw Error("GitHubに接続してください");
  if(!path.startsWith("/")||path.startsWith("//"))throw Error("不正なAPIパスです");
  const response=await fetch(API+path,{...options,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,"X-GitHub-Api-Version":"2026-03-10",...(options.body?{"Content-Type":"application/json"}:{})},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("GitHub API HTTP "+response.status+"。権限・有効期限・Actionsを確認してください。");
  return response;
}
async function withBusy(fn){if(busy)return;busy=true;refresh();try{await fn()}catch(e){status(e instanceof Error?e.message:"処理に失敗しました。","error")}finally{busy=false;refresh()}}
async function dispatch(workflow,inputs,kind){
  pending=null;$("runlink").href=GH+"/actions/workflows/"+workflow;$("runlink").hidden=false;
  const dispatchSentAt=new Date().toISOString();
  localStorage.setItem("vit-dispatch-uncertain-v1",JSON.stringify({kind,dispatchSentAt}));
  let res;try{res=await api("/actions/workflows/"+workflow+"/dispatches",{method:"POST",body:JSON.stringify({ref:"main",inputs})})}catch(e){throw Error("実行受付を確認できません。自動再送しません。Actions一覧で元の実行を確認してください。 "+e.message)}
  let result;try{result=await res.json()}catch{throw Error("実行IDを取得できません。再送せずActions一覧を確認してください。")}
  const id=String(result.workflow_run_id??"");if(!/^\d+$/.test(id))throw Error("実行IDがありません。再送せずActions一覧を確認してください。");
  pending={id,kind,dispatchSentAt,dispatchAcknowledgedAt:new Date().toISOString(),request:kind==="assist"?JSON.parse(inputs.request):null,theater:$("theater").value,day:$("day").value,mode:kind==="assist"?JSON.parse(inputs.request).mode:null,finished:false,importable:false};
  localStorage.setItem("vit-pending-v1",JSON.stringify(pending));
  localStorage.removeItem("vit-dispatch-uncertain-v1");
  $("runlink").href=GH+"/actions/runs/"+id;
  return pending;
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function watch(p){
  for(let i=0;i<30;i++){
    const run=await (await api("/actions/runs/"+p.id)).json();
    if(String(run.id)!==p.id)throw Error("実行IDが一致しません");
    p.actionsCreatedAt=run.created_at||null;p.workflowStartedAt=run.run_started_at||null;$("timingDisplay").textContent=["端末の送信："+p.dispatchSentAt,"端末の受付応答："+p.dispatchAcknowledgedAt,"Actions作成："+(p.actionsCreatedAt||"未取得"),"ワークフロー開始："+(p.workflowStartedAt||"未取得"),"待機終了・上映回発見：実行詳細の VIT_TIMING または timing アーティファクト参照"].join("\n");localStorage.setItem("vit-pending-v1",JSON.stringify(p));
    if(run.status==="completed"){
      if(run.conclusion!=="success"){p.finished=true;throw Error("Actions終了："+run.conclusion+"。実行詳細を確認してください。自動再実行しません。")}
      const jobs=await (await api("/actions/runs/"+p.id+"/jobs?per_page=100")).json();
      const expected=p.kind==="catalog"?["catalog"]:["inspect",p.mode==="CONFIRM"?"assist":"check"];
      if(!Array.isArray(jobs.jobs)||!expected.every(name=>jobs.jobs.some(j=>j.name===name&&j.conclusion==="success"))){p.finished=true;throw Error("必要なジョブの成功を確認できません。実行詳細を確認してください。")}
      if(p.kind==="catalog"){
        p.importable=true;$("importwrap").hidden=false;
        try{const data=await getArtifact(p);applyCatalog(data,p);p.finished=true;status("上映候補を取得しました。作品と上映回を選択してください。","ok")}
        catch{status("候補取得のActionsは成功しました。ブラウザでのZIP自動読込ができないため、実行詳細の catalog をダウンロードして下のファイル選択から読み込んでください。","error")}
      }else{
        if(p.mode==="CONFIRM"&&p.request?.plan==="guest"){
          p.importable=true;$("importwrap").hidden=false;
          try{applyHandoff(await getArtifact(p,"purchase-handoff","handoff.json"),p);p.importable=false;$("importwrap").hidden=true}
          catch{status("Actionsは成功しました。実行詳細の purchase-handoff をダウンロードし、ZIPまたはhandoff.jsonを下から読み込んでください。","error");return}
        }
        p.finished=true;status(p.request?.plan!=="guest"?"Actionsが成功しました。会員購入は自動照合の対象外です。LINEの公式劇場リンクから本人がログインし、対象回・席・券種・合計を確認してください。購入完了ではありません。":"Actionsが成功しました。LINE通知と公式サイトを確認してください。購入完了ではありません。","ok")
      }
      localStorage.setItem("vit-pending-v1",JSON.stringify(p));
      return;
    }
    status("実行ID "+p.id+"\nGitHub Actions："+run.status+"（完了待ち）");await delay(10000);
  }
  status("待機時間の上限に達しました。Actionsは継続している可能性があります。再送せず「同じ実行の状態を確認」を押してください。","error");
}
async function getArtifact(p,artifactName="catalog",fileName="catalog.json"){
  const result=await (await api("/actions/runs/"+p.id+"/artifacts?per_page=100")).json();
  const list=result.artifacts.filter(a=>a.name===artifactName&&!a.expired);
  if(list.length!==1||!/^\d+$/.test(String(list[0].id))||list[0].size_in_bytes>2000000)throw Error("候補ZIPが不正です");
  const response=await api("/actions/artifacts/"+list[0].id+"/zip");
  return readZip(await response.arrayBuffer(),fileName);
}
async function readZip(buffer,fileName="catalog.json"){
  const u=new Uint8Array(buffer), v=new DataView(buffer);
  if(u.length<22||u.length>2000000)throw Error("ZIPのサイズが不正です");
  let e=-1;for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--){if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===u.length){e=i;break}}
  if(e<0||v.getUint16(e+4,true)!==0||v.getUint16(e+6,true)!==0||v.getUint16(e+8,true)!==1||v.getUint16(e+10,true)!==1)throw Error("単一のcatalog.json ZIPが必要です");
  const c=v.getUint32(e+16,true);if(c+46>e||v.getUint32(c,true)!==0x02014b50)throw Error("ZIPディレクトリが不正です");
  const method=v.getUint16(c+10,true),flags=v.getUint16(c+8,true),size=v.getUint32(c+20,true),plain=v.getUint32(c+24,true),n=v.getUint16(c+28,true),off=v.getUint32(c+42,true);
  if(c+46+n>e||new TextDecoder().decode(u.slice(c+46,c+46+n))!==fileName||flags&1||plain>2000000||size>2000000||off+30>c||v.getUint32(off,true)!==0x04034b50)throw Error("ZIPの内容が不正です");
  const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
  if(start+size>c)throw Error("ZIPデータ範囲が不正です");
  let bytes=u.slice(start,start+size);
  if(method===8){
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const chunks=[];let length=0;try{for(;;){const x=await reader.read();if(x.done)break;length+=x.value.length;if(length>2000000||length>plain){await reader.cancel();throw Error("ZIP展開サイズ超過")}chunks.push(x.value)}}finally{reader.releaseLock()}
    bytes=new Uint8Array(length);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length}
  }else if(method!==0)throw Error("未対応のZIP形式です");
  if(bytes.length!==plain)throw Error("ZIPのサイズが一致しません");
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
function applyCatalog(data,p){
  if(p.theater!==$("theater").value||p.day!==$("day").value)throw Error("劇場・日付が変更されました");
  rows=validateCatalog(data,p);
  if($("preregister").checked){
    const d=draft(),norm=s=>s.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase();
    rows=rows.filter(r=>norm(r.title)===norm(d.title)&&(!d.window||d.window[0]<=r.request.preferred&&r.request.preferred<=d.window[1])&&[d.version,d.format].every(v=>v==="指定なし"||norm(r.title+" "+(r.equipment||"")).includes(norm(v))));
    if(!rows.length)throw Error("希望条件に一致する公式上映回が未掲載です。条件は保存したまま、公式発表を確認してください");
    $("preregister").checked=false;
  }
  fill("movie","作品を選択",[...new Set(rows.map(r=>r.title))].map(t=>[t,t]));fill("showing","上映回を選択",[]);$("approve").checked=false;confirmSent=false;$("importwrap").hidden=true;refresh();
}
$("connect").addEventListener("click",()=>withBusy(async()=>{
  const entered=$("token").value.trim();$("token").value="";
  if(!entered.startsWith("github_pat_"))throw Error("対象リポジトリ限定の Fine-grained PAT を使用してください。");
  token=entered;try{const r=await (await api("/actions/workflows/catalog.yml")).json();if(r.state!=="active")throw Error("候補取得ワークフローが無効です");$("connection").textContent="接続済み（候補取得ワークフローの読み取り確認）。実行権限は起動時に確認します。";status("接続しました。劇場と鑑賞日を指定してください。","ok")}catch(e){token="";$("connection").textContent="未接続";throw e}
}));
$("disconnect").addEventListener("click",()=>{token="";invalidate();$("connection").textContent="接続解除しました。";status("トークンを消去しました。既に開始したActionsは停止しません。");refresh()});
$("theater").addEventListener("change",()=>{invalidate();official()});$("day").addEventListener("change",invalidate);
$("catalog").addEventListener("click",()=>withBusy(async()=>{
  if(pending&&!pending.finished&&(pending.kind==="assist"||!pending.importable))throw Error("実行中です。同じ実行の状態を確認してください");
  const theater=$("theater").value,day=$("day").value;
  if(!theaters[theater]||day<jstDate()||day>jstDate(90))throw Error("劇場と今日から90日以内の日付を指定してください");
  invalidate();status("上映候補取得を受け付けています…");const p=await dispatch("catalog.yml",{theater,day},"catalog");await watch(p);
}));
$("movie").addEventListener("change",()=>{fill("showing","上映回を選択",rows.filter(r=>r.title===$("movie").value).map(r=>[r.display,r.request.selection_id]));$("showdetail").textContent="上映回を選択してください。";clearApproval()});
$("showing").addEventListener("change",()=>{const r=selected();$("showdetail").textContent=r?r.screen+" / "+r.status+"（取得時点）・個別座席と料金は未確認。":"上映回を選択してください。";clearApproval()});
for(const id of ["count","ticket1","ticket2","preference","exact","mode","wait","preregister","draftTitle","draftTime","draftScreen","salePlan","specialSale","pollAttempts","saleRule","saleSource","saleVerified","memberEligible","salesChannel","windowStart","windowEnd","draftVersion","draftFormat"])$(id).addEventListener("input",clearApproval);
$("approve").addEventListener("change",refresh);
$("submit").addEventListener("click",()=>withBusy(async()=>{
  if(pending&&!pending.finished&&(pending.kind==="assist"||!pending.importable))throw Error("実行中です。同じ実行の状態を確認してください");
  if(!$("approve").checked||confirmSent)throw Error("条件の確認が必要です");
  if($("preregister").checked)throw Error("先に上映候補を取得し、公式上映回を選択してください");
  const data=request();VitPreregistration.executionReady(data);if(new Date(data.day+"T"+data.preferred+":00+09:00").getTime()<=Date.now())throw Error("上映開始済みです。候補を取り直してください");
  if(data.wait&&VitPreregistration.saleTime(data.day,data.plan,data.sale_at||"",data.member_early_eligible,data.sale_rule)-Date.now()>600000)throw Error("販売開始まで10分以上あります。条件を保存し、開始5〜10分前に起動してください");
  confirmSent=true;$("approve").checked=false;
  status("購入支援を受け付けています…");
  const p=await dispatch("vit.yml",{request:JSON.stringify(data)},"assist");await watch(p);
}));
$("resume").addEventListener("click",()=>withBusy(async()=>{if(!pending||pending.finished)throw Error("確認対象の実行がありません");await watch(pending)}));
$("copy").addEventListener("click",()=>withBusy(async()=>{await navigator.clipboard.writeText(JSON.stringify(request(),null,2));status("条件JSONをコピーしました。トークンは含みません。","ok")}));
$("checkoutCopy").addEventListener("click",()=>withBusy(async()=>{const handoff=makeReviewHandoff(request(),selected().screen);if(new Date(handoff.day+"T"+handoff.preferred+":00+09:00").getTime()<=Date.now())throw Error("上映開始済みです。候補を取り直してください");await navigator.clipboard.writeText(JSON.stringify(handoff,null,2));status("購入照合用JSONをコピーしました。券種："+Object.entries(handoff.tickets).map(([k,n])=>k+" "+n+"枚").join(" / ")+"。トークンは含みません。公式画面で条件を確認してください。","ok")}));
$("import").addEventListener("change",()=>withBusy(async()=>{const file=$("import").files[0];$("import").value="";if(!file||file.size>2000000||!pending?.importable)throw Error("候補ファイルを確認してください");const data=file.name.toLowerCase().endsWith(".zip")?await readZip(await file.arrayBuffer(),pending.kind==="catalog"?"catalog.json":"handoff.json"):JSON.parse(await file.text());if(pending.kind==="catalog")applyCatalog(data,pending);else applyHandoff(data,pending);pending.finished=true;pending.importable=false;localStorage.setItem("vit-pending-v1",JSON.stringify(pending));$("importwrap").hidden=true;status("結果ファイルを読み込みました。","ok")}));
$("day").min=jstDate();$("day").max=jstDate(90);$("day").value=jstDate();
fetch("theaters.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  theaters=Object.fromEntries(Object.entries(data).filter(([k,v])=>typeof k==="string"&&typeof v==="string"&&/^https:\/\/hlo\.tohotheater\.jp\/net\/schedule\/\d+\/TNPI2000J01\.do$/.test(v)));
  fill("theater","映画館を選択",Object.keys(theaters).map(k=>[k,k]));if(theaters["TOHOシネマズ 川崎"])$("theater").value="TOHOシネマズ 川崎";ready=true;official();refresh();
}).catch(()=>status("劇場一覧の読み込みに失敗しました。再読み込みしてください。","error"));
refresh();

$("saveDraft").addEventListener("click",()=>withBusy(async()=>{localStorage.setItem("vit-preregistration-v1",JSON.stringify(draft()));status("条件を保存しました。販売開始前に読み込み、Actionsを起動してください。","ok")}));
$("loadDraft").addEventListener("click",()=>withBusy(async()=>{const d=VitPreregistration.validateDraft(JSON.parse(localStorage.getItem("vit-preregistration-v1")),theaters);invalidate();$("preregister").checked=true;$("theater").value=d.theater;$("day").value=d.day;$("draftTitle").value=d.title;$("draftTime").value=d.preferred;$("draftScreen").value=d.screen;$("count").value=String(d.kinds.length);$("ticket1").value=d.kinds[0];$("ticket2").value=d.kinds[1]||"一般";$("preference").value=d.preference;$("exact").value=d.seatText;$("salePlan").value=d.plan;$("specialSale").value=d.sale_at?new Date(Date.parse(d.sale_at)+9*3600000).toISOString().slice(0,16):"";$("wait").checked=d.wait;$("pollAttempts").value="1";$("saleRule").value=d.sale_rule||"";$("saleSource").value=d.sale_source_url||"";$("saleVerified").value=d.sale_verified_at?new Date(Date.parse(d.sale_verified_at)+9*3600000).toISOString().slice(0,16):"";$("memberEligible").value=d.member_early_eligible===null?"unknown":String(d.member_early_eligible);$("salesChannel").value=d.sales_channel;$("windowStart").value=d.window?.[0]||"";$("windowEnd").value=d.window?.[1]||"";$("draftVersion").value=d.version;$("draftFormat").value=d.format;official();status("条件を読み込みました。公式発表と販売日時を確認してください。","ok")}));
$("deleteDraft").addEventListener("click",()=>withBusy(async()=>{localStorage.removeItem("vit-preregistration-v1");status("保存した条件を削除しました。","ok")}));

function applyHandoff(h,p){
 const c=p.request;
 if(!c||h?.source_run_id!==p.id||h.schema!=="vit-checkout-v1")throw Error("購入条件と実行IDが一致しません");
 if(JSON.stringify(request())!==JSON.stringify(c))throw Error("画面条件が実行時から変更されています。保存した元条件を読み込んでください");
 const norm=s=>typeof s==="string"?s.normalize("NFKC").replace(/\s+/g,""):"";
 if(!["theater","title","day"].every(k=>norm(h[k])===norm(c[k]))||h.preferred!==c.preferred||c.screen&&norm(c.screen)!==norm(h.screen))throw Error("取得した上映回と事前条件が一致しません");
 const approved=makeCheckoutHandoff({...c,selection_id:h.selection_id},h.screen);
 const actual=makeCheckoutHandoff(h,h.screen);
 if(JSON.stringify(approved)!==JSON.stringify(actual))throw Error("購入条件が変更されています");
 if($("theater").value!==c.theater||$("day").value!==c.day)throw Error("画面の劇場・日付が変更されています");
 rows=[{title:c.title,screen:h.screen,status:"Actions照合時点",display:h.preferred+" / "+h.screen,request:{...c,selection_id:h.selection_id}}];
 $("preregister").checked=false;fill("movie","作品を選択",[[c.title,c.title]]);$("movie").value=c.title;
 fill("showing","上映回を選択",[[rows[0].display,h.selection_id]]);$("showing").value=h.selection_id;
 $("showdetail").textContent=h.screen+" / Actionsで上映回を照合。座席は未確保です。";
 refresh();
}

// Restore only an opaque run reference and purchase conditions; never a credential.
try {
 const saved=JSON.parse(localStorage.getItem("vit-pending-v1"));
 if(saved&&/^\d+$/.test(saved.id)&&["catalog","assist"].includes(saved.kind)&&typeof saved.theater==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(saved.day)&&saved.finished!==true){
   pending=saved;$("runlink").href=GH+"/actions/runs/"+saved.id;$("runlink").hidden=false;
   status("前の実行が残っています。GitHub接続後「同じ実行の状態を確認」を押してください。条件は「保存した条件を読み込む」で復元できます。");refresh();
 }
}catch{status("保存された実行情報を読み込めません。再送前にActions一覧を確認してください。","error")}

$("resolveDispatch").addEventListener("click",()=>{localStorage.removeItem("vit-dispatch-uncertain-v1");status("再送停止を解除しました。既存Actionsが動いている場合は新しく起動しないでください。");refresh()});
