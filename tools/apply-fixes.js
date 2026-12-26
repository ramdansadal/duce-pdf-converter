// One-time patch. Run from the repo root: node tools/apply-fixes.js
// Every target is checked first; nothing is written if any check fails.
const fs = require("fs");
const path = require("path");

// Tunables
const HOUR_PX = 64;            // calendar hour height
const PHONE_MAX_PX = 760;      // below this width, List view is the default
const CHIP_BOX_PX = 320;       // course picker height
const CACHE = "duce-pdf-converter-v15";

const root = path.join(__dirname, "..");
const out = {};
const errors = [];
const read = f => out[f] !== undefined ? out[f] : (out[f] = fs.readFileSync(path.join(root, f), "utf8"));

function rep(file, find, put) {
  const s = read(file);
  if (s.indexOf(find) === -1) { errors.push(file + ": not found: " + find); return; }
  out[file] = s.split(find).join(put);
}

// Data typos
rep("duce-data.json", '"zl12"', '"ZL121"');
rep("duce-data.json", '"MT228/MT1 20"', '"MT228/MT120"');

const H = "index.html";

// Cards show the chosen course code, not the raw timetable text
rep(H, "esc(s.rawCourse)", "esc(s.baseCourse)");
rep(H, "esc(cand.rawCourse)", "esc(cand.baseCourse)");
rep(H, 's.rawCourse + " (" + s.type', 's.baseCourse + " (" + s.type');

// Stable session IDs, with migration of pins saved under the old numbers
rep(H, "var solvedPatterns = [];", "var solvedPatterns = [];\nvar legacyIds = {};");
rep(H, "var sessObj = {", 'var stableId = ["s", v, d, s[0], s[1], s[2], tok.base, tok.group || ""].join("|");\n          legacyIds["pdf_" + (seq++)] = stableId;\n          var sessObj = {');
rep(H, 'id: "pdf_" + (seq++),', "id: stableId,");
rep(H, "if (!hasData) return;", "if (!hasData) return;\n  plannerState.pinnedSessionIds = plannerState.pinnedSessionIds.map(function(id){ return legacyIds[id] || id; });");

// A combined class (MT120 and MT228 together) must not clash with itself
rep(H, "return a.day === b.day && a.start < b.end && b.start < a.end;",
  'if (a.source === "pdf" && b.source === "pdf" && a.baseCourse !== b.baseCourse && a.rawCourse === b.rawCourse && a.venue === b.venue && a.day === b.day && a.start === b.start && a.end === b.end && a.type === b.type) return false;\n  return a.day === b.day && a.start < b.end && b.start < a.end;');

// Layout
rep(H, 'plannerState.viewMode || "calendar"', 'plannerState.viewMode || (window.innerWidth < ' + PHONE_MAX_PX + ' ? "list" : "calendar")');
rep(H, "var HOUR_H = 52;", "var HOUR_H = " + HOUR_PX + ";");
rep(H, "--hour-h:52px;", "--hour-h:" + HOUR_PX + "px;");
rep(H, "max-height:220px;overflow-y:auto;margin-top:8px", "max-height:" + CHIP_BOX_PX + "px;overflow-y:auto;margin-top:8px");

// Plain wording
rep(H, "'<span class=\"course-chip-cnt\">(' + courseIndex[code].totalCount + ')</span>' +", "'' +");
rep(H, ">Pick ' + k + ' / week</option>'", ">Attend ' + k + ' per week</option>'");
rep(H, ">Skip Category</option>", ">Do not attend</option>");
rep(H, "Any Stream (Auto-resolve clashes)", "Any group");
rep(H, " (+20)", "");
rep(H, "Select Courses &amp; Attendance Rules", "Choose your courses");
rep(H, "Generate Patterns", "Show timetables");

// Manual class form starts collapsed
rep(H, '<div class="manual-form">', '<details><summary class="pin-slots-summary">+ Add a class that is not listed</summary>\n      <div class="manual-form">');
rep(H, '<div class="file-list" id="manual-list"></div>', '</details>\n      <div class="file-list" id="manual-list"></div>');

// Move PDF upload to the bottom, collapsed
const block = read(H).match(/ *<!-- Timetable Source[\s\S]*?<\/section>/);
if (!block || read(H).indexOf("</main>") === -1) errors.push("index.html: source card not found");
else {
  out[H] = out[H].replace(block[0], "").replace("</main>",
    () => '</main>\n  <details>\n  <summary class="pin-slots-summary">More: upload a different timetable</summary>\n' + block[0] + "\n  </details>");
}

// Service worker: cache only good responses, new cache name
rep("sw.js", 'var C="duce-pdf-converter-v13";', 'var C="' + CACHE + '";');
rep("sw.js", "var c=r.clone();caches.open(C).then(function(x){x.put(e.request,c)});return r",
  'if(r.ok&&e.request.method==="GET"){var c=r.clone();caches.open(C).then(function(x){x.put(e.request,c)})}return r');

// Syntax and JSON checks before writing
if (!errors.length) {
  try {
    JSON.parse(out["duce-data.json"]);
    new Function(out[H].match(/<script>([\s\S]*)<\/script>/)[1]);
    new Function(out["sw.js"]);
  } catch (e) { errors.push("check failed: " + e.message); }
}

if (errors.length) {
  console.error("Nothing changed.\n" + errors.join("\n"));
  process.exit(1);
}
for (const f in out) fs.writeFileSync(path.join(root, f), out[f]);
console.log("Patched: " + Object.keys(out).join(", "));
