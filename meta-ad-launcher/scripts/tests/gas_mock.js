/* A small fake of the Apps Script services Code.gs uses (Sheets, Drive, UrlFetch, Properties, Lock, Triggers, Utilities), for JXA tests.
   Meta is faked by META.handle(method, path, params) -> {code, body}; every call is kept in META.calls. Nothing here talks to the internet.
   Like Sheets: a script write (setValue, setValues) into a strict dropdown or checkbox cell is refused, a range must lie inside the grid,
   and a checkbox rule gives an empty cell the value FALSE at once, however the rule got there (as a real sheet does).
   Clearing a cell that still has its checkbox leaves FALSE (the careful side).
   sh.set() and setRow() write the way the Sheets API (another tool) does: unchecked, growing the grid, under the last row that holds a value. */
var __off = 0, __realNow = Date.now;
Date.now = function () { return __realNow() + __off; };
function MockRange(sh, r, c, nr, nc) {
  this.sh = sh; this.r = r; this.c = c; this.nr = nr == null ? 1 : nr; this.nc = nc == null ? 1 : nc;
  if (!(this.r >= 1 && this.c >= 1 && this.nr >= 1 && this.nc >= 1)) throw new Error("bad range (" + [r, c, nr, nc].join(", ") + ") on " + sh.name);
}
MockRange.prototype.inGrid = function (what) {
  if (this.r + this.nr - 1 > this.sh.maxRows || this.c + this.nc - 1 > this.sh.maxCols) throw new Error(what + ": (" + [this.r, this.c, this.nr, this.nc].join(", ") + ") is outside the grid of " + this.sh.name);
  return this;
};
MockRange.prototype.each = function (fn) { for (var i = 0; i < this.nr; i++) for (var j = 0; j < this.nc; j++) fn.call(this, this.r + i, this.c + j, i, j); return this; };
MockRange.prototype.getValues = function () { this.inGrid("getValues"); var out = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); out.push(row); } return out; };
MockRange.prototype.setValues = function (v) {
  if (v.length !== this.nr || v.some(function (row) { return row.length !== this.nc; }, this)) throw new Error("setValues: the data doesn't match the range (" + [this.r, this.c, this.nr, this.nc].join(", ") + ") on " + this.sh.name);
  this.each(function (r, c, i, j) { this.sh.write(r, c, v[i][j]); });
  return this;
};
MockRange.prototype.getValue = function () { this.inGrid("getValue"); return this.sh.get(this.r, this.c); };
MockRange.prototype.setValue = function (v) { this.each(function (r, c) { this.sh.write(r, c, v); }); return this; };
MockRange.prototype.clearContent = function () { this.inGrid("clearContent"); this.each(function (r, c) { if (this.sh.get(r, c) !== "") this.sh.set(r, c, (this.sh.rules[c + ":" + r] || {}).checkbox ? false : ""); }); return this; };
MockRange.prototype.insertCheckboxes = function () { var box = SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build(); this.setDataValidation(box); this.each(function (r, c) { this.sh.set(r, c, false); }); return this; };
MockRange.prototype.getDataValidations = function () { this.inGrid("getDataValidations"); var out = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) row.push(this.sh.rules[(this.c + j) + ":" + (this.r + i)] || null); out.push(row); } return out; };
MockRange.prototype.setDataValidation = function (rule) { this.inGrid("setDataValidation"); this.sh.ruleWrites++; this.each(function (r, c) { this.sh.rule(r, c, rule); }); return this; };
MockRange.prototype.setDataValidations = function (rules) {
  this.inGrid("setDataValidations");
  if (rules.length !== this.nr || rules.some(function (row) { return row.length !== this.nc; }, this)) throw new Error("setDataValidations: the rules don't match the range");
  this.sh.ruleWrites++;
  this.each(function (r, c, i, j) { this.sh.rule(r, c, rules[i][j]); });
  return this;
};
MockRange.prototype.getDataValidation = function () { return this.sh.rules[this.c + ":" + this.r] || null; };
MockRange.prototype.clearDataValidations = function () { this.inGrid("clearDataValidations"); this.each(function (r, c) { this.sh.rule(r, c, null); }); return this; };
MockRange.prototype.getSheet = function () { return this.sh; };
MockRange.prototype.getRow = function () { return this.r; };
MockRange.prototype.getColumn = function () { return this.c; };
MockRange.prototype.getLastRow = function () { return this.r + this.nr - 1; };
MockRange.prototype.getLastColumn = function () { return this.c + this.nc - 1; };
MockRange.prototype.getNumRows = function () { return this.nr; };
MockRange.prototype.getNumColumns = function () { return this.nc; };
["setFontWeight", "setBackground", "setNote"].forEach(function (m) { MockRange.prototype[m] = function () { return this; }; });
function MockSheet(name) { this.name = name; this.cells = []; this.maxRows = 1000; this.maxCols = 26; this.rules = {}; this.checkCols = {}; this.hidden = false; this.frozen = 0; this.ruleWrites = 0; }
MockSheet.prototype.get = function (r, c) { var row = this.cells[r - 1]; var v = row ? row[c - 1] : undefined; return v === undefined ? "" : v; };
MockSheet.prototype.set = function (r, c, v) { while (this.cells.length < r) this.cells.push([]); var row = this.cells[r - 1]; while (row.length < c) row.push(""); row[c - 1] = v; if (r > this.maxRows) this.maxRows = r; if (c > this.maxCols) this.maxCols = c; };
/* a script's write: Sheets refuses a value that a strict rule doesn't allow */
MockSheet.prototype.write = function (r, c, v) {
  if (typeof v === "string" && v.charAt(0) === "'") v = v.slice(1);   /* a leading apostrophe only says "keep this as text" */
  var rule = this.rules[c + ":" + r];
  if (rule && rule.allowInvalid === false && v !== "" && v != null && (rule.checkbox ? typeof v !== "boolean" : rule.list ? rule.list.indexOf(String(v)) < 0 : false)) throw new Error("The data you entered in " + this.name + " row " + r + " column " + c + " violates the data validation rules set on this cell.");
  this.set(r, c, v);
};
MockSheet.prototype.rule = function (r, c, rule) {
  if (!rule) { delete this.rules[c + ":" + r]; return; }
  this.rules[c + ":" + r] = rule;
  if (rule.checkbox) { this.checkCols[c] = true; if (this.get(r, c) === "" && r <= this.maxRows) { var grid = [this.maxRows, this.maxCols]; this.set(r, c, false); this.maxRows = grid[0]; this.maxCols = grid[1]; } }
};
/* rows from `from` down move by `by`; with a negative `by` the rows in between are dropped */
MockSheet.prototype.shiftRules = function (from, by) {
  var out = {}, old = this.rules;
  Object.keys(old).forEach(function (k) { var p = k.split(":"), r = +p[1]; if (r < from) out[k] = old[k]; else if (by > 0 || r >= from - by) out[p[0] + ":" + (r + by)] = old[k]; });
  this.rules = out;
};
MockSheet.prototype.getName = function () { return this.name; };
MockSheet.prototype.getParent = function () { return SS; };
MockSheet.prototype.getLastRow = function () { for (var i = this.cells.length; i > 0; i--) if (this.cells[i - 1].some(function (v) { return v !== "" && v != null; })) return i; return 0; };
MockSheet.prototype.getLastColumn = function () { var m = 0; this.cells.forEach(function (row) { for (var j = row.length; j > 0; j--) if (row[j - 1] !== "" && row[j - 1] != null) { m = Math.max(m, j); break; } }); return m; };
MockSheet.prototype.getMaxRows = function () { return this.maxRows; };
MockSheet.prototype.getMaxColumns = function () { return this.maxCols; };
MockSheet.prototype.insertColumnsAfter = function (a, n) { this.maxCols += n; };
MockSheet.prototype.insertRowsAfter = function (after, n) {
  if (!(after >= 1 && after <= this.maxRows && n >= 1)) throw new Error("insertRowsAfter(" + after + ", " + n + ") on " + this.name);
  if (after < this.cells.length) { var blank = []; for (var i = 0; i < n; i++) blank.push([]); this.cells = this.cells.slice(0, after).concat(blank, this.cells.slice(after)); }
  this.shiftRules(after + 1, n); this.maxRows += n;
};
MockSheet.prototype.deleteRows = function (start, n) {
  if (!(start >= 1 && n >= 1 && start + n - 1 <= this.maxRows)) throw new Error("deleteRows(" + start + ", " + n + ") on " + this.name);
  if (start <= this.frozen + 1 && start + n - 1 >= this.maxRows) throw new Error("Sorry, it is not possible to delete all non-frozen rows.");
  this.cells.splice(start - 1, n); this.shiftRules(start, -n); this.maxRows -= n;
};
MockSheet.prototype.getRange = function (r, c, nr, nc) { return new MockRange(this, r, c, nr, nc); };
MockSheet.prototype.getDataRange = function () { return new MockRange(this, 1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); };
/* appendRow reads its values as typed, so a leading apostrophe keeps a number as text (like setValue) */
MockSheet.prototype.appendRow = function (v) { var r = this.getLastRow() + 1; v.forEach(function (x, j) { this.set(r, j + 1, typeof x === "string" && x.charAt(0) === "'" ? x.slice(1) : x); }, this); };
MockSheet.prototype.clear = function () { this.cells = []; this.rules = {}; };
MockSheet.prototype.setFrozenRows = function (n) { this.frozen = n; };
MockSheet.prototype.setColumnWidth = function () {};
MockSheet.prototype.hideSheet = function () { this.hidden = true; return this; };
MockSheet.prototype.isSheetHidden = function () { return this.hidden; };
MockSheet.prototype.rows = function () { return this.getDataRange().getValues(); };
var SS = { sheets: [new MockSheet("Sheet1")], toasts: [], active: null,
  getSheetByName: function (n) { return this.sheets.filter(function (s) { return s.name === n; })[0] || null; },
  insertSheet: function (n) { var s = new MockSheet(n); this.sheets.push(s); this.active = s; return s; },
  getSheets: function () { return this.sheets; },
  deleteSheet: function (s) { this.sheets = this.sheets.filter(function (x) { return x !== s; }); if (this.active === s) this.active = null; },
  getActiveSheet: function () { return this.active || this.sheets[0]; },
  setActiveSheet: function (s) { this.active = s; return s; },
  getSpreadsheetTimeZone: function () { return "Europe/Amsterdam"; },
  toast: function (m) { this.toasts.push(m); } };
