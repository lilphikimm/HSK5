// Dùng chung: đọc text PDF bằng pdfjs-dist (npm i --no-save pdfjs-dist@3.11.174)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export async function pdfItems(file) {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    pages.push(tc.items.map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5] })));
  }
  return pages;
}
