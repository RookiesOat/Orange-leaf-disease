#!/usr/bin/env node
/**
 * Convert a research-report Markdown file into a Word document formatted for the
 * NEiP 17 Computer Project Work Competition (docs/9.NEiP17_ComputerProject.pdf, 4.3):
 *   A4, 2 cm margins on every side, TH SarabunPSK everywhere, line spacing 1.15,
 *   headline (H1) 18 pt bold, major subtitle (H2) and H3 16 pt bold, body 16 pt,
 *   tables 14 pt with borders, numbered figure/table captions, page numbers at the top right
 *   (none on the cover; ก ข ค … (Thai) or i, ii, iii … (English) for the front matter;
 *   1, 2, 3 … from chapter 1).
 *
 * Usage:  node scripts/build-docx.mjs [th | en | input.md] [output.docx]
 *   th (default) docs/REPORT_TH.md -> docs/REPORT_TH.docx
 *   en           docs/REPORT_EN.md -> docs/REPORT_EN.docx
 * The language follows the file name (*_EN.md = English): it sets the front-matter page numbers,
 * the table-of-contents title and the text of the dashed picture boxes.
 *
 * Supported Markdown (the subset the report uses):
 *   <!-- cover -->            everything up to the next "# " heading is the centred cover page
 *   # / ## / ###              headings. Front matter (before "บทที่ 1" / "Chapter 1") gets its
 *                             own page but stays out of the table of contents; from chapter 1 on,
 *                             every "# " starts a new page and is listed in the TOC.
 *   [สารบัญ] or [TOC]          Word table of contents (Word asks to update fields on open)
 *   - item / 1. item          bullet / numbered lists (numbering restarts per list)
 *   | a | b |                 tables (":-:" in the separator row centres a column)
 *   ```mermaid ... ```        with "<!-- diagram: NAME [h=CM] -->" on the line above: embeds
 *                             docs/images/NAME.png (from scripts/render-diagrams.mjs) if it exists,
 *                             otherwise a dashed box to paste the diagram into
 *   ![alt](images/x.png "h=CM")  picture, scaled to fit the text width and CM centimetres high
 *                             (default 7). Consecutive picture lines form one row (e.g. 2–3 phone
 *                             screenshots side by side, alt text as the sub-caption under each).
 *                             A missing file becomes a dashed box of the same size, so the page
 *                             count stays realistic; drop the file in and rebuild.
 *   [แทรกภาพประกอบ: ...]       dashed box to paste a picture into
 *   **รูปที่ x.y** / **ตารางที่ x.y** (or Figure / Table)  caption lines
 *   **bold**, *italic*, `code`, [เติมข้อมูล: ...] / [Fill in: ...] (yellow highlight = still to fill in)
 */
import { existsSync, readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  ImageRun,
  HeightRule,
  LevelFormat,
  LineRuleType,
  NumberFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
  HeadingLevel,
} from "docx";

/* ---------- layout constants ---------- */
const FONT = "TH SarabunPSK";
const FONTS = { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT };
const PT = (n) => n * 2; // docx sizes are half-points
const BODY = PT(16);
const H1 = PT(18);
const H2 = PT(16);
const TABLE_TEXT = PT(14);
const LINE_115 = 276; // 240 = single line, so 1.15 × 240
const CM = 567; // twips (DXA) per centimetre
const PAGE_W = 11906; // A4 width in DXA
const PAGE_H = 16838; // A4 height in DXA
const MARGIN = 2 * CM;
const CONTENT_W = PAGE_W - 2 * MARGIN; // 9638 DXA ≈ 17 cm
const FIRST_LINE_INDENT = Math.round(1.25 * CM);
const BOX_HEIGHT_CM = 6.5; // [แทรกภาพประกอบ: …] boxes
const DEFAULT_PICTURE_CM = 7; // max height of a picture without "h=…"
const PX_PER_CM = 96 / 2.54; // docx image sizes are in pixels at 96 dpi
const MIN_COL_WEIGHT = 11; // in characters: keeps short headers such as "ความรุนแรง" on one line
const LANG = { value: "en-US", bidirectional: "th-TH" }; // Word stores Thai under w:bidi

