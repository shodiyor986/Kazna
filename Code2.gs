/***** KAZNA ONLINE SERVER — Google Apps Script *****
 * Script Properties:
 * BOT_TOKEN       = Telegram bot token
 * BOT_USERNAME   = bot username without @
 * SPREADSHEET_ID = 1su64Or8g52oCaRfNc56NM6hsVoTpz8e0Vy7LEmSAP68
 *
 * Deploy as Web app: Execute as Me, access Anyone.
 * Then run setupKaznaWebhook() once from Apps Script editor.
 */

const KAZNA = {
  ROOMS_SHEET: "Kazna",
  USERS_SHEET: "Kazna_Users",
  LEGACY_LINKS_SHEET: "Kazna_Telegram",
  ROOM_HEADERS: ["roomCode", "status", "createdAt", "updatedAt", "target", "mode", "stateJson"],
  USER_HEADERS: ["Telegram_ID", "Username", "First_Name", "Last_Name", "Player_ID", "Chat_ID", "Registered_At", "Last_Seen"]
};

function doGet(e) {
  const p = (e && e.parameter) || {};
  let result;
  try {
    const payload = p.payload ? JSON.parse(p.payload) : p;
    result = handleKaznaApi_(payload);
  } catch (err) {
    result = { ok: false, error: err.message || String(err) };
  }
  const json = JSON.stringify(result);
  const callback = String(p.callback || "");
  if (callback && /^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const update = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (update.message) handleTelegramMessage_(update.message);
    return ContentService.createTextOutput("ok");
  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput("error");
  }
}

function handleKaznaApi_(p) {
  const action = String(p.action || "");
  if (action === "config") {
    const props = PropertiesService.getScriptProperties();
    return { ok: true, botUsername: props.getProperty("BOT_USERNAME") || "" };
  }
  if (action === "linkStatus") return linkStatus_(p.playerId);
  if (action === "createRoom") return createRoom_(p);
  if (action === "joinRoom") return joinRoom_(p);
  if (action === "getRoom") return getRoom_(p);
  return { ok: false, error: "Noma’lum so‘rov." };
}

function setupKaznaWebhook() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty("BOT_TOKEN");
  const url = ScriptApp.getService().getUrl();
  if (!token) throw new Error("BOT_TOKEN Script Property kiritilmagan.");
  if (!url) throw new Error("Avval Web App sifatida deploy qiling.");
  const response = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/setWebhook", {
    method: "post",
    payload: { url: url },
    muteHttpExceptions: true
  });
  Logger.log(response.getContentText());
}

function initializeKaznaSheets() {
  const ss = getSpreadsheet_();
  getSheet_(ss, KAZNA.ROOMS_SHEET, KAZNA.ROOM_HEADERS);
  const users = getSheet_(ss, KAZNA.USERS_SHEET, KAZNA.USER_HEADERS);
  migrateLegacyLinks_(ss, users);
  Logger.log("Kazna va Kazna_Users varaqlari tayyor.");
}

function handleTelegramMessage_(message) {
  if (!message || !message.chat || !message.text) return;
  const text = String(message.text).trim();
  const chatId = String(message.chat.id);
  const from = message.from || {};
  if (text.indexOf("/start") === 0) {
    const parts = text.split(/\s+/);
    const payload = parts[1] || "";
    const match = payload.match(/^kazna_([A-Za-z0-9_-]{12,80})$/);
    if (match) {
      saveTelegramUser_(match[1], chatId, from);
      sendTelegram_(chatId,
        "✅ Telegram akkauntingiz Kazna bilan bog‘landi!\n\nEndi o‘yinga qayting. Xona yaratganingizda xona kodi shu chatga keladi.");
    } else {
      saveTelegramUser_("", chatId, from);
      sendTelegram_(chatId,
        "Assalomu alaykum! 🃏 Kazna o‘yiniga xush kelibsiz.\n\nSaytdagi «Telegramga ulash» tugmasini bosing, so‘ng shu botda START ni tasdiqlang.");
    }
    return;
  }
  if (text === "/help") {
    sendTelegram_(chatId, "Kazna bot: sayt orqali Telegramni ulang. Xona ochilganda kod shu chatga yuboriladi.");
  }
}

