// [v2.4] ⚙️ ตั้งค่าในแอป
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf-8');
const cache = {}, props = {};
global.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => delete cache[k]) }) };
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) };
global.ContentService = { createTextOutput: s => ({ _s: s, getContent: () => s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } };
global.Utilities = { formatDate: d => d.toISOString(), sleep() {} };
global.Logger = { log() {} };
global.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
global.SpreadsheetApp = { openById: () => { throw new Error('no'); } };
eval(src.replace(/^var CONFIG[\s\S]*?};/m, 'var CONFIG={DRIVE_FOLDER_ID:"R",ADMIN_EMAIL:"saranya@planbmedia.co.th",REPAIR_EMAIL:"old@planbmedia.co.th",INSTALLERS_SHEET_ID:""};'));
// ชีทรายชื่อช่าง (คอลัมน์ B เป็นเบอร์โทร ต้องไม่ถูกแตะ)
const grid = [['ชื่อช่าง', 'เบอร์'], ['สมชาย', '081'], ['สมศักดิ์', '082'], ['เก่า', '083']];
const sh = { getRange: (r, c, nr, nc) => ({ getValue: () => (grid[r - 1] || [])[c - 1], setValue: v => { (grid[r - 1] = grid[r - 1] || [])[c - 1] = v; },
    clearContent: () => { for (let i = 0; i < (nr || 1); i++) if (grid[r - 1 + i]) grid[r - 1 + i][c - 1] = ''; },
    setValues: v => v.forEach((x, i) => { (grid[r - 1 + i] = grid[r - 1 + i] || [])[c - 1] = x[0]; }) }),
  getLastRow: () => grid.length, getDataRange: () => ({ getValues: () => grid.map(r => r.slice()) }) };
openNamedSS = () => ({ getActiveSheet: () => sh, getUrl: () => 'sheet-url' });
getBig_ = (c, k) => cache[k]; putBig_ = (c, k, v) => { cache[k] = v; };
const get = () => JSON.parse(settingsGet()._s);
const set = b => JSON.parse(settingsSet(b)._s);

let d = get();
assert.deepStrictEqual(d.installers, ['สมชาย', 'สมศักดิ์', 'เก่า']);
assert.strictEqual(d.repairEmail, undefined, '[v2.5] เอาช่องอีเมลทีมซ่อมออก (ไม่มีฟีเจอร์ไหนใช้)');
assert.strictEqual(d.techDeleteHours, 72); assert.deepStrictEqual(d.ai, { blur: 0.8, dark: 0.45, tilt: 0.8 });

d = set({ installers: ['สมชาย', '  สมหญิง  ', '', 'สมชาย', 'ใหม่ คนที่ 2'] });
assert.ok(d.ok); assert.deepStrictEqual(d.installers, ['สมชาย', 'สมหญิง', 'ใหม่ คนที่ 2'], 'ตัดช่องว่าง/ชื่อซ้ำ/บรรทัดว่าง');
assert.strictEqual(grid[0][0], 'ชื่อช่าง', 'หัวตารางยังอยู่'); assert.strictEqual(grid[3][1], '083', 'คอลัมน์อื่นในชีทไม่ถูกแตะ');
assert.strictEqual(grid[4] === undefined || grid[4][0] === '', true);

assert.strictEqual(set({ techDeleteHours: 0 }).ok, false); assert.strictEqual(set({ techDeleteHours: 24 }).techDeleteHours, 24);
assert.strictEqual(_setNum_('techDeleteHours', 72, 1, 720), 24);
props.SET_techDeleteHours = 'abc'; assert.strictEqual(_setNum_('techDeleteHours', 72, 1, 720), 72, 'ค่าเสีย → ใช้ค่าเริ่มต้น ระบบไม่พัง');

assert.strictEqual(set({ ai: { blur: 1.5 } }).ok, false);
d = set({ ai: { blur: 0.9, dark: 0.351, tilt: 0.7 } });
assert.deepStrictEqual(d.ai, { blur: 0.9, dark: 0.35, tilt: 0.7 }); assert.ok(/ความไว AI/.test(d.msg));
// ช่างลบรูป: ใช้ชั่วโมงจากตั้งค่า
props.AUTH_ENFORCE = '1'; props.SET_techDeleteHours = '2';
const trashed = []; DriveApp = { getFileById: id => ({ getName: () => 'A1_' + id, getDateCreated: () => new Date(Date.now() - 3 * 3600000), setTrashed: () => trashed.push(id) }) };
_jobCodeImgIds_ = () => ({ x: 1 });
deletePhotosFn({ code: 'A1', jobId: 'J', fileIds: ['x'], _role: '' });
assert.strictEqual(trashed.length, 0, 'ตั้ง 2 ชม. → รูป 3 ชม. ช่างลบไม่ได้');
props.SET_techDeleteHours = '5'; deletePhotosFn({ code: 'A1', jobId: 'J', fileIds: ['x'], _role: '' });
assert.strictEqual(trashed.length, 1, 'ตั้ง 5 ชม. → ลบได้');
assert.ok(AUDIT_ACTIONS.settingsSet && !AUTH_PUBLIC.settingsSet && !AUTH_PUBLIC.settingsGet, 'ตั้งค่าได้เฉพาะแอดมิน + บันทึกว่าใครแก้');
// [v2.5] ผลรอตรวจ AI จำไว้ 60 วิ แต่ล้างทันทีเมื่อข้อมูลรูปเปลี่ยน
let builds = 0; _aiPendingData_ = () => { builds++; return { pending: [], flags: [], aiMin: _aiMin_() }; };
aiPending({}); aiPending({}); assert.strictEqual(builds, 1, 'เรียกซ้ำภายใน 60 วิ ไม่อ่านชีทใหม่');
bustCache(['resp_ilog', 'resp_ilog_J']); aiPending({}); assert.strictEqual(builds, 2, 'รูปเข้าใหม่ → คำนวณใหม่ทันที');
set({ ai: { blur: 0.85 } }); assert.strictEqual(JSON.parse(aiPending({})._s).aiMin.blur, 0.85, 'เปลี่ยนความไว AI → มีผลทันที');
_aiPendingData_ = () => ({ pending: [], flags: [], error: 'x' }); bustCache(['resp_aip']); aiPending({}); builds = 0;
_aiPendingData_ = () => { builds++; return { pending: [], flags: [] }; }; aiPending({}); assert.strictEqual(builds, 1, 'ผลที่ error ไม่ถูกจำไว้');
assert.ok(typeof getPhotoThumbs === 'undefined' && typeof reportRepair === 'undefined' && typeof uploadDone === 'undefined', 'ฟังก์ชันที่ไม่มีใครใช้ถูกลบแล้ว');
// [v2.8] LIFF ID สำหรับส่งการ์ด LINE
assert.strictEqual(set({ liffId: 'abc' }).ok, false, 'LIFF ID ผิดรูปแบบไม่บันทึก');
assert.strictEqual(set({ liffId: 'https://liff.line.me/2001234567-AbCdEfGh?x=1' }).liffId, '2001234567-AbCdEfGh', 'วางลิงก์ LIFF ทั้งเส้นก็ได้');
assert.strictEqual(set({ liffId: '' }).liffId, '', 'เว้นว่าง = ปิด กลับไปส่งข้อความ + ลิงก์');
console.log('ok');
