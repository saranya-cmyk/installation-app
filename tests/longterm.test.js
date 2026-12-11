// [v2.2] ใช้ยาวหลายปี: ข้ามปี · ค้นรูปเฉพาะเดือนของงาน · ไม่ปนรูปปีก่อน · ย้ายบันทึกเก่าไป Archive
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf-8');
const cache = {}, props = {};
global.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => delete cache[k]) }) };
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) };
global.ContentService = { createTextOutput: s => ({ _s: s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } };
const fmt = (d, tz, f) => { const t = new Date(d.getTime() + 7 * 3600000).toISOString();
  return f.replace('yyyy', t.slice(0, 4)).replace('MM', t.slice(5, 7)).replace('dd', t.slice(8, 10)).replace('HH', t.slice(11, 13)).replace('mm', t.slice(14, 16)); };
global.Utilities = { formatDate: fmt, sleep: () => {} };
global.Logger = { log: () => {} };
global.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
global.SpreadsheetApp = { flush() {} };

// Drive จำลอง: root/MM.yyyy/สื่อ/สินค้า/วันที่/CODE/CODE_01.jpg
let seq = 0; const nodes = {}; let visited = 0;
const folder = (name, parent) => { const id = 'F' + (++seq); nodes[id] = { id, name, folder: 1, parent }; return id; };
const file = (name, parent, created) => { const id = 'P' + (++seq); nodes[id] = { id, name, parent, created: created || new Date() }; return id; };
const kids = (pid, f) => Object.values(nodes).filter(n => n.parent === pid && !n.trashed && !!n.folder === !!f);
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
function Fo(id) { return { getId: () => id, getName: () => nodes[id].name, getUrl: () => 'u', getFiles: () => { visited++; return iter(kids(id, 0).map(k => Fi(k.id))); }, getFolders: () => iter(kids(id, 1).map(k => Fo(k.id))) }; }
function Fi(id) { const n = nodes[id]; return { getId: () => id, getName: () => n.name, getMimeType: () => 'image/jpeg', isTrashed: () => !!n.trashed, getDateCreated: () => n.created,
  getParents: () => iter(n.parent ? [Fo(n.parent)] : []), setSharing() {} }; }
global.DriveApp = { getFolderById: id => Fo(id), getFileById: id => { if (!nodes[id]) throw new Error('x'); return Fi(id); }, Access: {}, Permission: {} };
const ROOT = folder('root');
function putPhoto(month, date, code, n) {
  let m = kids(ROOT, 1).find(k => k.name === month); const mid = m ? m.id : folder(month, ROOT);
  const d = folder(date, folder('ป้าย', folder('Billboard', mid))); const c = folder(code, d);
  const ids = []; for (let i = 1; i <= n; i++) ids.push(file(code + '_0' + i + '.jpg', c)); return ids;
}

// ชีทจำลอง
const sheets = {};
function Sheet(rows) { return { rows, getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }), getLastRow: () => rows.length, getLastColumn: () => rows[0].length,
  getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))), getValue: () => (rows[r - 1] || [])[c - 1],
    setValue: v => { rows[r - 1][c - 1] = v; },
    setValues: v => { v.forEach((x, i) => { rows[r - 1 + i] = x.slice(); }); } }),
  deleteRows: (r, n) => rows.splice(r - 1, n), appendRow: x => rows.push(x) }; }
eval(src.replace(/^var CONFIG[\s\S]*?};/m, 'var CONFIG={DRIVE_FOLDER_ID:"' + ROOT + '",ADMIN_EMAIL:"a@x",REPAIR_EMAIL:"",INSTALLERS_SHEET_ID:""};'));
openNamedSS = (name, header) => { if (!sheets[name]) { if (!header) return null; sheets[name] = Sheet([header.slice()]); } const sh = sheets[name]; return { getActiveSheet: () => sh, getId: () => name }; };
const jobRows = [['id', 'name', 'spots', 'created', 'dateStart', 'dateEnd', 'active', 'media']];
getJobSheet = () => Sheet(jobRows);

// ── 1) ข้ามปี ──
const m1 = Object.keys(_monthsRange_('2026-12-28', '2027-01-03'));
assert.deepStrictEqual(m1, ['11.2026', '12.2026', '01.2027', '02.2027', '03.2027'], 'ช่วงงานข้ามปีต้องครอบทั้ง ธ.ค. และ ม.ค.');
assert.deepStrictEqual(Object.keys(_monthsRange_('2027-01-10', '2027-01-20')), ['12.2026', '01.2027', '02.2027', '03.2027']);
assert.ok(Object.keys(_monthsRange_('', '')).length >= 1, 'งานไม่มีวันที่ ต้องไม่ error');