const [, , inArg, outArg] = process.argv;
const SHORTCUTS = { th: "docs/REPORT_TH.md", en: "docs/REPORT_EN.md" };
const input = path.resolve(SHORTCUTS[inArg?.toLowerCase()] ?? inArg ?? SHORTCUTS.th);
const output = path.resolve(outArg ?? input.replace(/\.md$/i, ".docx"));
const EN = /_EN\.md$/i.test(input);
const TEXT = EN
  ? {
      toc: "Table of Contents",
      insertPicture: (alt, src) => `[Insert picture: ${alt} — place the file at docs/${src}]`,
      insertCell: (src) => `[Insert picture: docs/${src}]`,
      insertDiagram: (caption) => `[Insert figure: ${caption || "diagram"} — run node scripts/render-diagrams.mjs]`,
      frontNumbers: NumberFormat.LOWER_ROMAN,
    }
  : {
      toc: "สารบัญ",
      insertPicture: (alt, src) => `[แทรกภาพประกอบ: ${alt} — วางไฟล์ที่ docs/${src}]`,
      insertCell: (src) => `[แทรกภาพ: วางไฟล์ที่ docs/${src}]`,
      insertDiagram: (caption) => `[แทรกภาพประกอบ: ${caption || "แผนภาพ"} — รัน node scripts/render-diagrams.mjs]`,
      frontNumbers: NumberFormat.THAI_LETTERS,
    };

/* ---------- inline text ---------- */
// Word only breaks Thai lines between words when the Thai proofing tools are installed; without
// them it cuts words in half. Insert a zero-width space between Thai words (ICU dictionary via
// Intl.Segmenter) so the line breaks are right on every machine.
const thaiWords = new Intl.Segmenter("th", { granularity: "word" });
const breakThai = (text) =>
  text.replace(/[\u0E00-\u0E7F]+/g, (m) => Array.from(thaiWords.segment(m), (w) => w.segment).join("\u200B"));

const run = (text, o = {}) =>
  new TextRun({
    text: breakThai(text),
    font: FONTS,
    size: o.size ?? BODY,
    sizeComplexScript: o.size ?? BODY,
    bold: o.bold,
    boldComplexScript: o.bold,
    italics: o.italics,
    italicsComplexScript: o.italics,
    color: o.color,
    highlight: o.highlight,
    language: LANG,
  });

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[เติมข้อมูล[^\]]*\]|\[Fill in[^\]]*\]|\[TODO[^\]]*\]|\*[^*\s][^*]*\*)/g;

/** Markdown inline → TextRuns. */
function runs(text, base = {}) {
  const out = [];
  for (const part of text.split(INLINE)) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**")) out.push(...runs(part.slice(2, -2), { ...base, bold: true }));
    else if (part.startsWith("`") && part.endsWith("`")) out.push(run(part.slice(1, -1), base));
    else if (/^\[(เติมข้อมูล|Fill in|TODO)/.test(part)) out.push(run(part, { ...base, highlight: "yellow" }));
    else if (part.startsWith("*") && part.endsWith("*") && part.length > 2) out.push(run(part.slice(1, -1), { ...base, italics: true }));
    else out.push(run(part, base));
  }
  return out;
}

