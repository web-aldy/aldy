/* TGC INVESTMENT — Market Intelligence & Education */
"use strict";
const API="https://api.coingecko.com/api/v3";
const NEWS_FEED="https://news.google.com/rss/search?q=finance+OR+investment+OR+economy+OR+stock+market+OR+cryptocurrency+when:1d&hl=en-US&gl=US&ceid=US:en";
const NEWS_API="https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(NEWS_FEED);
const KEYS={watchlist:"tgc_investment_watchlist",currency:"tgc_investment_currency",autoRefresh:"tgc_investment_auto_refresh"};
let coins=[],globalData=null,watchlist=load(KEYS.watchlist,[]),currency=localStorage.getItem(KEYS.currency)||"idr";
let autoRefresh=localStorage.getItem(KEYS.autoRefresh)!=="false",currentPage="dashboard",searchQuery="",marketTimer=null,newsTimer=null,toastTimer=null,marketBusy=false,newsBusy=false,newsItems=[];
const $=id=>document.getElementById(id);
function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{showToast("Tidak dapat menyimpan data browser.")}}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function n(v){return Number(v)||0}
function money(v){if(v==null)return "N/A";return new Intl.NumberFormat(currency==="idr"?"id-ID":"en-US",{style:"currency",currency:currency.toUpperCase(),maximumFractionDigits:currency==="idr"?(Math.abs(v)<100?2:0):(Math.abs(v)<1?6:2)}).format(n(v))}
function compact(v){if(v==null)return "N/A";return new Intl.NumberFormat(currency==="idr"?"id-ID":"en-US",{style:"currency",currency:currency.toUpperCase(),notation:"compact",maximumFractionDigits:2}).format(n(v))}
function pct(v){return v==null?"N/A":(n(v)>0?"+":"")+n(v).toFixed(2)+"%"}
function cls(v){return n(v)>=0?"positive":"negative"}
function showToast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function navigate(page){
 const pages=["dashboard","markets","news","watchlist","learn","settings"];if(!pages.includes(page))return;
 currentPage=page;document.querySelectorAll(".page").forEach(x=>x.classList.remove("active"));
 $(page+"Page").classList.add("active");document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));
 const title=page==="markets"?"Markets":page==="news"?"News & Updates":page==="learn"?"Learn & Explore":page[0].toUpperCase()+page.slice(1);
 $("pageTitle").textContent=title;$("breadcrumb").textContent=title;$("sidebar").classList.remove("open");renderPage();
}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("menuToggle").addEventListener("click",()=>$("sidebar").classList.add("open"));
$("closeSidebar").addEventListener("click",()=>$("sidebar").classList.remove("open"));
function fmtNum(v){return new Intl.NumberFormat("id-ID",{maximumFractionDigits:6}).format(n(v))}
async function fetchMarket(){
 if(marketBusy)return;marketBusy=true;$("connectionText").textContent="Updating...";$("marketUpdated").textContent="Mengambil data pasar...";
 try{
  const q=new URLSearchParams({vs_currency:currency,order:"market_cap_desc",per_page:"100",page:"1",sparkline:"true",price_change_percentage:"1h,24h,7d"});
  const r=await fetch(`${API}/coins/markets?${q}`,{cache:"no-store"});if(!r.ok)throw Error("Market API "+r.status);
  const data=await r.json();if(!Array.isArray(data))throw Error("Invalid market response");coins=data;
  await fetchGlobal();$("connectionText").textContent="Connected";$("marketUpdated").textContent="Pembaruan terakhir: "+new Date().toLocaleString("id-ID");renderPage();
 }catch(e){console.warn(e);$("connectionText").textContent="Limited / Offline";$("marketUpdated").textContent="Data pasar belum dapat diperbarui. Coba lagi nanti.";if(!coins.length){$("dashboardCoins").innerHTML='<tr><td colspan="6" class="empty-state">Data pasar sementara tidak tersedia.</td></tr>';$("marketCoins").innerHTML='<tr><td colspan="9" class="empty-state">Data pasar sementara tidak tersedia.</td></tr>';} }
 finally{marketBusy=false}
}
async function fetchGlobal(){try{const r=await fetch(`${API}/global`,{cache:"no-store"});if(!r.ok)throw Error();const j=await r.json();globalData=j.data;renderGlobal()}catch(e){console.warn("Global crypto stats unavailable")}}
function renderGlobal(){if(!globalData)return;$("totalMarketCap").textContent=compact(globalData.total_market_cap?.[currency]);$("totalVolume").textContent=compact(globalData.total_volume?.[currency]);$("btcDominance").textContent=globalData.market_cap_percentage?.btc!=null?globalData.market_cap_percentage.btc.toFixed(2)+"%":"N/A";$("marketCapChange").textContent=pct(globalData.market_cap_change_percentage_24h_usd)+" market cap change (24H)"}
function sparkline(coin){const vals=coin.sparkline_in_7d?.price;if(!Array.isArray(vals)||vals.length<2)return "N/A";const min=Math.min(...vals),max=Math.max(...vals),range=max-min||1,sampled=vals.filter((_,i)=>i%Math.max(1,Math.floor(vals.length/25))===0);const pts=sampled.map((v,i)=>`${(i/Math.max(1,sampled.length-1)*100).toFixed(1)},${(25-(v-min)/range*22).toFixed(1)}`).join(" ");const color=vals.at(-1)>=vals[0]?"#42a5ff":"#ef7782";return `<svg width="85" height="28" viewBox="0 0 100 28"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
function coinRow(c,i,mode){const watched=watchlist.includes(c.id);return `<tr><td>${i+1}</td><td><div class="coin-info coin-open" data-coin="${esc(c.id)}"><img src="${esc(c.image)}" alt="" loading="lazy" onerror="this.style.display='none'"><div class="coin-name"><strong>${esc(c.name)}</strong><small>${esc(c.symbol.toUpperCase())}</small></div></div></td><td>${money(c.current_price)}</td>${mode==="market"?`<td class="${cls(c.price_change_percentage_1h_in_currency)}">${pct(c.price_change_percentage_1h_in_currency)}</td>`:""}<td class="${cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)}</td>${mode==="market"?`<td>${sparkline(c)}</td><td>${compact(c.total_volume)}</td>`:""}<td>${compact(c.market_cap)}</td><td><button class="favorite-btn ${watched?"selected":""}" data-watch="${esc(c.id)}" aria-label="Toggle watchlist">${watched?"★":"☆"}</button></td></tr>`}
function renderDashboard(){$("dashboardCoins").innerHTML=coins.length?coins.slice(0,8).map((c,i)=>coinRow(c,i,"dashboard")).join():'<tr><td colspan="6" class="loading">Menunggu data pasar...</td></tr>';$("trackedAssets").textContent=watchlist.length;renderNewsCards("dashboardNews",4)}
function renderMarkets(){const list=coins.filter(c=>c.name.toLowerCase().includes(searchQuery)||c.symbol.toLowerCase().includes(searchQuery));$("marketCoins").innerHTML=list.length?list.map((c,i)=>coinRow(c,i,"market")).join():'<tr><td colspan="9" class="empty-state">Aset tidak ditemukan.</td></tr>'}
function newsTime(item){const d=new Date(item.pubDate);return Number.isNaN(d.getTime())?"Waktu tidak tersedia":d.toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"})}
function renderNewsCards(target,count){const el=$(target);const items=newsItems.slice(0,count);el.innerHTML=items.length?items.map(item=>`<article class="news-card"><div class="news-meta"><span class="news-source">${esc(item.author||item.source||"News source")}</span><time>${esc(newsTime(item))}</time></div><h3>${esc(item.title)}</h3><p>${esc(stripHtml(item.description||"Buka sumber berita untuk membaca informasi selengkapnya.").slice(0,190))}</p><a href="${safeUrl(item.link)}" target="_blank" rel="noopener noreferrer">Baca berita lengkap ↗</a></article>`).join(""):'<div class="empty-state">Berita belum tersedia. Silakan coba refresh.</div>'}
function stripHtml(s){const d=document.createElement("div");d.innerHTML=String(s);return d.textContent||d.innerText||""}
function safeUrl(url){try{const u=new URL(url);return ["https:","http:"].includes(u.protocol)?esc(u.href):"#"}catch{return "#"}}
async function fetchNews(){if(newsBusy)return;newsBusy=true;$("newsUpdated").textContent="Memperbarui feed berita...";try{const r=await fetch(NEWS_API,{cache:"no-store"});if(!r.ok)throw Error("News feed "+r.status);const j=await r.json();if(j.status!=="ok"||!Array.isArray(j.items))throw Error("Invalid news feed");newsItems=j.items.slice(0,30);$("newsUpdated").textContent="Terakhir diperbarui: "+new Date().toLocaleString("id-ID");renderNewsCards("newsList",30);if(currentPage==="dashboard")renderNewsCards("dashboardNews",4)}catch(e){console.warn(e);$("newsUpdated").textContent="Feed berita sedang tidak tersedia.";if(!newsItems.length)$("newsList").innerHTML='<div class="empty-state">Tidak dapat memuat berita saat ini. Periksa koneksi atau coba lagi nanti.</div>'}finally{newsBusy=false}}
function toggleWatch(id){watchlist=watchlist.includes(id)?watchlist.filter(x=>x!==id):[...watchlist,id];save(KEYS.watchlist,watchlist);showToast(watchlist.includes(id)?"Ditambahkan ke watchlist.":"Dihapus dari watchlist.");renderPage()}
function watchCard(c){return `<div class="watch-card" data-coin="${esc(c.id)}"><div class="watch-card-top"><div class="coin-info"><img src="${esc(c.image)}" alt=""><div class="coin-name"><strong>${esc(c.name)}</strong><small>${esc(c.symbol.toUpperCase())}</small></div></div><button class="favorite-btn selected" data-watch="${esc(c.id)}">★</button></div><h3>${money(c.current_price)}</h3><p class="${cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)} (24H)</p></div>`}
function renderWatchlist(){const watched=coins.filter(c=>watchlist.includes(c.id));$("watchlistCoins").innerHTML=watched.length?watched.map(watchCard).join(""):'<div class="empty-state">Watchlist masih kosong. Tambahkan aset dari Markets.</div>'}
function openCoin(id){const c=coins.find(x=>x.id===id);if(!c)return;$("coinDetailContent").innerHTML=`<div class="coin-info"><img class="detail-logo" src="${esc(c.image)}" alt=""><div><strong>${esc(c.name)}</strong><small class="muted">${esc(c.symbol.toUpperCase())}</small></div></div><div class="detail-price">${money(c.current_price)}</div><div class="detail-change ${cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)} (24H)</div><div class="detail-row"><span>Market Cap</span><strong>${money(c.market_cap)}</strong></div><div class="detail-row"><span>Volume 24H</span><strong>${money(c.total_volume)}</strong></div><div class="detail-row"><span>24H High</span><strong>${money(c.high_24h)}</strong></div><div class="detail-row"><span>24H Low</span><strong>${money(c.low_24h)}</strong></div><div class="detail-row"><span>Circulating Supply</span><strong>${fmtNum(c.circulating_supply)}</strong></div><div class="detail-row"><span>Market Rank</span><strong>#${c.market_cap_rank??"N/A"}</strong></div><p class="disclaimer">Data indikatif untuk edukasi. Perubahan harga masa lalu tidak menjamin hasil di masa depan.</p><button class="primary-btn" style="width:100%;margin-top:18px" data-watch="${esc(c.id)}">${watchlist.includes(c.id)?"★ Hapus dari Watchlist":"☆ Tambahkan ke Watchlist"}</button>`;$("coinModal").classList.add("show")}
document.addEventListener("click",e=>{const w=e.target.closest("[data-watch]");if(w){e.stopPropagation();const id=w.dataset.watch;toggleWatch(id);if($("coinModal").classList.contains("show"))openCoin(id);return}const c=e.target.closest("[data-coin]");if(c){openCoin(c.dataset.coin);return}const close=e.target.closest("[data-close]");if(close)$(close.dataset.close).classList.remove("show")});
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.remove("show")}));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("coinModal").classList.remove("show");$("sidebar").classList.remove("open")}});
$("searchInput").addEventListener("input",e=>{searchQuery=e.target.value.trim().toLowerCase();renderMarkets()});
$("clearSearch").addEventListener("click",()=>{$("searchInput").value="";searchQuery="";renderMarkets()});
function setCurrency(v){if(!["idr","usd"].includes(v))return;currency=v;localStorage.setItem(KEYS.currency,v);$("currencySelect").value=v;$("settingsCurrency").value=v;if(coins.length)fetchMarket()}
$("currencySelect").addEventListener("change",e=>setCurrency(e.target.value));$("settingsCurrency").addEventListener("change",e=>setCurrency(e.target.value));
$("autoRefresh").checked=autoRefresh;$("autoRefresh").addEventListener("change",e=>{autoRefresh=e.target.checked;localStorage.setItem(KEYS.autoRefresh,autoRefresh);setupTimers();showToast(autoRefresh?"Auto refresh aktif.":"Auto refresh nonaktif.")});
$("refreshBtn").addEventListener("click",()=>{fetchMarket();fetchNews();showToast("Memperbarui informasi...")});
$("refreshNews").addEventListener("click",fetchNews);
function setupTimers(){clearInterval(marketTimer);clearInterval(newsTimer);if(autoRefresh){marketTimer=setInterval(fetchMarket,60000);newsTimer=setInterval(fetchNews,300000)}}
function renderPage(){if(currentPage==="dashboard")renderDashboard();if(currentPage==="markets")renderMarkets();if(currentPage==="watchlist")renderWatchlist();if(currentPage==="news")renderNewsCards("newsList",30)}
function init(){$("currencySelect").value=currency;$("settingsCurrency").value=currency;$("autoRefresh").checked=autoRefresh;renderPage();setupTimers();fetchMarket();fetchNews()}
init();