// Last-Line Deduper: keep each distinct line once, at its last
// occurrence, in the order of those last occurrences.
//
// Walk the input bytes from the end backwards, hashing each line as
// its bytes are met (reverse order hashes consistently, so equal
// lines hash equal). An open-addressing table keyed by that hash
// remembers lines already met from the right -- i.e. lines whose
// last occurrence is already kept -- with a full byte comparison on
// every hash hit, so collisions never drop a distinct line. Kept
// line ranges are collected right-to-left and copied out in reverse.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inputDir)[0];
const data = readFileSync(inputDir + "/" + name);
const size = data.length;

// Table capacity: a power of two comfortably above the distinct-line
// count a file this size can hold with short lines.
let capacity = 1024;
while (capacity < size / 4 && capacity < 8388608) capacity *= 2;
const mask = capacity - 1;
const tableStart = new Int32Array(capacity).fill(-1);
const tableEnd = new Int32Array(capacity);
const tableHash = new Uint32Array(capacity);

const keptStart: number[] = [];
const keptEnd: number[] = [];
let keptBytes = 0;

let lineEnd = size - 1; // index of the LF ending the current line
let hash = 2166136261;
let length = 0;
for (let i = size - 2; i >= -1; i--) {
  if (i >= 0 && data[i] !== 10) {
    hash = Math.imul(hash ^ data[i], 16777619);
    length++;
    continue;
  }
  // Line is data[i + 1 .. lineEnd], LF included at lineEnd.
  const start = i + 1;
  const h = (hash ^ length) >>> 0;
  let slot = h & mask;
  let seen = false;
  while (tableStart[slot] !== -1) {
    if (tableHash[slot] === h && tableEnd[slot] - tableStart[slot] === lineEnd - start) {
      let same = true;
      const other = tableStart[slot];
      for (let j = 0; j <= lineEnd - start; j++) {
        if (data[start + j] !== data[other + j]) { same = false; break; }
      }
      if (same) { seen = true; break; }
    }
    slot = (slot + 1) & mask;
  }
  if (!seen) {
    tableStart[slot] = start;
    tableEnd[slot] = lineEnd;
    tableHash[slot] = h;
    keptStart.push(start);
    keptEnd.push(lineEnd);
    keptBytes += lineEnd - start + 1;
  }
  lineEnd = i;
  hash = 2166136261;
  length = 0;
}

const out = Buffer.allocUnsafe(keptBytes);
let offset = 0;
for (let k = keptStart.length - 1; k >= 0; k--) {
  const start = keptStart[k];
  const end = keptEnd[k] + 1;
  data.copy(out, offset, start, end);
  offset += end - start;
}
writeFileSync(outputDir + "/" + name.slice(0, -2) + "out", out);