const plain = (text) => text.replace(/\*\*|`/g, "").trim();

/* ---------- block builders ---------- */
const AFTER_TABLE_GAP = 160; // space between a table/box and the text below it
let pendingGap = 0; // set after a table is emitted, consumed by the next paragraph
const spacing = (before = 0, after = 80) => {
  const gap = pendingGap;
  pendingGap = 0;
  return { before: before + gap, after, line: LINE_115, lineRule: LineRuleType.AUTO };
};

function bodyParagraph(text) {
  return new Paragraph({
    children: runs(text),
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: FIRST_LINE_INDENT },
    spacing: spacing(0, 80),
  });
}

const CAPTION = /^(รูปที่|ตารางที่|Figure|Table)\s+[\dก-ฮA-Za-z]+(\.\d+)?/;

function captionParagraph(text) {
  const isTable = /^(ตารางที่|Table)/.test(plain(text));
  if (!isTable) pendingGap = 0;
  return new Paragraph({
    children: runs(text),
    alignment: isTable ? AlignmentType.LEFT : AlignmentType.CENTER,
    keepNext: isTable, // a table caption stays with its table
    spacing: isTable ? spacing(120, 60) : spacing(60, 160),
  });
}

/** Dashed box with a centred label: paste a picture / rendered diagram over it in Word. */
function placeholderBox(label, heightCm = BOX_HEIGHT_CM, width = CONTENT_W) {
  const dashed = { style: BorderStyle.DASHED, size: 8, color: "808080" };
  return new Table({
    width: { size: width, type: WidthType.DXA },
    columnWidths: [width],
    alignment: AlignmentType.CENTER,
    rows: [
      new TableRow({
        height: { value: Math.round(heightCm * CM), rule: HeightRule.EXACT },
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: width, type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            borders: { top: dashed, bottom: dashed, left: dashed, right: dashed },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                keepNext: true,
                spacing: spacing(0, 0),
                children: [run(label, { size: TABLE_TEXT, color: "666666", italics: true })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

/* ---------- pictures ---------- */
/** Pixel size of a PNG or JPEG file (enough to keep the aspect ratio). */
function imageSize(buf) {
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: "png" };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let o = 2; o < buf.length; ) {
      const marker = buf[o + 1];
      const len = buf.readUInt16BE(o + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { h: buf.readUInt16BE(o + 5), w: buf.readUInt16BE(o + 7), type: "jpg" };
      o += 2 + len;
    }
  }
  throw new Error("unsupported image (use PNG or JPEG)");
}

const PICTURE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;
const heightOpt = (opts, fallback) => {
  const m = /h=([\d.]+)/.exec(opts ?? "");
  return m ? Number(m[1]) : fallback;
};

/** Load a picture relative to the Markdown file; null when the file does not exist yet. */
function loadPicture(src) {
  const file = path.resolve(path.dirname(input), src);
  if (!existsSync(file)) return null;
  const data = readFileSync(file);
  return { data, ...imageSize(data) };
}

/** Width × height in cm that fits maxW × maxH and keeps the aspect ratio. */
function fit(pic, maxWcm, maxHcm, aspect) {
  const ratio = pic ? pic.w / pic.h : aspect;
  let h = maxHcm;
  let w = h * ratio;
  if (w > maxWcm) {
    w = maxWcm;
    h = w / ratio;
  }
  return { w, h };
}

const imageRun = (pic, size) =>
  new ImageRun({
    type: pic.type,
    data: pic.data,
    transformation: { width: Math.round(size.w * PX_PER_CM), height: Math.round(size.h * PX_PER_CM) },
  });

const PHONE_ASPECT = 390 / 844; // a missing screenshot is drawn as a phone-shaped box

/**
 * One picture (centred, full width allowed) or a row of pictures in a borderless table with the
 * alt text as a sub-caption under each one.
 */
function pictureBlock(items) {
  const CONTENT_CM = CONTENT_W / CM;
  if (items.length === 1) {
    const [it] = items;
    const pic = loadPicture(it.src);
    const maxH = heightOpt(it.opts, DEFAULT_PICTURE_CM);
    if (!pic) return [placeholderBox(TEXT.insertPicture(it.alt, it.src), maxH)];
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: true,
        spacing: spacing(60, 0),
        children: [imageRun(pic, fit(pic, CONTENT_CM, maxH))],
      }),
    ];
  }
  const colW = Math.floor(CONTENT_W / items.length);
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
  const cells = items.map((it) => {
    const pic = loadPicture(it.src);
    const maxH = heightOpt(it.opts, 8);
    const size = fit(pic, colW / CM - 0.4, maxH, PHONE_ASPECT);
    const picture = pic
      ? new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 40 }, children: [imageRun(pic, size)] })
      : placeholderBox(TEXT.insertCell(it.src), size.h, Math.round(size.w * CM));
    return new TableCell({
      width: { size: colW, type: WidthType.DXA },
      borders: noBorders,
      verticalAlign: VerticalAlignTable.TOP,
      children: [
        picture,
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 0, line: 240, lineRule: LineRuleType.AUTO },
          children: runs(it.alt, { size: TABLE_TEXT }),
        }),
      ],
    });
  });
  return [
    new Table({
      width: { size: colW * items.length, type: WidthType.DXA },
      columnWidths: items.map(() => colW),
      alignment: AlignmentType.CENTER,
      borders: noBorders,
      rows: [new TableRow({ cantSplit: true, children: cells })],
    }),
  ];
}

/** Approximate printed width of a string (Thai combining marks take no width). */
const visualLength = (s) => plain(s).replace(/[ัิ-ฺ็-๎]/g, "").length;

function markdownTable(lines) {
  const split = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const header = split(lines[0]);
  const aligns = split(lines[1]).map((c) =>
    c.startsWith(":") && c.endsWith(":") ? AlignmentType.CENTER : c.endsWith(":") ? AlignmentType.RIGHT : AlignmentType.LEFT,
  );
  const body = lines.slice(2).map(split);
  const all = [header, ...body];
  const cols = header.length;

  // Column widths: proportional to the longest cell, clamped so no column collapses.
  const weights = Array.from({ length: cols }, (_, i) =>
    Math.min(Math.max(...all.map((r) => visualLength(r[i] ?? "")), MIN_COL_WEIGHT), 45),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.floor((w / total) * CONTENT_W));
  widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);

  const border = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const row = (cells, isHeader) =>
    new TableRow({
      tableHeader: isHeader,
      cantSplit: true,
      children: Array.from({ length: cols }, (_, i) =>
        new TableCell({
          width: { size: widths[i], type: WidthType.DXA },
          borders,
          verticalAlign: VerticalAlignTable.CENTER,
          shading: isHeader ? { type: ShadingType.CLEAR, color: "auto", fill: "E7E6E6" } : undefined,
          margins: { top: 40, bottom: 40, left: 100, right: 100 },
          children: [
            new Paragraph({
              alignment: isHeader ? AlignmentType.CENTER : aligns[i],
              spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
              children: runs(cells[i] ?? "", { size: TABLE_TEXT, bold: isHeader || undefined }),
            }),
          ],
        }),
      ),
    });

  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [row(header, true), ...body.map((r) => row(r, false))],
  });
}

/* ---------- parse ---------- */
const md = (await readFile(input, "utf8")).replace(/\r\n/g, "\n");
const lines = md.split("\n");

const front = []; // cover, abstract, acknowledgements, TOC
const main = []; // chapter 1 … appendices
let target = front;
let inCover = false;
let firstMainHeading = true;
let listInstance = 0;
let currentList = null; // "bullet" | "number" | null
let coverEnd = null; // index in `front` where the cover ends (its own section, no page number)
let nextDiagram = null; // set by <!-- diagram: NAME --> for the mermaid block that follows

const isChapterOne = (t) => /^(บทที่\s*1(\s|$)|Chapter\s*1(\s|:|$))/i.test(t);

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmed = line.trim();

  // list bookkeeping: a non-list line ends the current list
  if (!/^(\s*[-*]\s+|\s*\d+\.\s+)/.test(line) && trimmed !== "") currentList = null;

  if (trimmed === "") continue;
  if (/^<!--\s*cover\s*-->$/i.test(trimmed)) {
    inCover = true;
    continue;
  }
  const diagramTag = /^<!--\s*diagram:\s*([\w-]+)(?:\s+(h=[\d.]+))?\s*-->$/.exec(trimmed);
  if (diagramTag) {
    nextDiagram = { name: diagramTag[1], opts: diagramTag[2] };
    continue;
  }
  if (/^<!--.*-->$/.test(trimmed)) continue;
  if (/^-{3,}$/.test(trimmed)) continue;

  // fenced code (mermaid → picture box; other code is skipped: a report has no code listings)
  if (trimmed.startsWith("```")) {
    const lang = trimmed.slice(3).trim();
    while (i + 1 < lines.length && !lines[i + 1].trim().startsWith("```")) i++;
    i++; // closing fence
    const tag = nextDiagram;
    nextDiagram = null;
    if (lang === "mermaid" && tag && existsSync(path.resolve(path.dirname(input), `images/${tag.name}.png`))) {
      target.push(...pictureBlock([{ alt: tag.name, src: `images/${tag.name}.png`, opts: tag.opts ?? "h=7" }]));
      pendingGap = AFTER_TABLE_GAP;
    } else if (lang === "mermaid") {
      // label the box with the caption that follows, if any
      let caption = "";
      for (let j = i + 1; j < lines.length && j < i + 4; j++) {
        if (CAPTION.test(plain(lines[j]))) {
          caption = plain(lines[j]);
          break;
        }
      }
      target.push(
        placeholderBox(
          TEXT.insertDiagram(caption),
          heightOpt(tag?.opts, DEFAULT_PICTURE_CM),
        ),
      );
      pendingGap = AFTER_TABLE_GAP;
    }
    continue;
  }

  // headings
  const h = /^(#{1,3})\s+(.*)$/.exec(trimmed);
  if (h) {
    const level = h[1].length;
    const text = h[2].trim();
    if (inCover && level === 1 && front.length === 0) {
      front.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: spacing(2400, 360),
          children: runs(text, { size: H1, bold: true }),
        }),
      );
      continue;
    }
    inCover = false;
    pendingGap = 0;
    if (level === 1 && isChapterOne(text)) target = main;

    if (target === front) {
      // front-matter title: new page, not in the TOC. The first one ends the cover.
      const first = coverEnd === null;
      if (first) coverEnd = front.length;
      front.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: !first, // the section break already starts a new page
          keepNext: true,
          spacing: spacing(0, 240),
          children: runs(text, { size: H1, bold: true }),
        }),
      );
      continue;
    }
    const heading = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][level - 1];
    main.push(
      new Paragraph({
        heading,
        alignment: level === 1 ? AlignmentType.CENTER : AlignmentType.LEFT,
        pageBreakBefore: level === 1 && !firstMainHeading, // the section break already starts chapter 1
        keepNext: true,
        children: runs(text, { size: level === 1 ? H1 : H2, bold: true }),
      }),
    );
    if (level === 1) firstMainHeading = false;
    continue;
  }

  // table of contents
  if (/^\[(สารบัญ|TOC)\]$/i.test(trimmed)) {
    target.push(new TableOfContents(TEXT.toc, { hyperlink: true, headingStyleRange: "1-2" }));
    continue;
  }

  // pictures: consecutive ![alt](src) lines form one row
  if (PICTURE.test(trimmed)) {
    const items = [];
    while (i < lines.length && PICTURE.test(lines[i].trim())) {
      const [, alt, src, opts] = PICTURE.exec(lines[i].trim());
      items.push({ alt, src, opts });
      i++;
    }
    i--;
    target.push(...pictureBlock(items));
    pendingGap = AFTER_TABLE_GAP;
    continue;
  }

  // picture placeholder
  const pic = /^\[(แทรกภาพประกอบ|Insert figure)[^\]]*\]$/i.exec(trimmed);
  if (pic) {
    target.push(placeholderBox(trimmed));
    pendingGap = AFTER_TABLE_GAP;
    continue;
  }

  // table
  if (trimmed.startsWith("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
    const block = [];
    while (i < lines.length && lines[i].trim().startsWith("|")) block.push(lines[i++]);
    i--;
    target.push(markdownTable(block));
    pendingGap = AFTER_TABLE_GAP;
    continue;
  }

  // lists
  const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
  const numbered = /^\s*\d+\.\s+(.*)$/.exec(line);
  if (bullet || numbered) {
    const kind = bullet ? "bullet" : "number";
    if (currentList !== kind) {
      currentList = kind;
      listInstance++;
    }
    target.push(
      new Paragraph({
        children: runs((bullet ?? numbered)[1]),
        numbering: { reference: kind === "bullet" ? "bullets" : "numbers", level: 0, instance: listInstance },
        alignment: AlignmentType.JUSTIFIED,
        spacing: spacing(0, 40),
      }),
    );
    continue;
  }

  // blockquote → plain italic note
  if (trimmed.startsWith(">")) {
    target.push(new Paragraph({ children: runs(trimmed.replace(/^>\s?/, ""), { italics: true }), spacing: spacing(0, 80) }));
    continue;
  }

  // captions, cover lines, body text
  if (CAPTION.test(plain(trimmed))) target.push(captionParagraph(trimmed));
  else if (inCover) target.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: spacing(0, 200), children: runs(trimmed) }));
  else target.push(bodyParagraph(trimmed));
}

