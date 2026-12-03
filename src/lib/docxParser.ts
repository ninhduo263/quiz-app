import JSZip from 'jszip';
import type { DeckData, DeckSlot, OptionKey, Question } from '../types/quiz';
import { normalizeVietnamese } from './shuffle';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

const LOCK_OPTION_RE =
  /(cả\s+[a-d]\s*(,|và|&)\s*[a-d]|cả\s+(2|3|hai|ba|bốn)\s+(ý|phương án|đáp án)|tất cả\s+(các|những)?\s*(phương án|đáp án|ý)\s*trên|[a-d]\s*(,|và|&)\s*[a-d]\s*(đều\s*)?đúng)/i;

function simpleHash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).slice(0, 12);
}

function isRedHex(hex: string | null): boolean {
  if (!hex) return false;
  const h = hex.trim().toLowerCase().replace('#', '');
  if (h.length !== 6 || h === '000000' || h === 'auto') return false;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return r >= 160 && g <= 90 && b <= 90;
}

interface ParsedParagraph {
  text: string;
  red: boolean;
  highlight: boolean;
  underline: boolean;
  bold: boolean;
}

export async function parseDocxFile(
  file: File,
  slot: DeckSlot,
  deckId: string,
  title: string
): Promise<{ deck: DeckData; warnings: string[] }> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('File .docx không hợp lệ (không tìm thấy word/document.xml).');
  }

  const xmlText = await docXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const pNodes = Array.from(xmlDoc.getElementsByTagNameNS(W_NS, 'p'));

  const items: ParsedParagraph[] = [];

  for (const p of pNodes) {
    const rNodes = Array.from(p.getElementsByTagNameNS(W_NS, 'r'));
    let fullText = '';
    let hasRed = false;
    let hasHl = false;
    let hasUnderline = false;
    let boldChars = 0;
    let totalChars = 0;

    for (const r of rNodes) {
      const tNodes = Array.from(r.getElementsByTagNameNS(W_NS, 't'));
      const txt = tNodes.map((t) => t.textContent ?? '').join('');
      if (!txt) continue;
      fullText += txt;
      const trimmedLen = txt.trim().length;
      totalChars += trimmedLen;

      const rPr = r.getElementsByTagNameNS(W_NS, 'rPr')[0];
      if (rPr && trimmedLen > 0) {
        const colorEl = rPr.getElementsByTagNameNS(W_NS, 'color')[0];
        if (colorEl && isRedHex(colorEl.getAttributeNS(W_NS, 'val') || colorEl.getAttribute('w:val'))) {
          hasRed = true;
        }
        const hlEl = rPr.getElementsByTagNameNS(W_NS, 'highlight')[0];
        const hlVal = hlEl?.getAttributeNS(W_NS, 'val') || hlEl?.getAttribute('w:val');
        if (hlVal && hlVal.toLowerCase() !== 'none') hasHl = true;

        const uEl = rPr.getElementsByTagNameNS(W_NS, 'u')[0];
        const uVal = uEl?.getAttributeNS(W_NS, 'val') || uEl?.getAttribute('w:val');
        if (uEl && (!uVal || uVal.toLowerCase() !== 'none')) hasUnderline = true;

        const bEl = rPr.getElementsByTagNameNS(W_NS, 'b')[0];
        const bVal = bEl?.getAttributeNS(W_NS, 'val') || bEl?.getAttribute('w:val');
        if (bEl && bVal !== '0' && bVal !== 'false') {
          boldChars += trimmedLen;
        }
      }
    }

    const cleaned = fullText.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;

    // Tách câu hỏi bị dính cuối dòng phương án câu trước
    const splitParts = cleaned.split(/(?<=\S)\s+(?=Câu\s+\d+\s*(?:[:.]|ID:))/);
    splitParts.forEach((sp, idx) => {
      const s = sp.trim();
      if (!s) return;
      items.push({
        text: s,
        red: idx === 0 ? hasRed : false,
        highlight: idx === 0 ? hasHl : false,
        underline: idx === 0 ? hasUnderline : false,
        bold: idx === 0 ? totalChars > 0 && boldChars / totalChars >= 0.75 : false,
      });
    });
  }

  const qStartRe = /^(?:Câu|Question)\s*(\d+)\s*(?:ID\s*:\s*(\d+))?\s*[:.-]?\s*(.*)$/i;
  const numStartRe = /^(\d{1,4})[.)]\s+(.+)$/;
  const optRe = /^(\*)?\s*([A-D])\s*[.):]\s*(.*)$/i;
  const ansRe = /^(?:Đáp\s*án(?:\s*đúng)?|Chọn|Answer|Key)\s*[:-]?\s*([A-D])\b/i;
  const junkRe = /^[A-D]$/;

  interface DraftQ {
    sourceNumber: number;
    externalId: string | null;
    contentLines: string[];
    options: Record<OptionKey, string[]>;
    signals: Record<OptionKey, Record<string, boolean>>;
    correct: OptionKey | null;
  }

  const questions: Question[] = [];
  const warnings: string[] = [];
  let current: DraftQ | null = null;
  let activeOpt: OptionKey | null = null;
  let inTrailingJunk = false;

  const finalize = (q: DraftQ | null) => {
    if (!q) return;
    const content = q.contentLines.join(' ').replace(/\s+/g, ' ').trim();
    const keys: OptionKey[] = ['A', 'B', 'C', 'D'];
    const opts = keys
      .map((k) => ({ key: k, text: q.options[k].join(' ').replace(/\s+/g, ' ').trim() }))
      .filter((o) => o.text.length > 0);

    let correct = q.correct;
    if (!correct) {
      for (const sig of ['star', 'red', 'highlight', 'underline', 'bold']) {
        const flagged = opts.filter((o) => q.signals[o.key][sig]).map((o) => o.key);
        if (flagged.length === 1) {
          correct = flagged[0];
          break;
        }
      }
    }

    if (!content || opts.length < 2) {
      warnings.push(`Bỏ qua đoạn không hợp lệ gần Câu ${q.sourceNumber}`);
      return;
    }

    if (!correct) {
      warnings.push(`Câu ${q.sourceNumber} chưa rõ đáp án đúng (mặc định A)`);
      correct = opts[0].key;
    }

    const canonicalId = q.externalId
      ? `ext_${q.externalId}`
      : `h_${simpleHash(normalizeVietnamese(content))}`;

    questions.push({
      canonicalId,
      externalId: q.externalId,
      sourceQuestionNo: q.sourceNumber,
      orderIndex: questions.length + 1,
      content,
      options: opts,
      correctKey: correct,
      lockOptionOrder: opts.some((o) => LOCK_OPTION_RE.test(o.text)),
    });
  };

  for (const item of items) {
    const text = item.text;
    const mQ = qStartRe.exec(text);
    const mNum: RegExpExecArray | null =
      !mQ && (!current || inTrailingJunk) ? numStartRe.exec(text) : null;

    if (mQ || mNum) {
      finalize(current);
      current = {
        sourceNumber: parseInt((mQ ? mQ[1] : mNum![1]) || '0', 10),
        externalId: mQ ? mQ[2] || null : null,
        contentLines: (mQ ? mQ[3] : mNum![2])?.trim() ? [(mQ ? mQ[3] : mNum![2]).trim()] : [],
        options: { A: [], B: [], C: [], D: [] },
        signals: { A: {}, B: {}, C: {}, D: {} },
        correct: null,
      };
      activeOpt = null;
      inTrailingJunk = false;
      continue;
    }

    if (!current) continue;

    const mAns = ansRe.exec(text);
    if (mAns) {
      const ansKey = mAns[1].toUpperCase() as OptionKey;
      if (!current.correct) {
        current.correct = ansKey;
      } else if (
        questions.length > 0 &&
        questions[questions.length - 1].sourceQuestionNo === current.sourceNumber - 1
      ) {
        questions[questions.length - 1].correctKey = ansKey;
      }
      activeOpt = null;
      inTrailingJunk = true;
      continue;
    }

    if (inTrailingJunk && junkRe.test(text)) continue;

    const mOpt = optRe.exec(text);
    if (mOpt && (current.contentLines.length > 0 || activeOpt !== null)) {
      const star = Boolean(mOpt[1]);
      const key = mOpt[2].toUpperCase() as OptionKey;
      const val = (mOpt[3] || '').trim();
      activeOpt = key;
      inTrailingJunk = false;
      if (val) current.options[key].push(val);
      if (star) {
        current.signals[key].star = true;
        current.correct = key;
      }
      if (item.red) current.signals[key].red = true;
      if (item.highlight) current.signals[key].highlight = true;
      if (item.underline) current.signals[key].underline = true;
      if (item.bold && val) current.signals[key].bold = true;
      continue;
    }

    if (activeOpt) {
      current.options[activeOpt].push(text);
      if (item.red) current.signals[activeOpt].red = true;
      if (item.highlight) current.signals[activeOpt].highlight = true;
      if (item.underline) current.signals[activeOpt].underline = true;
      if (item.bold) current.signals[activeOpt].bold = true;
    } else {
      current.contentLines.push(text);
    }
  }

  finalize(current);

  if (questions.length === 0) {
    throw new Error('Không tìm thấy câu hỏi trắc nghiệm nào trong file .docx này.');
  }

  return {
    deck: {
      id: deckId,
      title,
      slot,
      sourceType: 'uploaded',
      sourceFileName: file.name,
      questionCount: questions.length,
      updatedAt: new Date().toISOString(),
      questions,
    },
    warnings,
  };
}
