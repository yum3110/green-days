const STORAGE_KEY = "green-days-plants-v1";
const $ = (id) => document.getElementById(id);
let plants = loadPlants();
let weather = null;

function loadPlants(){ try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []} }
function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(plants)); render(); }
function dateLabel(value){ if(!value)return "まだ記録なし"; return new Date(value).toLocaleDateString("ja-JP",{year:"numeric",month:"short",day:"numeric"}); }
function daysSince(value){ if(!value)return null; return Math.floor((Date.now()-new Date(value).getTime())/86400000); }
function emoji(kind){return kind==="ガジュマル"?"🌳":"🌵"}
function adviceFor(p){
  const days=daysSince(p.lastWatered);
  const cold=weather && weather.min<8;
  if(p.kind==="ガジュマル"){
    if(cold) return ["寒さに注意","夜に冷え込む予報。土がしっかり乾いているか確認し、冷たい状態での水やりは避けよう。"];
    if(days===null) return ["まず土をチェック","土の表面だけでなく、指や竹串で中の乾き具合も確認。乾いていたら鉢底から流れるまで水を。"];
    if(days<5) return ["まだ様子見","水やりから日が浅いよ。土の中が乾いているか確認してから判断しよう。"];
    return ["土の乾き具合を確認","水やり候補の日数になってきたよ。土の中まで乾いていたら、暖かい時間帯にたっぷり水を。"];
  }
  if(cold) return ["冬の休眠・低温に注意","冷え込む予報。土が完全に乾いていても、低温時は急いで水をあげず、暖かい日を選ぼう。"];
  if(days===null) return ["まず土をチェック","サボテンは乾燥気味が基本。土の中まで完全に乾いているか確認してね。"];
  if(days<14) return ["まだ水やり不要の可能性","水やりから日が浅いよ。土の中まで完全に乾いているかを確認しよう。"];
  return ["乾燥状態を確認","水やりを検討する時期。土の中まで完全に乾いている場合に、成長期なら水やりを検討してね。"];
}
function render(){
  $("plantCount").textContent=`${plants.length} plants`;
  $("emptyState").style.display=plants.length?"none":"block";
  $("plantList").innerHTML=plants.map(p=>{
    const [title,body]=adviceFor(p);
    return `<article class="plant-card"><div class="plant-top"><div class="plant-emoji">${emoji(p.kind)}</div><div class="plant-info"><h3>${escapeHtml(p.name||p.kind)}</h3><p>${escapeHtml(p.kind)} · ${escapeHtml(p.pot)}鉢</p></div><button class="more" data-detail="${p.id}" aria-label="詳細">···</button></div><div class="advice"><b>${title}</b>${body}</div><div class="plant-actions"><button class="small-button green" data-water="${p.id}">💧 水やりを記録</button><button class="small-button" data-detail="${p.id}">履歴・設定</button></div></article>`;
  }).join("");
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("plantForm").addEventListener("submit",e=>{
  e.preventDefault();
  plants.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),kind:$("plantKind").value,pot:$("potType").value,place:$("placeType").value,createdAt:new Date().toISOString(),lastWatered:null,history:[]});
  save(); e.target.reset();
});
$("plantList").addEventListener("click",e=>{
  const water=e.target.closest("[data-water]"); const detail=e.target.closest("[data-detail]");
  if(water){const p=plants.find(x=>x.id===water.dataset.water);const now=new Date().toISOString();p.lastWatered=now;p.history.unshift(now);save();}
  if(detail)openDetails(detail.dataset.detail);
});
function openDetails(id){
  const p=plants.find(x=>x.id===id);if(!p)return;
  $("dialogBody").innerHTML=`<h2>${emoji(p.kind)} ${escapeHtml(p.name||p.kind)}</h2><p class="log">種類：${escapeHtml(p.kind)}<br>鉢：${escapeHtml(p.pot)}<br>場所：${escapeHtml(p.place)}<br>最終水やり：${dateLabel(p.lastWatered)}<br><br>水やり履歴：${p.history.length?p.history.map(dateLabel).join("<br>"):"まだありません"}</p><button class="small-button" id="renamePlant">名前をつける</button><button class="small-button danger" id="deletePlant">この植物を削除</button>`;
  $("plantDialog").showModal();
  $("renamePlant").onclick=()=>{const n=prompt("植物の名前（例：まるちゃん）",p.name||p.kind);if(n!==null){p.name=n.trim();save();$("plantDialog").close();}};
  $("deletePlant").onclick=()=>{if(confirm("この植物を削除する？")){plants=plants.filter(x=>x.id!==id);save();$("plantDialog").close();}};
}
async function loadWeather(){
  $("weatherSummary").textContent="天気を取得しています…";
  try{
    const url="https://api.open-meteo.com/v1/forecast?latitude=35.6762&longitude=139.6503&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code&daily=temperature_2m_min,temperature_2m_max,precipitation_sum&timezone=Asia%2FTokyo&forecast_days=3";
    const r=await fetch(url);if(!r.ok)throw new Error("weather");const d=await r.json();weather={min:d.daily.temperature_2m_min[0],max:d.daily.temperature_2m_max[0],rain:d.daily.precipitation_sum[0]};
    const c=d.current;const code=c.weather_code;
    const label=code===0?"快晴":([1,2,3].includes(code)?"晴れ・くもり":([45,48].includes(code)?"霧":([51,53,55,61,63,65,80,81,82].includes(code)?"雨":"天気情報")));
    $("weatherContent").innerHTML=`<div class="weather-temp">${Math.round(c.temperature_2m)}°</div><div><strong>${label} · 湿度 ${c.relative_humidity_2m}%</strong><p class="muted">体感 ${Math.round(c.apparent_temperature)}°C</p></div>`;
    $("weatherDetails").textContent=`今日の予想 ${Math.round(weather.min)}〜${Math.round(weather.max)}°C · 降水量 ${weather.rain}mm`;
    $("weatherSummary").textContent=label;render();
  }catch(e){$("weatherSummary").textContent="天気を取得できませんでした";$("weatherDetails").textContent="通信環境を確認して、もう一度更新してね。";}
}
$("refreshWeather").addEventListener("click",loadWeather);
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
render();loadWeather();
