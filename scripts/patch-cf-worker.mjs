import fs from "node:fs";
import path from "node:path";

const handlerPath = path.join(
  process.cwd(),
  ".open-next",
  "server-functions",
  "default",
  "handler.mjs"
);

if (!fs.existsSync(handlerPath)) {
  console.log("handler.mjs not found, skipping patch.");
  process.exit(0);
}

let content = fs.readFileSync(handlerPath, "utf8");
let changed = false;

// 1. Replace dynamic require of functions-config-manifest.json unsupported in Workers
const manifestTarget = `require((0,_path.join)(this.distDir,"server",_constants.FUNCTIONS_CONFIG_MANIFEST))`;
if (content.includes(manifestTarget)) {
  content = content.replaceAll(manifestTarget, `({version:1,functions:{}})`);
  changed = true;
  console.log("Patched dynamic FUNCTIONS_CONFIG_MANIFEST require in handler.mjs");
}

// 2. Ensure globalThis.__next_chunk_load__ always returns a Promise object in Workers
const chunkLoadRegex =
  /globalThis\.__next_chunk_load__=\(\.\.\.([a-zA-Z0-9_$]+)\)=>\{let ([a-zA-Z0-9_$]+)=([a-zA-Z0-9_$]+)\.loadChunk\(\.\.\.\1\);/g;
if (chunkLoadRegex.test(content)) {
  content = content.replace(
    chunkLoadRegex,
    `globalThis.__next_chunk_load__=(...$1)=>{let $2=Promise.resolve($3.loadChunk(...$1));`
  );
  changed = true;
  console.log("Patched __next_chunk_load__ Promise return in handler.mjs");
}

if (changed) {
  fs.writeFileSync(handlerPath, content, "utf8");
}