function saveTelegramUser_(playerId, chatId, user) {
  const sheet = getSheet_(getSpreadsheet_(), KAZNA.USERS_SHEET, KAZNA.USER_HEADERS);
  const telegramId = String(user.id || "");
  if (!telegramId) throw new Error("Telegram ID aniqlanmadi.");
  const rows = sheet.getDataRange().getValues();
  const now = new Date();
  let rowNumber = -1;

  // Asosiy kalit — Telegram ID. Shu akkaunt boshqa playerId bilan qayta ulansa,
  // bitta qator yangilanadi, takroriy foydalanuvchi yaratilmaydi.
  for (let i = 1; i < rows.length; i++) {
    const sameTelegram = String(rows[i][0]) === telegramId;
    const legacyPlayerMatch = playerId && !String(rows[i][0]) && String(rows[i][4]) === String(playerId);
    if (sameTelegram || legacyPlayerMatch) { rowNumber = i + 1; break; }
  }
  const registeredAt = rowNumber > 0 && rows[rowNumber - 1][6] ? rows[rowNumber - 1][6] : now;
  const record = [[
    telegramId,
    user.username ? "@" + String(user.username).replace(/^@/, "") : "",
    String(user.first_name || ""),
    String(user.last_name || ""),
    String(playerId || (rowNumber > 0 ? rows[rowNumber - 1][4] : "")),
    String(chatId),
    registeredAt,
    now
  ]];
  if (rowNumber > 0) sheet.getRange(rowNumber, 1, 1, KAZNA.USER_HEADERS.length).setValues(record);
  else sheet.appendRow(record);
}

function migrateLegacyLinks_(ss, usersSheet) {
  const legacy = ss.getSheetByName(KAZNA.LEGACY_LINKS_SHEET);
  if (!legacy || legacy.getLastRow() < 2) return;
  const oldRows = legacy.getDataRange().getValues();
  const current = usersSheet.getDataRange().getValues();
  const knownPlayerIds = {};
  for (let i = 1; i < current.length; i++) {
    if (current[i][4]) knownPlayerIds[String(current[i][4])] = true;
  }
  // Eski Kazna_Telegram varag'idagi ma'lumotlar o'chirilmaydi.
  // Telegram ID eski jadvalda bo'lmagani uchun uni keyingi /start paytida to'ldiramiz.
  for (let i = 1; i < oldRows.length; i++) {
    const playerId = String(oldRows[i][0] || "");
    if (!playerId || knownPlayerIds[playerId]) continue;
    usersSheet.appendRow([
      "", String(oldRows[i][2] || ""), String(oldRows[i][3] || ""), "",
      playerId, String(oldRows[i][1] || ""), oldRows[i][4] || new Date(), new Date()
    ]);
    knownPlayerIds[playerId] = true;
  }
}

function linkStatus_(playerId) {
  if (!validPlayerId_(playerId)) return { ok: false, error: "O‘yinchi identifikatori noto‘g‘ri." };
  const row = findLink_(playerId);
  return { ok: true, linked: !!row, username: row ? row.username : "" };
}

function createRoom_(p) {
  const playerId = String(p.playerId || "");
  if (!validPlayerId_(playerId)) return { ok: false, error: "O‘yinchi identifikatori noto‘g‘ri." };
  const link = findLink_(playerId);
  if (!link) return { ok: false, error: "Avval Telegram botni ulang." };
  const mode = p.mode === "teams" ? "teams" : "duel";
  const target = Number(p.target) === 12 ? 12 : 6;
  const name = playerDisplayName_(link, p.name, "O‘yinchi 1");
  const code = makeRoomCode_();
  const now = new Date();
  const state = {
    roomCode: code,
    status: "WAITING",
    mode: mode,
    target: target,
    createdAt: now.toISOString(),
    players: [{ playerId: playerId, name: name, seat: 1, team: 1 }],
    turn: null,
    deck: [],
    hands: {},
    trump: null,
    trick: [],
    scores: [0, 0],
    lastError: ""
  };
  const sheet = getSheet_(getSpreadsheet_(), KAZNA.ROOMS_SHEET, KAZNA.ROOM_HEADERS);
  sheet.appendRow([code, "WAITING", now, now, target, mode, JSON.stringify(state)]);
  const botName = PropertiesService.getScriptProperties().getProperty("BOT_USERNAME") || "";
  const joinUrl = ScriptApp.getService().getUrl();
  sendTelegram_(link.chatId,
    "🃏 KAZNA — XONA YARATILDI\n\nXona kodi: " + code +
    "\nRejim: " + (mode === "duel" ? "2 o‘yinchi" : "4 o‘yinchi, 2 ga 2") +
    "\nPartiya: " + target + " ochko\n\nDo‘stingizga xona kodini yuboring va Kazna saytida kiriting.");
  return { ok: true, roomCode: code, status: "WAITING", botUsername: botName };
}