var UI = { prompts: [], alerts: [], answers: [], ButtonSet: { OK_CANCEL: 1, YES_NO: 2 }, Button: { OK: "OK", CANCEL: "CANCEL", YES: "YES", NO: "NO" },
  createMenu: function () { var m = { addItem: function () { return m; }, addSeparator: function () { return m; }, addToUi: function () {} }; return m; },
  prompt: function (t) { var a = this.prompts.shift(); return { getSelectedButton: function () { return a == null ? "CANCEL" : "OK"; }, getResponseText: function () { return a || ""; } }; },
  /* alert(text) or alert(title, text, buttons): the text is kept; a question takes the next queued answer (none queued = closed without answering) */
  alert: function (a, b, buttons) { this.alerts.push(b == null ? a : a + " | " + b); return buttons ? (this.answers.length ? this.answers.shift() : "CLOSE") : "OK"; } };
/* a rule keeps .list / .range / .allowInvalid / .checkbox as plain fields; the getters are the ones Apps Script has */
function MockRule() {}
MockRule.prototype.getCriteriaType = function () { return this.checkbox ? "CHECKBOX" : this.range ? "VALUE_IN_RANGE" : "VALUE_IN_LIST"; };
MockRule.prototype.getCriteriaValues = function () { return this.checkbox ? [] : [this.range || this.list, true]; };
MockRule.prototype.getAllowInvalid = function () { return this.allowInvalid !== false; };
var SpreadsheetApp = { getActive: function () { return SS; }, getUi: function () { return UI; }, flush: function () {},
  DataValidationCriteria: { VALUE_IN_RANGE: "VALUE_IN_RANGE", VALUE_IN_LIST: "VALUE_IN_LIST", CHECKBOX: "CHECKBOX" },
  newDataValidation: function () { var r = new MockRule(); var b = { requireValueInList: function (v) { r.list = v; return b; }, requireValueInRange: function (rg) { r.range = rg; return b; }, requireCheckbox: function () { r.checkbox = true; return b; }, setAllowInvalid: function (x) { r.allowInvalid = x; return b; }, build: function () { return r; } }; return b; } };
