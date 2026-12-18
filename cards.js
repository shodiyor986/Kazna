/* Kazna: 36 ta karta. Belgilar vaqtinchalik; to‘liq tur nomlari keyin tasdiqlanadi. */
const KAZNA_SUITS = [
  { id: "xisht", name: "Xisht", symbol: "♥", red: true },
  { id: "qargʻa", name: "Qarg‘a", symbol: "♠", red: false },
  { id: "tur3", name: "3-tur", symbol: "♦", red: true },
  { id: "tur4", name: "4-tur", symbol: "♣", red: false }
];
const KAZNA_RANKS = ["6","7","8","9","10","J","Q","K","A"];
const KAZNA_VALUES = { "6":0,"7":0,"8":0,"9":0,"10":10,"J":2,"Q":3,"K":4,"A":11 };

function createKaznaDeck(random = Math.random) {
  const deck = [];
  for (const suit of KAZNA_SUITS) {
    for (const rank of KAZNA_RANKS) {
      deck.push({
        id: suit.id + "-" + rank,
        suit: suit.id,
        suitName: suit.name,
        symbol: suit.symbol,
        red: suit.red,
        rank,
        points: KAZNA_VALUES[rank]
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}