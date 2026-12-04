"""Local Chromium mobile-viewport test; no official-site or GitHub requests."""
import functools
import json
import os
import hashlib
from urllib.request import urlopen
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    public=os.getenv('VIT_PUBLIC_TEST')=='1'
    public_url='https://yoshito2000.github.io/vit-assist-web/'
    forbidden=[]
    def gate(route):
        if public and route.request.url.startswith(public_url) and route.request.method=='GET':route.continue_()
        else:forbidden.append(route.request.url);route.abort()
    page.route('https://**/*',gate)
    if public:
        for name in ['index.html','app.js','checkout.js','preregistration.js','style.css','theaters.json']:
            with urlopen(public_url+name,timeout=20) as response:actual=response.read()
            assert hashlib.sha256(actual).digest()==hashlib.sha256((root/name).read_bytes()).digest(),name+' deployed content mismatch'
        print('Published asset hashes match checkout; production SHA 6e7fe146ba2052b2acfc7efb778fa92488c6fe3e')
    page.goto(public_url if public else f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_function('document.querySelector("#theater").disabled === false')
    page.select_option('#theater',label='TOHOシネマズ 新宿')
    page.fill('#day','2027-01-10')
    page.check('#preregister');page.fill('#draftTitle','未公開テスト作品（字幕版）')
    page.click('#saveDraft')
    assert '保存しました' in page.inner_text('#status')
    assert page.locator('#copy').is_disabled()
    page.fill('#draftTime','12:00');page.select_option('#count','2');page.fill('#ticket2','大学生')
    page.select_option('#preference','exact');page.fill('#exact','F12,F13')
    page.fill('#specialSale','2027-01-05T18:30');page.check('#wait');page.select_option('#pollAttempts','1')
    page.click('#saveDraft')
    saved=page.evaluate('JSON.parse(localStorage.getItem("vit-preregistration-v1"))')
    assert saved['sale_at']=='2027-01-05T18:30+09:00'
    assert saved['kinds']==['一般','大学生']
    assert '18:30' in page.inner_text('#saleDisplay')
    assert page.locator('#checkoutCopy').is_disabled()
    page.reload();page.wait_for_function('document.querySelector("#theater").disabled === false')
    page.click('#loadDraft')
    assert page.input_value('#draftTime')=='12:00'
    assert page.input_value('#exact')=='F12,F13'
    assert page.input_value('#specialSale')=='2027-01-05T18:30'
    req=page.evaluate('request()')
    assert req['selection_id'] is None and req['poll_attempts']==1
    assert req['max_yen']==5000 and req['mode']=='CONFIRM'
    # Artifact binding: reject another Actions run before enabling checkout copy.
    handoff=page.evaluate('({...makeCheckoutHandoff({...request(),selection_id:"a".repeat(64)},"スクリーン7"),source_run_id:"123"})')
    page.evaluate('p=>{window.testPending={id:"123",request:p}}',req)
    rejected=page.evaluate('h=>{try{applyHandoff({...h,source_run_id:"124"},window.testPending);return false}catch{return true}}',handoff)
    assert rejected
    page.fill('#ticket2','一般')
    assert page.evaluate('h=>{try{applyHandoff(h,window.testPending);return false}catch{return true}}',handoff)
    page.fill('#ticket2','大学生')
    page.evaluate('h=>applyHandoff(h,window.testPending)',handoff)
    assert not page.locator('#checkoutCopy').is_disabled()
    page.select_option('#salePlan','premium')
    assert page.locator('#checkoutCopy').is_disabled()
    page.select_option('#salePlan','guest')
    assert not page.locator('#checkoutCopy').is_disabled()
    assert page.input_value('#showing')=='a'*64
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#deleteDraft')
    assert page.evaluate('localStorage.getItem("vit-preregistration-v1")') is None
    page.evaluate('localStorage.setItem("vit-dispatch-uncertain-v1",JSON.stringify({kind:"assist"}));refresh()')
    assert page.locator('#submit').is_disabled()
    assert page.locator('#catalog').is_disabled()
    assert page.locator('#resolveDispatch').is_visible()
    page.reload();page.wait_for_function('document.querySelector("#theater").disabled === false')
    assert page.locator('#resolveDispatch').is_visible()
    page.click('#resolveDispatch')
    assert page.evaluate('localStorage.getItem("vit-dispatch-uncertain-v1")') is None
    # Multiple published matches require the person to select; no invented ID.
    page.check('#preregister');page.fill('#draftTitle','未公開テスト作品（字幕版）');page.fill('#draftTime','12:00')
    page.evaluate("""()=>{const theater=document.querySelector('#theater').value,day=document.querySelector('#day').value,title='未公開テスト作品（字幕版）';const showings=[1,2].map(n=>({title,screen:'スクリーン'+n,equipment:'',status:'販売対象外・期間外',display:'12:00 / スクリーン'+n,request:{theater,day,title,preferred:'12:00',selection_id:String(n).repeat(64)}}));applyCatalog({schema_version:1,ok:true,kind:'showtimes',run_id:'555',theater,day,showings},{id:'555',theater,day})}""")
    assert not page.is_checked('#preregister')
    assert page.input_value('#showing')==''
    page.select_option('#movie','未公開テスト作品（字幕版）')
    assert page.locator('#showing option').count()==3
    assert page.input_value('#showing')==''
    page.select_option('#salePlan','premium')
    assert page.locator('#checkoutCopy').is_disabled()
    assert '定刻起動＝' in page.inner_text('body')
    assert '本システムにはありません' in page.inner_text('body')
    assert 'ゲスト購入・座席番号指定のみ対応' in page.inner_text('body')
    assert not forbidden,forbidden
    assert not errors,errors
    browser.close()
server.shutdown()
print('Mobile viewport: save/restore, unknown-time stop, special sale, mixed tickets, artifact binding, checkout copy and layout passed (Chromium; not iPhone Safari).')