// ── 2) จุดเดียวกัน 3 ปี: ดูรูปต้องได้แค่ของงานนี้ ──
const old2026 = putPhoto('06.2026', '2026-06-02', 'BB01', 3);
putPhoto('06.2027', '2027-06-03', 'BB01', 2);
for (let y = 2026; y <= 2028; y++) for (let mm = 1; mm <= 12; mm++) putPhoto(String(mm).padStart(2, '0') + '.' + y, y + '-' + String(mm).padStart(2, '0') + '-10', 'X' + y + mm, 4);  // รูปจุดอื่นอีก 3 ปี
const new2028 = putPhoto('06.2028', '2028-06-05', 'BB01', 2);
jobRows.push(['J28', 'งาน 2028', '[]', '', '2028-06-01', '2028-06-07', true, 'Billboard']);
jobRows.push(['J26', 'งาน 2026', '[]', '', '2026-06-01', '2026-06-07', true, 'Billboard']);
sheets._InstallLog = Sheet([['jobId', 'code', 'installer', 'date', 'count', 'folderUrl', 'productFolderUrl', 'imgIds'],
  ['J26', 'BB01', 'a', '2026-06-02', 3, '', '', JSON.stringify(old2026)],
  ['J28', 'BB01', 'b', '2028-06-05', 2, '', '', JSON.stringify(new2028)]]);

visited = 0;
let r = JSON.parse(getPhotos({ code: 'BB01', jobId: 'J28' })._s);
assert.deepStrictEqual(r.photos.map(p => p.id).sort(), new2028.slice().sort(), 'ช่างกดลบรูป ต้องเห็นเฉพาะรูปของงานปีนี้');
assert.strictEqual(visited, 0, 'มี Photo Index → ไม่ต้องไล่ Drive เลย');

// งานเก่าไม่มี Photo Index → ไล่เฉพาะเดือนของงาน
sheets._InstallLog.rows.splice(2, 1);
visited = 0;
r = JSON.parse(getPhotos({ code: 'BB01', jobId: 'J28' })._s);
assert.deepStrictEqual(r.photos.map(p => p.id).sort(), new2028.slice().sort(), 'ไม่มี index → ไล่หาเฉพาะเดือนของงาน ไม่ปนปี 2026/2027');
const visitedLimited = visited;
visited = 0; findPhotoEntries('BB01'); const visitedAll = visited;
assert.ok(visitedLimited * 4 < visitedAll, 'ต้องเปิดโฟลเดอร์น้อยกว่าไล่ทั้ง Drive มาก (' + visitedLimited + ' vs ' + visitedAll + ')');
assert.strictEqual(latestPhotoEntries('BB01', _monthsRange_('2026-06-01', '2026-06-07')).length, 3, 'PDF งานเก่ายังหารูปของปีนั้นเจอ');

// ── 3) ย้ายบันทึกเก่ากว่า 13 เดือนไป Archive ──
const day = n => fmt(new Date(Date.now() - n * 86400000), '', 'yyyy-MM-dd HH:mm:ss');
sheets._AICheckLog = Sheet([AI_LOG_HEADER.slice()]);
[900, 700, 500, 401, 300, 10].forEach((n, i) => sheets._AICheckLog.rows.push([day(n), 'J', 'C', 'f' + i, 'ok', '', 0, '', '', '']));
sheets._AuditLog = Sheet([['เวลา', 'ใคร', 'ทำอะไร', 'รายละเอียด'], [new Date(Date.now() - 800 * 864e5), 'a', 'x', ''], [new Date(), 'a', 'y', '']]);
const moved = archiveOldLogs();
assert.strictEqual(moved._AICheckLog, 4); assert.strictEqual(moved._AuditLog, 1);
assert.strictEqual(sheets._AICheckLog.rows.length, 3, 'เหลือหัวตาราง + 2 แถวล่าสุด');
assert.strictEqual(sheets._Archive_AICheckLog.rows.length, 5, 'ข้อมูลไม่หาย ย้ายไป Archive');
assert.ok(props.AI_ARCHIVED_BEFORE, 'จำวันตัด เพื่อไม่ให้ AI ตรวจรูปเก่าซ้ำ');
assert.strictEqual(archiveOldLogs()._AICheckLog, 0, 'รันซ้ำไม่ย้ายซ้ำ');
// รูปที่ติดตั้งก่อนวันตัด ไม่ถูกนับเป็นรอตรวจ
props.AI_ARCHIVED_BEFORE = '2027-01-01';
const idx = _aiPhotoIndex();
assert.ok(!idx[old2026[0]], 'รูปปี 2026 (ก่อนวันตัด) ไม่กลับมารอตรวจ');
console.log('ok');
