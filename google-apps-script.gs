/**
 * YOSHLAR BIZNES MAKTABI: arizalarni qabul qilish (Google Apps Script Web App)
 *
 *   Sayt  ->  Google Sheets (jadval)  +  Telegram guruh
 *
 * Sozlash tartibi README.md faylida.
 *
 * Script properties (Project Settings -> Script properties):
 *   TG_TOKEN        @BotFather bergan bot tokeni (majburiy)
 *   TG_CHAT_ID      guruh ID si. 1_guruhniTop() o'zi yozib qo'yadi
 *   TG_THREAD_ID    guruhdagi mavzu ID si (ixtiyoriy). mavzuOch() o'zi yozib qo'yadi
 *   META_CAPI_TOKEN Meta Conversions API tokeni (ixtiyoriy)
 *   META_PIXEL_ID   Meta piksel raqami (ixtiyoriy)
 *
 * MUHIM: token va kalitlarni bu faylga yozmang. Repo ochiq, faqat Script properties'da saqlang.
 */

const TOPIC_NAME = 'YBM Lead';
const SHEET_NAME = 'Arizalar';
const DUP_MINUTES = 30;
const MIN_AGE = 18;
const MAX_AGE = 30;
const BIZ_OK = ['6 oy – 1 yil', '1–3 yil', '3 yildan ko‘p'];
const ROL_OK = ['Egasi yoki asoschisi', 'Hammuassis', 'Direktor'];

const COLUMNS = [
  ['id', 'Ariza'], ['kelgan', 'Vaqt (Toshkent)'], ['status', 'Holat'], ['izoh', 'Menejer izohi'], ['daraja', 'Daraja'], ['ism', 'Ism, familiya'], ['tel', 'Telefon'],
  ['vaqt', 'Qo‘ng‘iroq vaqti'], ['yosh', 'Yosh'], ['tug', 'Tug‘ilgan sana'], ['biz', 'Biznes yoshi'], ['rol', 'Lavozim'],
  ['soha', 'Soha'], ['hudud', 'Hudud'], ['xodim', 'Xodimlar'], ['pul', 'Oylik aylanma, so‘m'], ['dard', 'Asosiy muammo'],
  ['hamjamiyat', 'Hamjamiyat haqida so‘radi'], ['rozilik', 'Rozilik'],
  ['utm_source', 'utm_source'], ['utm_medium', 'utm_medium'], ['utm_campaign', 'utm_campaign'],
  ['utm_content', 'utm_content'], ['utm_term', 'utm_term'], ['fbclid', 'fbclid'],
  ['sekund', 'To‘ldirgan (soniya)'], ['sahifa', 'Sahifa'], ['ref', 'Qayerdan'], ['ua', 'Qurilma'], ['telegram', 'Telegram']
];

/* ===================== QABUL QILISH ===================== */

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Qat'iy talablar serverda ham tekshiriladi: saytni aylanib o'tib bo'lmaydi
    const xato = tekshir(d);
    if (xato) return json({ ok: false, error: xato });

    d.kelgan = Utilities.formatDate(new Date(), 'Asia/Tashkent', 'dd.MM.yyyy HH:mm');
    d.hamjamiyat = d.hamjamiyat ? 'ha' : 'yo‘q';
    d.rozilik = d.rozilik ? 'ha' : 'yo‘q';

    const cache = CacheService.getScriptCache();
    const takror = !!cache.get('tel_' + d.tel);
    d.status = d.test ? 'Sinov' : takror ? 'Takroriy' : 'Yangi';
    d.telegram = takror && !d.test ? 'yuborilmadi (takroriy)' : telegramga(d);
    const jadval = jadvalga(d);

    if (!takror) {
      if (d.telegram !== 'ok' && !jadval) return json({ ok: false, error: 'yetkazilmadi' });
      if (!d.test) {
        cache.put('tel_' + d.tel, '1', DUP_MINUTES * 60);
        metaga(d);
      }
    }
    return json({ ok: true, id: d.id });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

/** Xato kodini qaytaradi: 'yosh', 'biz', 'rol', 'malumot'. Hammasi joyida bo'lsa: ''. d.yosh ni o'zi hisoblaydi. */
function tekshir(d) {
  const y = yoshHisobla(d.tug);
  if (y === null) return 'malumot';
  d.yosh = y;
  if (y < MIN_AGE || y > MAX_AGE) return 'yosh';
  if (BIZ_OK.indexOf(d.biz) < 0) return 'biz';
  if (ROL_OK.indexOf(d.rol) < 0) return 'rol';
  if (!/^\+998\d{9}$/.test(String(d.tel || ''))) return 'malumot';
  if (String(d.ism || '').trim().split(/\s+/).length < 2 || !d.rozilik) return 'malumot';
  d.daraja = daraja(d);
  return '';
}

/**
 * Lid darajasi, mijoz portreti bo'yicha. Arizani to'xtatmaydi, faqat qo'ng'iroq navbatini ko'rsatadi.
 * A: 5+ xodim va 50 mln+ aylanma. B: 2+ xodim va 30 mln+ aylanma. C: qolganlar.
 */
