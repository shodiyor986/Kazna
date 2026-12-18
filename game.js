/* Kazna web client. Backend API: Google Apps Script JSONP. */
const API_URL = "https://script.google.com/macros/s/AKfycbxT8hb-G_6L8alrnHezOhmFklUmC_aYtcnS6SyZ0F0iMU6A3A7eNWfGdTkW0x9XKIY1Ng/exec";
const $ = id => document.getElementById(id);
const state = { mode:"duel", target:6, playerId:getPlayerId(), roomCode:"", botUsername:"", poll:null, busy:false };

function getPlayerId(){
  let id=localStorage.getItem("kazna_player_id");
  if(!id){const bytes=new Uint8Array(18);crypto.getRandomValues(bytes);id=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");localStorage.setItem("kazna_player_id",id);}
  return id;
}
function api(params){
  return new Promise((resolve,reject)=>{
    if(!API_URL || API_URL.includes("PASTE_YOUR")){reject(new Error("game.js ichidagi API_URL ga Apps Script Web App URL manzilini kiriting."));return;}
    const callback="kaznaCb_"+Date.now()+"_"+Math.floor(Math.random()*1e6);
    const script=document.createElement("script");
    const timer=setTimeout(()=>{cleanup();reject(new Error("Server javob bermadi. Internetni tekshirib qayta urinib ko‘ring."));},15000);
    function cleanup(){clearTimeout(timer);delete window[callback];script.remove();}
    window[callback]=data=>{cleanup();resolve(data);};
    const payload=encodeURIComponent(JSON.stringify(params));
    script.src=API_URL+"?payload="+payload+"&callback="+callback;
    script.onerror=()=>{cleanup();reject(new Error("Serverga ulanib bo‘lmadi."));};
    document.head.appendChild(script);
  });
}
function setMessage(text,type=""){const el=$("message");el.textContent=text;el.className="message "+type;}
function setBusy(on){state.busy=on;["createBtn","joinBtn","telegramBtn"].forEach(id=>$(id).disabled=on);}
function playerName(){return $("playerName").value.trim().slice(0,24)||"O‘yinchi";}

async function loadConfig(){
  try{const r=await api({action:"config"});if(r.ok){state.botUsername=r.botUsername||"";if(!state.botUsername)$("telegramStatus").textContent="Bot username Script Properties ichida BOT_USERNAME sifatida kiritilishi kerak.";}}
  catch(e){$("telegramStatus").textContent=e.message;}
}
async function linkStatus(){
  const r=await api({action:"linkStatus",playerId:state.playerId});
  if(!r.ok)throw new Error(r.error||"Telegram holatini tekshirib bo‘lmadi.");
  if(r.linked){$("telegramStatus").textContent="✅ Telegram ulangan"+(r.username?" (@"+r.username+")":"");$("telegramBtn").textContent="Qayta ulash";}
  else{$("telegramStatus").textContent="Telegram botga ulanish kutilmoqda.";}
  return r.linked;
}
async function startTelegramLink(){
  try{
    if(!state.botUsername)await loadConfig();
    if(!state.botUsername)throw new Error("BOT_USERNAME Script Properties ga kiritilmagan.");
    const url="https://t.me/"+state.botUsername+"?start=kazna_"+state.playerId;
    window.open(url,"_blank","noopener");
    $("telegramStatus").textContent="Telegram botda START tugmasini bosing. So‘ng shu sahifaga qayting.";
    const start=Date.now();
    const check=async()=>{try{if(await linkStatus()){setMessage("Telegram muvaffaqiyatli ulandi.","success");return;}}catch(e){}if(Date.now()-start<120000)setTimeout(check,2500);};
    setTimeout(check,1500);
  }catch(e){setMessage(e.message,"error");}
}
async function createRoom(){
  if(state.busy)return;setBusy(true);setMessage("Xona yaratilmoqda...");
  try{
    if(!await linkStatus())throw new Error("Avval Telegramga ulaning. Bot chatida START tugmasini bosing.");
    const r=await api({action:"createRoom",playerId:state.playerId,name:playerName(),mode:state.mode,target:state.target});
    if(!r.ok)throw new Error(r.error||"Xona yaratilmadi.");
    state.roomCode=r.roomCode;showLobby(r);
    setMessage("Xona yaratildi. Kod Telegram bot chatiga yuborildi.","success");
    startPolling();
  }catch(e){setMessage(e.message,"error");}
  finally{setBusy(false);}
}
async function joinRoom(){
  if(state.busy)return;setBusy(true);setMessage("Xonaga ulanmoqda...");
  try{
    if(!await linkStatus())throw new Error("Avval Telegramga ulaning. Bot chatida START tugmasini bosing.");
    const code=$("roomCode").value.toUpperCase().replace(/[^A-Z0-9]/g,"");
    if(code.length!==6)throw new Error("Xona kodi 6 ta belgidan iborat bo‘lishi kerak.");
    const r=await api({action:"joinRoom",playerId:state.playerId,name:playerName(),roomCode:code});
    if(!r.ok)throw new Error(r.error||"Xonaga qo‘shilib bo‘lmadi.");
    state.roomCode=r.roomCode;showLobby(r);
    setMessage("Xonaga muvaffaqiyatli qo‘shildingiz.","success");
    startPolling();
  }catch(e){setMessage(e.message,"error");}
  finally{setBusy(false);}
}
function showLobby(r){
  $("setup").classList.add("hidden");$("lobby").classList.remove("hidden");
  $("lobbyTitle").textContent=r.roomCode?"Kazna xonasi":"Xona";
  $("roomCodeView").textContent=r.roomCode||state.roomCode;
  renderPlayers(r.room||null);
  refreshRoom();
  window.scrollTo({top:0,behavior:"smooth"});
}
function renderPlayers(room){
  if(!room)return;
  $("roomState").textContent=room.status==="READY"?"O‘YINCHILAR YIG‘ILDI":"RAQIB KUTILMOQDA";
  $("lobbyHint").textContent=room.status==="READY"?"Barcha o‘yinchilar xonaga qo‘shildi. O‘yin boshlanishi uchun qoidalar moduli ulanadi.":"Xona kodini do‘stingizga yuboring. Har kim o‘z qurilmasidan ulanadi.";
  const slots=Array.from({length:room.maxPlayers},(_,i)=>room.players.find(p=>p.seat===i+1));
  $("playerList").innerHTML=slots.map((p,i)=>p?'<div class="player-item"><strong>'+escapeHtml(p.name)+(p.you?' <span class="you">(Siz)</span>':'')+'</strong><small>'+(room.mode==="teams"?"Jamoa "+p.team+" · ":"")+"O‘yinchi "+p.seat+'</small></div>':'<div class="player-item"><strong>Bo‘sh joy</strong><small>'+(i+1)+'-o‘yinchi kutilmoqda</small></div>').join("");
  $("lobbyMessage").textContent=room.status==="READY"?"Barcha o‘yinchilar tayyor. Keyingi bosqichda karta o‘yini mexanikasi ishga tushiriladi.":"Raqib kutilmoqda · "+room.playerCount+"/"+room.maxPlayers;
}
async function refreshRoom(){
  if(!state.roomCode)return;
  try{const r=await api({action:"getRoom",playerId:state.playerId,roomCode:state.roomCode});if(r.ok)renderPlayers(r.room);else $("lobbyMessage").textContent=r.error;}
  catch(e){$("lobbyMessage").textContent=e.message;}
}
function startPolling(){stopPolling();state.poll=setInterval(refreshRoom,3500);}
function stopPolling(){if(state.poll){clearInterval(state.poll);state.poll=null;}}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{state.mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===b));}));
document.querySelectorAll("[data-target]").forEach(b=>b.addEventListener("click",()=>{state.target=Number(b.dataset.target);document.querySelectorAll("[data-target]").forEach(x=>x.classList.toggle("active",x===b));}));
$("telegramBtn").addEventListener("click",startTelegramLink);
$("createBtn").addEventListener("click",createRoom);
$("joinBtn").addEventListener("click",joinRoom);
$("roomCode").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6));
$("copyCode").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(state.roomCode);$("copyCode").textContent="Nusxalandi ✓";}catch(e){$("copyCode").textContent=state.roomCode;}});
$("leaveBtn").addEventListener("click",()=>{stopPolling();state.roomCode="";$("lobby").classList.add("hidden");$("setup").classList.remove("hidden");});
loadConfig().then(()=>linkStatus().catch(()=>{}));