if (main.length === 0) throw new Error('No "# บทที่ 1" / "# Chapter 1" heading found');

/* ---------- document ---------- */
// Word merges two tables that touch into one table (a picture box would join the table above),
// so put a tiny empty paragraph between them.
const separateTables = (blocks) =>
  blocks.flatMap((b, i) =>
    i > 0 && b instanceof Table && blocks[i - 1] instanceof Table
      ? [new Paragraph({ spacing: { before: 0, after: 0, line: 120, lineRule: LineRuleType.AUTO }, children: [] }), b]
      : [b],
  );

// page number at the top right of every page (the cover has none)
const pageNumberHeader = () =>
  new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [new TextRun({ children: [PageNumber.CURRENT], font: FONTS, size: BODY, sizeComplexScript: BODY })],
      }),
    ],
  });

const page = {
  size: { width: PAGE_W, height: PAGE_H },
  margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN, header: Math.round(1.0 * CM), footer: Math.round(1.0 * CM) },
};

const headingStyle = (id, name, size, outlineLevel, before, after) => ({
  id,
  name,
  basedOn: "Normal",
  next: "Normal",
  quickFormat: true,
  run: { font: FONTS, size, sizeComplexScript: size, bold: true, boldComplexScript: true, color: "000000" },
  paragraph: { spacing: { before, after, line: LINE_115, lineRule: LineRuleType.AUTO }, keepNext: true, outlineLevel },
});

