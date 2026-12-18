# Kazna Online

Kazna onlayn karta o‘yini: GitHub Pages frontend + Google Apps Script server + Google Sheets + Telegram bot.

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root).

## Google Apps Script
1. Siz ishlatayotgan Apps Script loyihasini oching.
2. Yangi script fayl yarating: Code2.gs. Eski Code.gs faylini o‘zgartirmang.
3. Code2.gs kodini shu repositorydagi Code2.gs faylidan ko‘chiring.
4. Project Settings → Script Properties ichida quyidagilarni qo‘shing:
   - BOT_TOKEN = Telegram bot tokeni
   - BOT_USERNAME = bot username, @ belgisiz
   - SPREADSHEET_ID = 1su64Or8g52oCaRfNc56NM6hsVoTpz8e0Vy7LEmSAP68
5. initializeKaznaSheets funksiyasini bir marta Run qiling va ruxsatlarni bering.
6. Deploy → New deployment → Web app:
   - Execute as: Me
   - Who has access: Anyone
7. Web app URL ni nusxalang.
8. Apps Script ichida setupKaznaWebhook funksiyasini bir marta Run qiling.
9. game.js ichidagi API_URL qiymatiga Web app URL ni qo‘ying va GitHubga commit qiling.

## Telegram bog‘lash
O‘yinchi saytda Telegramga ulash tugmasini bosadi. Bot chatida START bosilgach, Telegram chat ID Google Sheetsdagi Kazna_Telegram varag‘iga bog‘lanadi. Xona ochilganda kod bot chatiga yuboriladi.

## Hozirgi bosqich
- 2 yoki 4 o‘yinchili xona yaratish.
- 6 belgili xona kodi.
- Telegram orqali shaxsiy kod xabari.
- Xonaga kod bilan qo‘shilish.
- Xona holatini avtomatik yangilash.
- Backendda xona a’zolarini tekshirish; API faqat o‘sha o‘yinchiga xona ma’lumotini qaytaradi.

Karta yurishlari, tarqatish va ball hisoblash mexanikasi keyingi bosqichda qo‘shiladi. Qoidalar to‘liq tasdiqlanmaguncha o‘yin boshlash tugmasi ataylab faollashtirilmagan.