function daraja(d) {
  const x = ['Faqat o‘zim', '2–4 kishi', '5–10 kishi', '10 dan ko‘p'].indexOf(d.xodim);
  const p = ['30 mln gacha', '30–50 mln', '50–150 mln', '150–500 mln', '500 mln dan ko‘p'].indexOf(d.pul);
  return x >= 2 && p >= 2 ? 'A' : x >= 1 && p >= 1 ? 'B' : 'C';
}

/** 'kk.oo.yyyy' -> to'liq yosh (Toshkent sanasi bo'yicha). Noto'g'ri sana: null */
function yoshHisobla(s) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s || ''));
  if (!m) return null;
  const k = Number(m[1]), o = Number(m[2]), y = Number(m[3]);
  const t = new Date(Date.UTC(y, o - 1, k));
  if (t.getUTCDate() !== k || t.getUTCMonth() !== o - 1 || y < 1920) return null;
  const b = Utilities.formatDate(new Date(), 'Asia/Tashkent', 'yyyy-MM-dd').split('-').map(Number);
  let yosh = b[0] - y;
  if (b[1] < o || (b[1] === o && b[2] < k)) yosh--;
  return yosh < 0 ? null : yosh;
}

/** /exec havolasi brauzerda ochilsa, sozlama holati ko'rinadi. Token ko'rsatilmaydi. */
function doGet() {
  const p = PropertiesService.getScriptProperties();
  const bor = k => (p.getProperty(k) ? 'bor' : 'YO‘Q');
  return json({ ok: true, xizmat: 'ybm-arizalar', versiya: 1, tg_token: bor('TG_TOKEN'), tg_chat_id: bor('TG_CHAT_ID'), tg_mavzu: bor('TG_THREAD_ID'), meta: bor('META_CAPI_TOKEN') });
}

/* ===================== TELEGRAM ===================== */

function telegramga(d) {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('TG_TOKEN'), chat = p.getProperty('TG_CHAT_ID');
  if (!token || !chat) return 'sozlanmagan';
  const tel = String(d.tel).replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, '+998 $1 $2 $3 $4');
  const manba = [d.utm_source, d.utm_campaign, d.utm_content].filter(Boolean).join(' / ');
  const matn = [
    (d.test ? '🧪 <b>SINOV ARIZASI</b> ' : d.vaqt === 'Hozir' ? '🔥 <b>HOZIR QO‘NG‘IROQ KUTYAPTI</b> ' : '🟣 <b>Yangi ariza</b> ') + esc(d.id) + ' | daraja <b>' + esc(d.daraja) + '</b>',
    '',
    '👤 <b>' + esc(d.ism) + '</b>, ' + esc(d.yosh) + ' yosh',
    '📞 ' + esc(tel),
    '⏰ <b>' + esc(d.vaqt) + '</b>',
    '',
    '🏢 ' + esc(d.soha) + ', ' + esc(d.hudud) + ' (' + esc(d.rol) + ')',
    '📅 Biznesi: ' + esc(d.biz),
    '👥 Jamoasi: ' + esc(d.xodim),
    '💰 Oylik aylanma: ' + esc(d.pul) + ' so‘m',
    '❗️ Muammosi: ' + esc(d.dard),
    d.hamjamiyat === 'ha' ? '⭐️ <b>Hamjamiyat haqida ham so‘ragan</b>' : null,
    '',
    manba ? '📣 ' + esc(manba) : null,
    '🕒 ' + esc(d.kelgan)
  ].filter(x => x !== null).join('\n');
  const body = { chat_id: chat, text: matn, parse_mode: 'HTML', disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: 'Telegramda yozish', url: 'https://t.me/' + d.tel }]] } };
  let r = tgYubor(token, body);
  if (!r.ok) r = tgYubor(token, { chat_id: body.chat_id, text: matn.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') });
  return r.ok ? 'ok' : 'xato: ' + r.description;
}

/** Mavzu bo'lsa, o'shanga yozadi. Guruh ID si o'zgarsa yoki mavzu o'chsa, ariza yo'qolmaydi. */
function tgYubor(token, body) {
  const p = PropertiesService.getScriptProperties(), th = p.getProperty('TG_THREAD_ID');
  if (th) body.message_thread_id = Number(th);
  let r = tg(token, 'sendMessage', body);
  const yangi = r.parameters && r.parameters.migrate_to_chat_id;
  if (!r.ok && yangi) {
    p.setProperty('TG_CHAT_ID', String(yangi));
    body.chat_id = yangi;
    r = tg(token, 'sendMessage', body);
  }
  if (!r.ok && body.message_thread_id && /thread|topic/i.test(r.description || '')) {
    delete body.message_thread_id;
    r = tg(token, 'sendMessage', body);
  }
  return r;
}

function tg(token, usul, body) {
  try {
    return JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + usul, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true
    }).getContentText());
  } catch (err) {
    return { ok: false, description: String(err).replace(token, '***') };
  }
}