var PROPS = {};
var PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return PROPS[k] == null ? null : PROPS[k]; }, setProperty: function (k, v) { PROPS[k] = v; }, deleteProperty: function (k) { delete PROPS[k]; } }; } };
var LOCK = { busy: false, taken: 0 };
var LockService = { getDocumentLock: function () { return { tryLock: function () { if (LOCK.busy) return false; LOCK.taken++; return true; }, releaseLock: function () {} }; } };
/* timers: ScriptApp.getProjectTriggers() gives only the signed-in person's own, as in Apps Script */
var TRIGGERS = [];
var ScriptApp = { getProjectTriggers: function () { return TRIGGERS.slice(); }, deleteTrigger: function (t) { TRIGGERS = TRIGGERS.filter(function (x) { return x !== t; }); },
  newTrigger: function (fn) { var t = { fn: fn, kind: "", every: 0, getHandlerFunction: function () { return fn; } };
    var b = { timeBased: function () { t.kind = "time"; return b; }, everyMinutes: function (n) { t.every = n; return b; }, everyDays: function (n) { t.every = n * 1440; return b; },
      create: function () { TRIGGERS.push(t); return t; } }; return b; } };
var Session = { getActiveUser: function () { return { getEmail: function () { return "alex@northwind.nl"; } }; } };
function blob(bytes, mime, name) { return { getBytes: function () { return bytes; }, getContentType: function () { return mime; }, getName: function () { return name; }, isBlob: true }; }
var Utilities = { sleep: function (ms) { __off += ms; }, base64Encode: function (b) { return "B64(" + b.length + ")"; },
  computeHmacSha256Signature: function () { return [1, -1, 16]; }, newBlob: function (b, m, n) { return blob(b, m, n); },
  getUuid: function () { return "uuid-" + (++Utilities._n); }, _n: 0,
  /* the part of Java's date patterns Code.gs uses: yyyy MM dd HH mm ss, Z ("+0100") and 'quoted text' */
  formatDate: function (date, tz, pattern) {
    var p = {}, pad = function (n) { return (n < 10 ? "0" : "") + n; };
    new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    if (p.hour === "24") p.hour = "00";
    var off = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000) / 60000), a = Math.abs(off);
    var map = { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second, Z: (off < 0 ? "-" : "+") + pad(Math.floor(a / 60)) + pad(a % 60) };
    return pattern.replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss|Z/g, function (m, lit) { return lit != null ? lit : map[m]; });
  } };
