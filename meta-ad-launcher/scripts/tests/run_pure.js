/* run_pure.js - run DOM-free page logic and its tests with macOS JavaScriptCore (no Node needed).
 *
 * usage: osascript -l JavaScript run_pure.js PAGE.html TEST.js [MORE_TESTS.js ...]
 *        osascript -l JavaScript run_pure.js logic.js TEST.js           (a plain .js file is loaded whole)
 *
 * From PAGE.html it loads only the text between the markers
 *     /* PURE:START ...      and      /* PURE:END *\/
 * so keep every function you want to test (dates, parsing, templates, planning) between them,
 * with no DOM, window, localStorage or claude.use inside.
 *
 * The test files run in the same global scope and get these helpers:
 *   ok(label, got, want)       deep-equal via JSON.stringify
 *   check(label, cond, extra)  truthy check; extra is shown when it fails
 *   section(name)              a heading line
 *   read(path)                 a file's text; paths are relative to the test file's folder
 *   json(path)                 read + JSON.parse
 *   TEST_DIR                   the test file's folder
 * Set FAKE_NOW=2026-10-26T10:00:00 in the environment to pin new Date() / Date.now().
 *
 * Prints one line per check and a summary; exits 1 when anything failed or threw.
 * JavaScriptCore has no setTimeout, fetch, DOM or structuredClone: pure code must not need them.
 */
ObjC.import("Foundation");
ObjC.import("stdlib");

function run(argv) {
  var lines = [], fails = 0, passes = 0;
  function say(s) { lines.push(String(s)); }
  function write(s) { $.NSFileHandle.fileHandleWithStandardOutput.writeData($(s + "\n").dataUsingEncoding($.NSUTF8StringEncoding)); }
  function readAbs(p) {
    var s = $.NSString.stringWithContentsOfFileEncodingError($(p).stringByStandardizingPath, $.NSUTF8StringEncoding, null);
    if (!s || s.isNil && s.isNil()) throw new Error("can't read " + p);
    return s.js;
  }
  function dirOf(p) { return $(p).stringByStandardizingPath.stringByDeletingLastPathComponent.js; }
  function abs(p) { var s = String(p); if (s.charAt(0) === "/") return s; return $.NSFileManager.defaultManager.currentDirectoryPath.js + "/" + s; }
  if (argv.length < 2) { write("usage: osascript -l JavaScript run_pure.js PAGE.html|logic.js TEST.js [...]"); $.exit(2); }

  var G = (0, eval)("this"), src = readAbs(abs(argv[0]));
  if (/\.html?$/i.test(argv[0])) {
    var a = src.indexOf("/* PURE:START"), b = src.indexOf("/* PURE:END */");
    if (a < 0 || b < a) { write("no /* PURE:START ... /* PURE:END */ section in " + argv[0]); $.exit(2); }
    src = src.slice(a, b);
  }
  var env = $.NSProcessInfo.processInfo.environment, fake = env.objectForKey("FAKE_NOW");
  var indirect = eval;
  if (fake && fake.js) {
    indirect("(function () { var R = Date, off = R.parse(" + JSON.stringify(fake.js) + ") - R.now();" +
      " class D extends R { constructor(...a) { if (a.length === 0) super(R.now() + off); else super(...a); } static now() { return R.now() + off; } }" +
      " Date = D; })();");
  }
  try { indirect(src); } catch (e) { write("ERROR loading the pure code: " + e + (e.line ? " (line " + e.line + " of the section)" : "")); $.exit(1); }

  G.ok = function (label, got, want) {
    var g = JSON.stringify(got), w = JSON.stringify(want), c = g === w;
    if (c) passes++; else fails++;
    say((c ? "ok   " : "FAIL ") + label + (c ? "" : "\n     got  " + g + "\n     want " + w));
    return c;
  };
  G.check = function (label, cond, extra) {
    if (cond) passes++; else fails++;
    say((cond ? "ok   " : "FAIL ") + label + (cond || extra == null ? "" : "\n     " + (typeof extra === "string" ? extra : JSON.stringify(extra))));
    return !!cond;
  };
  G.section = function (name) { say("--- " + name); };
  for (var i = 1; i < argv.length; i++) {
    var testPath = abs(argv[i]);
    G.TEST_DIR = dirOf(testPath);
    G.read = function (p) { return readAbs(String(p).charAt(0) === "/" ? p : G.TEST_DIR + "/" + p); };
    G.json = function (p) { return JSON.parse(G.read(p)); };
    if (argv.length > 2) say("=== " + argv[i]);
    try { indirect(readAbs(testPath)); } catch (e) { fails++; say("ERROR in " + argv[i] + ": " + e + (e.line ? " (line " + e.line + ")" : "")); }
  }
  say(fails ? fails + " FAILED, " + passes + " passed" : "all " + passes + " passed");
  write(lines.join("\n"));
  $.exit(fails ? 1 : 0);
}
