// The PSP theme's sources, kept apart from ThemeHub's own:
//   new/      files that ThemeHub does not have, at the place they have in its tree
//   patches/  one small patch for each file of ThemeHub that is changed
//
//   node themehub/source.mjs apply <checkout>   ThemeHub at the commit below → with the theme's sources
//   node themehub/source.mjs save <checkout>    the work done in that checkout → back into this folder
//   node themehub/source.mjs check <checkout>   is this folder the same as the checkout?
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "47299af"; // ThemeHub 1.10.12
const WATCHED = ["src", "tests", "preview/main.tsx"];
const here = dirname(fileURLToPath(import.meta.url)), NEW = join(here, "new"), PATCHES = join(here, "patches");
const [what, to] = process.argv.slice(2), hub = resolve(to ?? join(here, "../../benderthemes"));
const index = join(tmpdir(), `themehub-index-${process.pid}`);
const git = (args, more = {}) => execFileSync("git", ["-C", hub, ...args], { maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "pipe"], ...more, env: { ...process.env, ...more.env } });
const aside = (args, more) => git(args, { ...more, env: { GIT_INDEX_FILE: index } }); // leaves the checkout's own index alone
const files = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : [join(d, f.name)])) : []);
const slashes = (p) => p.replaceAll("\\", "/");
const patchName = (path) => path.replaceAll("/", "-") + ".patch";
/** What stands before the patch itself: a line for people, kept when the patch is made anew. */
const note = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("diff --git ")[0] : "");

/** What the checkout has, as [new files, changed files], in the checkout's own bytes without Windows line ends. */
function read() {
  aside(["read-tree", BASE]);
  aside(["add", "--", ...WATCHED]);
  const list = aside(["diff", "--cached", "--name-status", "--no-renames", BASE]).toString().trim().split("\n").filter(Boolean).map((l) => l.split("\t"));
  const gone = list.filter(([k]) => k !== "A" && k !== "M");
  if (gone.length) throw new Error(`only new and changed files can be kept: ${gone.map((g) => g.join(" ")).join(", ")}`);
  return [
    new Map(list.filter(([k]) => k === "A").map(([, p]) => [p, aside(["show", `:${p}`])])),
    new Map(list.filter(([k]) => k === "M").map(([, p]) => [p, aside(["diff", "--cached", "--no-color", "--no-ext-diff", BASE, "--", p])])),
  ];
}
function put(file, bytes) {
  if (existsSync(file) && readFileSync(file).equals(bytes)) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}

try {
  if (what === "apply") {
    if (!git(["rev-parse", "HEAD"]).toString().startsWith(BASE)) throw new Error(`the checkout has to be at ${BASE}: git checkout ${BASE}`);
    const patches = files(PATCHES);
    git(["apply", "--check", ...patches]); // all or none
    git(["apply", ...patches]);
    cpSync(NEW, hub, { recursive: true });
    console.log(`${files(NEW).length} new files, ${patches.length} changed ones`);
  } else if (what === "save") {
    const [added, changed] = read(), keep = new Set();
    for (const [p, bytes] of added) { keep.add(join(NEW, p)); put(join(NEW, p), bytes); }
    for (const [p, diff] of changed) { const f = join(PATCHES, patchName(p)); keep.add(f); put(f, Buffer.concat([Buffer.from(note(f)), diff])); }
    for (const f of [...files(NEW), ...files(PATCHES)]) if (!keep.has(f)) rmSync(f);
    console.log(`${added.size} new files, ${changed.size} changed ones`);
  } else if (what === "check") {
    const [added, changed] = read(), odd = [];
    const have = (f) => (existsSync(f) ? Buffer.from(readFileSync(f, "utf8").replace(/\r\n/g, "\n")) : null);
    for (const [p, bytes] of added) if (!have(join(NEW, p))?.equals(bytes)) odd.push(p);
    for (const [p, diff] of changed) { const f = join(PATCHES, patchName(p)); if (!existsSync(f) || !readFileSync(f).subarray(Buffer.byteLength(note(f))).equals(diff)) odd.push(p); }
    for (const f of files(NEW)) if (!added.has(slashes(relative(NEW, f)))) odd.push(slashes(relative(NEW, f)));
    const names = new Set([...changed.keys()].map(patchName));
    for (const f of files(PATCHES)) if (!names.has(relative(PATCHES, f))) odd.push(relative(PATCHES, f));
    if (odd.length) throw new Error(`not the same as the checkout (run "save"): ${odd.join(", ")}`);
    aside(["read-tree", BASE]);
    aside(["apply", "--cached", "--check", ...files(PATCHES)]);
    console.log(`${added.size} new files and ${changed.size} patches are the same as the checkout, and fit ThemeHub ${BASE}`);
  } else throw new Error("apply, save or check?");
} catch (e) {
  console.error(e.stderr?.length ? e.stderr.toString() : e.message);
  process.exitCode = 1;
} finally { rmSync(index, { force: true }); rmSync(index + ".lock", { force: true }); }