var DRIVE = {};
/* Drive files: DRIVE[id] = {mime, name, size} */
var DriveApp = {
  getFileById: function (id) { var f = DRIVE[id]; if (!f) throw new Error("not found"); return { getMimeType: function () { return f.mime; }, getSize: function () { return f.size || 1000; }, getName: function () { return f.name; }, getBlob: function () { return blob([1, 2, 3], f.mime, f.name); } }; } };
var META = { calls: [], handle: null };
function parseQuery(q) { var o = {}; (q || "").split("&").forEach(function (kv) { if (!kv) return; var i = kv.indexOf("="); o[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); }); return o; }
var UrlFetchApp = { fetch: function (url, o) {
  o = o || { method: "get" };
  var m = /^https:\/\/graph(-video)?\.facebook\.com\/(v[\d.]+)\/([^?]*)(?:\?(.*))?$/.exec(url);
  if (!m && /^https:\/\/scontent/.test(url)) { META.downloads = (META.downloads || []).concat([url]); return { getResponseCode: function () { return 200; }, getBlob: function () { return blob([9, 9, 9, 9], "image/jpeg", "thumb.jpg"); } }; }
  if (!m) throw new Error("unexpected url " + url);
  var params = o.method === "get" ? parseQuery(m[4]) : o.payload;
  var call = { method: (o.method || "get").toUpperCase(), video: !!m[1], version: m[2], path: m[3], params: params, headers: o.headers || {} };
  META.calls.push(call);
  var r = META.handle(call.method, call.path, params, call) || { code: 404, body: { error: { message: "no fake for " + call.path, code: 803 } } };
  return { getResponseCode: function () { return r.code || 200; }, getContentText: function () { return JSON.stringify(r.body); } };
} };
function J(s) { try { return typeof s === "string" ? JSON.parse(s) : s; } catch (e) { return s; } }
function tab(name) { return SS.getSheetByName(name); }
function setRow(sheetName, cols, values) { var sh = tab(sheetName), h = sh.rows()[0], idx = colIndex(h, cols), r = sh.getLastRow() + 1; Object.keys(values).forEach(function (k) { sh.set(r, idx[k] + 1, values[k]); }); return r; }
function cell(sheetName, cols, r, k) { var sh = tab(sheetName), idx = colIndex(sh.rows()[0], cols); return sh.get(r, idx[k] + 1); }
function callsTo(path) { return META.calls.filter(function (c) { return typeof path === "string" ? c.path === path : path.test(c.path); }); }
/* what a cell's dropdown offers: the rule's list, or the filled cells of the range it points at; null without a dropdown */
function ruleAt(sheetName, cols, r, k) { var sh = tab(sheetName), idx = colIndex(sh.rows()[0], cols); return sh.rules[(idx[k] + 1) + ":" + r] || null; }
function optionsAt(sheetName, cols, r, k) {
  var rule = ruleAt(sheetName, cols, r, k);
  if (!rule || rule.checkbox) return null;
  return rule.list ? rule.list.slice() : rule.range.getValues().map(function (x) { return x[0]; }).filter(function (x) { return x !== ""; });
}
