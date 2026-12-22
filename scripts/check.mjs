#!/usr/bin/env node
// Validate both catalogs: same plugins in the same order, identical pins, and pins that exist upstream.
//   node scripts/check.mjs [--offline]
import { CODEX, CLAUDE, readJson, resolveTag } from "./bump.mjs";

const offline = process.argv.includes("--offline");
const problems = [];
const codex = readJson(CODEX);
const claude = readJson(CLAUDE);
if (codex.name !== "heituz" || claude.name !== "heituz") problems.push("marketplace name must be heituz in both catalogs");
if (!claude.owner?.name) problems.push("Claude catalog needs owner.name");
const names = (catalog) => catalog.plugins.map((plugin) => plugin.name);
if (JSON.stringify(names(codex)) !== JSON.stringify(names(claude))) problems.push("plugin lists differ: " + names(codex) + " vs " + names(claude));
if (new Set(names(codex)).size !== codex.plugins.length) problems.push("duplicate plugin names");
if (!names(codex).includes("mpw")) problems.push("missing mpw release");
const pins = [];
for (const [index, entry] of codex.plugins.entries()) {
  const twin = claude.plugins[index];
  if (!/^[a-z0-9][a-z0-9-]*$/u.test(entry.name)) problems.push(entry.name + ": invalid plugin name");
  for (const key of ["policy", "category"]) if (!(key in entry)) problems.push(entry.name + ": Codex entry lacks " + key);
  if (!entry.policy?.installation || !entry.policy?.authentication) problems.push(entry.name + ": policy needs installation and authentication");
  if (!twin) continue;
  if (!twin.description) problems.push(entry.name + ": Claude entry lacks description");
  const a = entry.source; const b = twin.source;
  if (entry.name === "mpw" && (a?.source !== "git-subdir" || b?.source !== "git-subdir" ||
      a.url !== "https://github.com/HeiTuz/MPW.git" || a.path !== "./plugins/mpw" ||
      typeof a.ref !== "string" || !/^mpw-plugin-v[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.+-]+)?$/u.test(a.ref))) {
    problems.push("mpw: both catalogs must pin a versioned release from HeiTuz/MPW");
    continue;
  }
  if (!a || !b || typeof a !== "object" || typeof b !== "object") continue;
  for (const key of ["source", "url", "path", "ref", "sha"]) if (a[key] !== b[key]) problems.push(entry.name + ": source." + key + " differs between catalogs");
  if (a.source === "git-subdir") {
    if (typeof a.sha !== "string" || !/^[0-9a-f]{40}$/u.test(a.sha)) problems.push(entry.name + ": sha must be a 40-character commit");
    if (!a.ref || a.ref === "main") problems.push(entry.name + ": ref must be a release tag");
    pins.push({ name: entry.name, source: a });
  }
}
if (!offline && !problems.length) {
  for (const { name, source } of pins) {
    try {
      const upstream = resolveTag(source.url, source.ref);
      if (upstream !== source.sha) problems.push(name + ": " + source.ref + " points to " + upstream + ", catalog pins " + source.sha);
    } catch (error) { problems.push(name + ": " + error.message); }
  }
}
if (problems.length) {
  for (const problem of problems) console.error("  " + problem);
  process.exit(1);
}
console.log("catalogs OK (" + codex.plugins.length + " plugin" + (codex.plugins.length === 1 ? "" : "s") + (offline ? ", offline" : ", pins verified upstream") + ")");
