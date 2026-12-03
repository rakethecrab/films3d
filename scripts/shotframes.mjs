// prints the middle frame of every shot (or a/b/mid with ALL=1)
import fs from "node:fs";
const words = JSON.parse(fs.readFileSync("src/videos/noons/words.json"));
const CUTS = [0, 15, 25, 34, 49, 53, 58, 73, 80, 88, 104, 116, 125, 133, 143, 164, 178, 195, 208];
const WF = (i) => Math.max(0, Math.round(words[i].s * 30) - 3);
const TOTAL = Math.ceil((words[words.length - 1].e + 0.45) * 30);
const a = CUTS.map((w, k) => (k ? WF(w) : 0)), b = a.slice(1).concat([TOTAL]);
const out = a.map((x, k) => process.env.ALL ? [x + 4, Math.round((x + b[k]) / 2), b[k] - 5] : [Math.round((x + b[k]) / 2)]).flat();
console.log(out.join(","));