const doc = new Document({
  creator: "SomDee project",
  title: path.basename(output, ".docx"),
  features: { updateFields: true }, // fills the table of contents when Word opens the file
  styles: {
    default: {
      document: {
        run: { font: FONTS, size: BODY, sizeComplexScript: BODY, language: LANG },
        paragraph: { spacing: { line: LINE_115, lineRule: LineRuleType.AUTO } },
      },
    },
    paragraphStyles: [
      headingStyle("Heading1", "Heading 1", H1, 0, 0, 240),
      headingStyle("Heading2", "Heading 2", H2, 1, 160, 80),
      headingStyle("Heading3", "Heading 3", H2, 2, 120, 60),
    ],
  },
  numbering: {
    config: [
      {
        reference: "bullets",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "•",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
        ],
      },
      {
        reference: "numbers",
        levels: [
          {
            level: 0,
            format: LevelFormat.DECIMAL,
            text: "%1.",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      // cover: no page number
      properties: { page },
      headers: { default: new Header({ children: [new Paragraph({ children: [] })] }) },
      children: separateTables(front.slice(0, coverEnd ?? front.length)),
    },
    {
      // abstract / acknowledgements / contents numbered ก ข ค … (Thai) or i, ii, iii … (English)
      properties: { page: { ...page, pageNumbers: { start: 1, formatType: TEXT.frontNumbers } } },
      headers: { default: pageNumberHeader() },
      children: separateTables(front.slice(coverEnd ?? front.length)),
    },
    {
      // chapter 1 starts on page 1 so the 20-page limit (chapters 1–5) is easy to check
      properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } },
      headers: { default: pageNumberHeader() },
      children: separateTables(main),
    },
  ],
});

await writeFile(output, await Packer.toBuffer(doc));
console.log(`Wrote ${path.relative(process.cwd(), output)} (${front.length} front-matter + ${main.length} body blocks)`);