function joinRoom_(p) {
  const playerId = String(p.playerId || "");
  const code = String(p.roomCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!validPlayerId_(playerId)) return { ok: false, error: "O‘yinchi identifikatori noto‘g‘ri." };
  const link = findLink_(playerId);
  if (!link) return { ok: false, error: "Avval Telegram botni ulang." };
  const found = findRoom_(code);
  if (!found) return { ok: false, error: "Bunday xona topilmadi." };
  const state = found.state;
  if (state.status !== "WAITING") return { ok: false, error: "Bu xona endi yangi o‘yinchi qabul qilmaydi." };
  if (state.players.some(x => x.playerId === playerId)) {
    return { ok: true, roomCode: code, status: state.status, room: publicRoom_(state, playerId) };
  }
  const maxPlayers = state.mode === "teams" ? 4 : 2;
  if (state.players.length >= maxPlayers) return { ok: false, error: "Xona to‘la." };
  const seat = state.players.length + 1;
  const name = playerDisplayName_(link, p.name, "O‘yinchi " + seat);
  state.players.push({ playerId: playerId, name: name, seat: seat, team: state.mode === "teams" ? (seat % 2 === 1 ? 1 : 2) : seat });
  state.updatedAt = new Date().toISOString();
  state.status = state.players.length === maxPlayers ? "READY" : "WAITING";
  saveRoom_(found.row, state);
  const ownerLink = findLink_(state.players[0].playerId);
  if (ownerLink) sendTelegram_(ownerLink.chatId, "👋 " + name + " xonangizga qo‘shildi. O‘yinchilar: " + state.players.length + "/" + maxPlayers + ".");
  sendTelegram_(link.chatId, "✅ Kazna xonasiga qo‘shildingiz. Xona: " + code);
  return { ok: true, roomCode: code, status: state.status, room: publicRoom_(state, playerId) };
}

function getRoom_(p) {
  const playerId = String(p.playerId || "");
  const code = String(p.roomCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const found = findRoom_(code);
  if (!found) return { ok: false, error: "Xona topilmadi." };
  if (!found.state.players.some(x => x.playerId === playerId)) return { ok: false, error: "Siz bu xona a’zosi emassiz." };
  return { ok: true, room: publicRoom_(found.state, playerId) };
}

function publicRoom_(state, playerId) {
  return {
    roomCode: state.roomCode,
    status: state.status,
    mode: state.mode,
    target: state.target,
    players: state.players.map(p => ({ name: p.name, seat: p.seat, team: p.team, you: p.playerId === playerId })),
    playerCount: state.players.length,
    maxPlayers: state.mode === "teams" ? 4 : 2,
    yourCards: state.hands[playerId] || [],
    trump: state.trump,
    scores: state.scores
  };
}

function findRoom_(code) {
  const sheet = getSheet_(getSpreadsheet_(), KAZNA.ROOMS_SHEET, KAZNA.ROOM_HEADERS);
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][0]) === code) {
      return { row: i + 1, state: JSON.parse(values[i][6]) };
    }
  }
  return null;
}

function saveRoom_(row, state) {
  const sheet = getSheet_(getSpreadsheet_(), KAZNA.ROOMS_SHEET, KAZNA.ROOM_HEADERS);
  sheet.getRange(row, 2, 1, 6).setValues([[
    state.status, new Date(state.createdAt), new Date(), state.target, state.mode, JSON.stringify(state)
  ]]);
}

function findLink_(playerId) {
  const sheet = getSheet_(getSpreadsheet_(), KAZNA.USERS_SHEET, KAZNA.USER_HEADERS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][4]) === String(playerId) && String(values[i][5])) {
      return {
        telegramId: String(values[i][0]),
        username: String(values[i][1]),
        firstName: String(values[i][2]),
        lastName: String(values[i][3]),
        playerId: String(values[i][4]),
        chatId: String(values[i][5])
      };
    }
  }
  return null;
}

function makeRoomCode_() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!findRoom_(code)) return code;
  }
  throw new Error("Xona kodini yaratib bo‘lmadi. Qayta urinib ko‘ring.");
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("SPREADSHEET_ID Script Property kiritilmagan.");
  return SpreadsheetApp.openById(id);
}

function getSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function sendTelegram_(chatId, message) {
  const token = PropertiesService.getScriptProperties().getProperty("BOT_TOKEN");
  if (!token || !chatId) return;
  const response = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ chat_id: chatId, text: message }),
    muteHttpExceptions: true
  });
  console.log(response.getContentText());
}

function playerDisplayName_(link, fallback, defaultName) {
  const telegramName = String(link.username || "").replace(/^@/, "");
  const fullName = [link.firstName, link.lastName].filter(Boolean).join(" ").trim();
  return cleanName_(telegramName ? "@" + telegramName : (fullName || fallback), defaultName);
}

function cleanName_(value, fallback) {
  const name = String(value || "").replace(/[<>]/g, "").trim().slice(0, 24);
  return name || fallback;
}
function validPlayerId_(id) {
  return /^[A-Za-z0-9_-]{12,80}$/.test(String(id || ""));
}