/* ===================== JADVAL ===================== */

function jadvalga(d) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return false;
    let sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(COLUMNS.map(c => c[1]));
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
    }
    sh.appendRow(COLUMNS.map(c => matnQil(d[c[0]])));
    return true;
  } catch (err) {
    console.error('Jadval: ' + err);
    return false;
  }
}

/* ===================== META CONVERSIONS API (ixtiyoriy) ===================== */

function metaga(d) {
  const p = PropertiesService.getScriptProperties(), token = p.getProperty('META_CAPI_TOKEN'), pixel = p.getProperty('META_PIXEL_ID');
  if (!token || !pixel) return;
  try {
    const u = { ph: [sha(String(d.tel).replace(/\D/g, ''))], fn: [sha(String(d.ism).trim().toLowerCase().split(/\s+/)[0])], country: [sha('uz')] };
    if (d.fbp) u.fbp = String(d.fbp);
    if (d.fbc) u.fbc = String(d.fbc);
    if (d.ua) u.client_user_agent = String(d.ua);
    const r = UrlFetchApp.fetch('https://graph.facebook.com/v23.0/' + pixel + '/events?access_token=' + encodeURIComponent(token), {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ data: [{ event_name: 'Lead', event_time: Math.floor(Date.now() / 1000), event_id: String(d.id), action_source: 'website', event_source_url: String(d.sahifa || ''), user_data: u }] })
    });
    if (r.getResponseCode() !== 200) console.warn('Meta: ' + r.getContentText());
  } catch (err) {
    console.warn('Meta xatosi');
  }
}
function sha(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

/* ===================== SOZLASH: tartib bilan Run qiling ===================== */

/** 1-qadam. Botni guruhga qo'shing, guruhga /start yozing, keyin shuni ishga tushiring. */
function guruhniTop() {
  const p = PropertiesService.getScriptProperties(), token = p.getProperty('TG_TOKEN');
  if (!token) throw new Error('Avval Script properties ga TG_TOKEN qo‘shing');
  const r = tg(token, 'getUpdates', {});
  if (!r.ok) throw new Error('Telegram: ' + r.description);
  const g = {};
  (r.result || []).forEach(u => {
    const m = u.message || u.my_chat_member || u.edited_message;
    if (m && m.chat && /group/.test(m.chat.type)) g[m.chat.id] = m.chat.title;
  });
  const ids = Object.keys(g);
  ids.forEach(i => console.log('"' + g[i] + '" -> ' + i));
  if (ids.length === 1) {
    p.setProperty('TG_CHAT_ID', ids[0]);
    console.log('Tayyor: "' + g[ids[0]] + '" ulandi. Endi sinov() ni ishga tushiring.');
  } else if (!ids.length) console.log('Guruh topilmadi. Guruhga /start yozib, qayta ishga tushiring.');
  else console.log('Bir nechta guruh bor. Keraklisining ID sini TG_CHAT_ID ga qo‘lda yozing.');
}

/** Ixtiyoriy. Guruhda "YBM Lead" mavzusini ochadi. Botda "Mavzularni boshqarish" huquqi bo'lsin. */
function mavzuOch() {
  const p = PropertiesService.getScriptProperties();
  const r = tg(p.getProperty('TG_TOKEN'), 'createForumTopic', { chat_id: p.getProperty('TG_CHAT_ID'), name: TOPIC_NAME });
  if (!r.ok) throw new Error('Telegram: ' + r.description);
  p.setProperty('TG_THREAD_ID', String(r.result.message_thread_id));
  console.log('Tayyor: "' + TOPIC_NAME + '" mavzusi ochildi.');
}

/** 2-qadam. Guruhga va jadvalga sinov arizasi tushadi. */
function sinov() {
  const d = { id: 'YBM-SINOV', ism: 'Sinov Arizasi', tel: '+998901112233', tug: '01.01.2000', yosh: yoshHisobla('01.01.2000'), biz: '1–3 yil', rol: 'Egasi yoki asoschisi', soha: 'Savdo', hudud: 'Samarqand', xodim: '5–10 kishi', pul: '50–150 mln', daraja: 'A', dard: 'Kassa uziladi, raqamlar aniq emas', vaqt: 'Hozir', hamjamiyat: 'ha', rozilik: 'ha', test: true, status: 'Sinov', kelgan: Utilities.formatDate(new Date(), 'Asia/Tashkent', 'dd.MM.yyyy HH:mm') };
  d.telegram = telegramga(d);
  console.log('Telegram: ' + d.telegram + ' | Jadval: ' + (jadvalga(d) ? 'ok' : 'ulanmagan'));
}

/* ===================== YORDAMCHI ===================== */

function matnQil(v) {
  const s = String(v === undefined || v === null ? '' : v).slice(0, 1000);
  return s ? "'" + s : '';
}
function esc(s) {
  return String(s === undefined || s === null ? '' : s).slice(0, 300).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
