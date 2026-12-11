// [v2.3] 🩺 ตรวจสุขภาพระบบ · ซ่อมในแอป · ซ่อมตัวเองทุกคืน
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf-8');
const cache = {}, props = { AUTH_ENFORCE: '1' };
global.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => delete cache[k]) }) };
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) };
global.ContentService = { createTextOutput: s => ({ _s: s, getContent: () => s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } };
global.Utilities = { formatDate: (d, tz, f) => { const t = new Date(d.getTime() + 7 * 3600000).toISOString(); return f.replace('yyyy', t.slice(0, 4)).replace('MM', t.slice(5, 7)).replace('dd', t.slice(8, 10)).replace('HH', t.slice(11, 13)).replace('mm', t.slice(14, 16)); }, sleep() {} };
global.Logger = { log() {} };
global.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
let triggers = [];
global.ScriptApp = { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => { triggers = triggers.filter(x => x !== t); },
  newTrigger: h => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => { triggers.push({ getHandlerFunction: () => h }); } }) }) }) }) };
const mails = []; global.MailApp = { sendEmail: o => mails.push(o), getRemainingDailyQuota: () => 90 };
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
let backupNames = [];
global.DriveApp = { getStorageUsed: () => 50e9, getStorageLimit: () => 100e9, getFolderById: () => ({ getName: () => 'Installation' }),
  getRootFolder: () => ({ getFoldersByName: () => iter([{ getFolders: () => iter(backupNames.map(n => ({ getName: () => n }))) }]) }) };
global.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 204, getContentText: () => '' }) };
eval(src.replace(/^var CONFIG[\s\S]*?};/m, 'var CONFIG={DRIVE_FOLDER_ID:"R",ADMIN_EMAIL:"saranya@planbmedia.co.th",REPAIR_EMAIL:"",INSTALLERS_SHEET_ID:""};'));
const today = Utilities.formatDate(new Date(), '', 'yyyy-MM-dd');
const sheet = rows => ({ getActiveSheet: () => ({ getLastRow: () => rows.length, getLastColumn: () => rows[0].length, getDataRange: () => ({ getValues: () => rows }), getRange: (r, c) => ({ getValue: () => rows[r - 1][c - 1] }) }) });
const sheets = { _InstallLog: sheet([['h', 'h', 'h', 'h', 'h', 'h', 'h', 'h'], ['J', 'A', 'x', today, 1, '', '', '["f1"]']]), _AICheckLog: sheet([['h'], [today + ' 10:00:00']]) };
openNamedSS = n => sheets[n] || null;
backupSystemSheets = () => { backupNames.push(Utilities.formatDate(new Date(), '', 'yyyy-MM-dd') + '_0300'); };
const st = (h, id) => h.items.find(x => x.id === id).status;

// ไม่มีตัวตั้งเวลา · ไม่เคยสำรอง → แดง + มีปุ่มซ่อม
let h = healthCheck(true);
assert.strictEqual(st(h, 'backupTrigger'), 'bad'); assert.strictEqual(st(h, 'backupLast'), 'bad'); assert.strictEqual(st(h, 'security'), 'ok');
assert.strictEqual(h.version, APP_VERSION);
let r = JSON.parse(healthFix({ fix: 'backupTrigger' })._s);
assert.ok(r.ok && st(r, 'backupTrigger') === 'ok', 'กดซ่อมแล้วตั้งเวลาให้');
r = JSON.parse(healthFix({ fix: 'backupNow' })._s);
assert.strictEqual(st(r, 'backupLast'), 'ok', 'กดสำรองตอนนี้แล้วเขียว');

// ตัวตั้งเวลาซ้ำ → selfHeal ลบเอง
triggers.push({ getHandlerFunction: () => 'backupSystemSheets' });
assert.strictEqual(st(healthCheck(true), 'backupTrigger'), 'warn');
const heal1 = selfHeal();
assert.strictEqual(triggers.length, 1, 'ซ่อมตัวเอง: ลบตัวซ้ำ');
assert.ok(heal1.fixed.length === 1 && heal1.bad === 0 && mails.length === 0, 'ไม่มีเรื่องแดง → ไม่ส่งอีเมลรบกวน');

// ล็อกอินไม่บังคับ → แดง · อีเมลการ์ด 1 ครั้ง · คืนถัดไปเรื่องเดิมไม่ส่งซ้ำ
delete props.AUTH_ENFORCE;
assert.strictEqual(selfHeal().mailed, true); assert.strictEqual(mails.length, 1);
assert.ok(/🩺/.test(mails[0].subject) && /ระบบล็อกอิน/.test(mails[0].htmlBody), 'อีเมลบอกเรื่องที่ต้องดู');
assert.strictEqual(selfHeal().mailed, false, 'เรื่องเดิมไม่ส่งซ้ำภายใน 7 วัน');
props.AUTH_ENFORCE = '1';

// อีเมลทดสอบ · โควต้า · ใส่รหัสปลุกบอท
r = JSON.parse(healthFix({ fix: 'mailTest', _who: 'a@planbmedia.co.th' })._s);
assert.ok(r.ok && mails[mails.length - 1].to === 'a@planbmedia.co.th');
r = JSON.parse(healthFix({ fix: 'ghToken', value: 'abc' })._s);
assert.ok(!r.ok && !props.GH_TOKEN, 'รหัสผิดรูปแบบ ไม่บันทึก');
global.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 401, getContentText: () => 'Bad credentials' }) };
r = JSON.parse(healthFix({ fix: 'ghToken', value: 'github_pat_' + 'x'.repeat(40) })._s);
assert.ok(!r.ok && !props.GH_TOKEN, 'รหัสใช้ไม่ได้จริง → ไม่บันทึก');
global.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 204, getContentText: () => '' }) };
r = JSON.parse(healthFix({ fix: 'ghToken', value: 'github_pat_' + 'x'.repeat(40) })._s);
assert.ok(r.ok && props.GH_TOKEN && st(r, 'aibot') === 'ok', 'รหัสใช้ได้ → บันทึก + ปลุกบอท');

// Drive ใกล้เต็ม · บอทไม่ได้ตรวจหลายวัน
DriveApp.getStorageUsed = () => 96e9;
sheets._AICheckLog = sheet([['h'], ['2026-01-01 10:00:00']]);
sheets._InstallLog = sheet([['h', 'h', 'h', 'h', 'h', 'h', 'h', 'h'], ['J', 'A', 'x', '2026-01-05', 1, '', '', '[]']]);
h = healthCheck(true);
assert.strictEqual(st(h, 'drive'), 'bad'); assert.strictEqual(st(h, 'aibot'), 'bad'); assert.strictEqual(st(h, 'index'), 'warn');
assert.ok(JSON.parse(healthFix({ fix: 'xxx' })._s).ok === false);
console.log('ok');
