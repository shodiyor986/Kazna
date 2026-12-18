const state = { mode: "duel", target: 6, deck: [], players: [], trump: null, stock: [] };
const $ = (id) => document.getElementById(id);

document.querySelectorAll("[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach(x => x.classList.toggle("active", x === button));
    $("teamPlayers").classList.toggle("hidden", state.mode !== "teams");
    $("players").classList.toggle("hidden", state.mode === "teams");
  });
});
document.querySelectorAll("[data-target]").forEach(button => {
  button.addEventListener("click", () => {
    state.target = Number(button.dataset.target);
    document.querySelectorAll("[data-target]").forEach(x => x.classList.toggle("active", x === button));
  });
});

function playerNames() {
  const ids = state.mode === "duel" ? ["p1","p2"] : ["p1","p2","p3","p4"];
  return ids.map((id, i) => $(id).value.trim() || (i + 1) + "-o‘yinchi");
}
function startGame() {
  const names = playerNames();
  const deck = createKaznaDeck();
  const players = names.map((name, index) => ({ name, cards: [], points: 0, index }));
  // Har bir o‘yinchiga 4 tadan karta tarqatiladi.
  for (let round = 0; round < 4; round++) {
    for (const player of players) player.cards.push(deck.pop());
  }
  // Bitta ochiq karta — zot belgisi.
  const trump = deck.pop();
  state.players = players;
  state.trump = trump;
  state.stock = deck;
  renderTable();
  $("setup").classList.add("hidden");
  $("table").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function cardMarkup(card, mini = false) {
  const cls = card.red ? "red" : "";
  if (mini) return '<span class="mini-card ' + cls + '">' + card.rank + card.symbol + '</span>';
  return '<div class="playing-card ' + cls + '"><span>' + card.rank + '</span><span class="suit">' + card.symbol + '</span><span>' + card.suitName + '</span></div>';
}
function renderTable() {
  $("tableTitle").textContent = "Partiya — " + state.target + " ochko";
  $("scoreStrip").innerHTML = state.players.map(p =>
    '<div class="score-chip"><strong>' + escapeHtml(p.name) + '</strong><small>Partiya ochkosi: ' + p.points + '</small></div>'
  ).join("");
  $("trumpCard").outerHTML = '<div id="trumpCard">' + cardMarkup(state.trump) + '</div>';
  $("deckCount").textContent = state.stock.length;
  $("hands").innerHTML = state.players.map(p =>
    '<div class="hand-box"><h3>' + escapeHtml(p.name) + ' · ' + p.cards.length + ' ta karta</h3><div class="hand-cards">' +
    p.cards.map(c => cardMarkup(c, true)).join("") + '</div></div>'
  ).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
$("startBtn").addEventListener("click", startGame);
$("backBtn").addEventListener("click", () => {
  $("table").classList.add("hidden");
  $("setup").classList.remove("hidden");
});
$("dealAgain").addEventListener("click", startGame);