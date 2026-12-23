// Regenerate after changing the parish, address, phone or help phrases.
const fs=require('node:fs'),path=require('node:path');
const dir=fs.existsSync(path.join(__dirname,'index.html'))?__dirname:path.join(__dirname,'dist');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const config=JSON.parse(read('config.json'));
const manifest=JSON.parse(read(config.manifest));
const home=manifest.features.find(f=>f.id===manifest.referenceId).properties;
const cases=JSON.parse(read('index.html').match(/const helpCases=(\[[\s\S]*?\n\]);/)[1]);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const phone=(home.phone||'').replace(/[^0-9+]/g,'').replace(/^0/,'+82');
const html=`<!doctype html>
<html lang="en" data-guide-card="1"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#006858"><title>${esc(config.name)} · Essential guide</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:620px;padding:20px 16px 44px;background:#f5faf8;color:#173631;font:16px/1.48 system-ui,sans-serif}
header,nav{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{font-weight:750;font-size:21px}header a{font-size:14px}a{color:#006858;font-weight:650}
h1{font-size:18px;margin:22px 0 10px}p{margin:8px 0;color:#536d68;font-size:14px}
article,details{border:1px solid #d8e7e2;background:white;border-radius:16px;margin:9px 0;padding:14px}
nav a{background:#ffebee;color:#9d2036;border-radius:14px;padding:12px 4px;flex:1;text-align:center;text-decoration:none}
summary{cursor:pointer;font-weight:650}summary span{color:#536d68;font-size:14px}
strong{display:block;font-size:clamp(23px,6vw,34px);line-height:1.4;word-break:keep-all;margin:6px 0}
details strong{font-size:clamp(28px,8vw,42px);margin-top:18px;color:#006858}
#taxiOffline{display:none;position:fixed;inset:0;overflow:auto;margin:0;width:100%;max-width:none;height:100%;max-height:none;border-radius:0;background:#fffcf3;padding:calc(16px + env(safe-area-inset-top)) 6vw calc(24px + env(safe-area-inset-bottom));overflow:auto}
#taxiOffline:target{display:flex;flex-direction:column}
#taxiClose,#taxiOffline a{align-self:flex-start;background:#fff0bb;color:#493607;border-radius:24px;padding:12px 18px;font-size:16px;font-weight:700}
.taxiText{margin:auto;width:min(100%,820px);padding:28px 0;word-break:keep-all;overflow-wrap:anywhere;line-height:1.35;color:#182e39}
.taxiText div{font-size:clamp(21px,5.5vw,38px);font-weight:600}
.taxiText h2{font-size:clamp(38px,10vw,76px);letter-spacing:-.04em;margin:26px 0 16px;border-top:6px solid #ffc737;padding-top:22px}
.taxiText p{font-size:clamp(26px,7vw,52px);font-weight:600;line-height:1.45;margin:0}
</style>
<header>${esc(config.name)}<a href="./">Map · 지도 다시 열기</a></header>
<p>Saved essentials · 저장된 필수 정보<br>Maps require internet. Calls require phone service.<br>지도는 인터넷, 전화는 통화 연결이 필요해요.</p>
<nav><a href="tel:119">119 · Ambulance<br>구급 · 화재</a><a href="tel:112">112 · Police<br>경찰</a></nav>
<h1>Back to church · 성당으로</h1>
<article id="church">${esc(home.name.en)}<strong lang="ko">${esc(home.name.ko)}<br>${esc(home.address.ko)}</strong>
<p>${esc(home.address.en)}</p>${phone?'<a href="tel:'+phone+'">'+esc(home.phone)+'</a>':''}<p><a href="#taxiOffline">Show taxi driver · 택시 기사님께 보여주기</a></p></article>
<section id="taxiOffline"><a href="#church">← Back · 돌아가기</a><div class="taxiText" lang="ko"><div>기사님, 이곳으로 가 주세요.</div><h2>${esc(home.name.ko)}</h2><p>${esc(home.address.ko)}</p></div></section>
<h1>Help Me · 도움 요청</h1>
<p>Tap a situation and show the Korean message.</p>
${cases.map(([en,ko,msg,translation])=>'<details name="help"><summary>'+esc(en)+' <span lang="ko">'+esc(ko)+'</span></summary><strong lang="ko">'+esc(msg)+'</strong><p>'+esc(translation)+'</p></details>').join('\n')}
<!-- end-guide-card -->
</html>
`;
if(process.argv.includes('--check')){
 if(read('offline.html')!==html)throw Error('Run node build_offline.cjs');
}else fs.writeFileSync(path.join(dir,'offline.html'),html);
