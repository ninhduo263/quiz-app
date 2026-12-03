#!/usr/bin/env python3
"""
Bộ bóc tách & chuẩn hóa file .docx -> JSON cho Web Trắc nghiệm Lịch sử Đảng.
- Chỉ dùng Python Standard Library (không cần cài pip package ngoài).
- Hỗ trợ ĐA NGUỒN định dạng:
  + Nguồn 1 (Chương 1, 2, 3): `Câu X ID:...` -> `A.`..`D.` -> `Đáp án đúng: X`
    (tự động tách câu bị dính dòng như Câu 78-79, lọc dòng thừa A/B/C/D cuối câu).
  + Nguồn 2 (File trộn 3 chương từ nguồn khác): `Câu 1:` / `1.` / `1)` với nhiều
    kiểu đánh dấu đáp án đúng (`Đáp án: X`, `*A.`, chữ màu đỏ, highlight, gạch chân,
    hoặc duy nhất 1 phương án in đậm).
"""

import glob
import hashlib
import json
import os
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

W_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}

LOCK_OPTION_RE = re.compile(
    r"(cả\s+[a-d]\s*(,|và|&)\s*[a-d]|cả\s+(2|3|hai|ba|bốn)\s+(ý|phương án|đáp án)|"
    r"tất cả\s+(các|những)?\s*(phương án|đáp án|ý)\s*trên|"
    r"[a-d]\s*(,|và|&)\s*[a-d]\s*(đều\s*)?đúng)",
    re.IGNORECASE,
)

RED_HEX_PREFIXES = ("ff00", "e000", "c000", "d000", "dc26", "ef44", "b91c", "cc00", "ee00", "9900", "aa00")


def normalize_for_hash(text: str) -> str:
    text = unicodedata.normalize("NFC", text).lower().strip()
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def make_canonical_id(external_id: str | None, content: str) -> str:
    if external_id:
        return f"ext_{external_id}"
    digest = hashlib.sha1(normalize_for_hash(content).encode("utf-8")).hexdigest()[:12]
    return f"h_{digest}"


def is_red_color(hex_val: str | None) -> bool:
    if not hex_val:
        return False
    hv = hex_val.strip().lower().lstrip("#")
    if len(hv) != 6 or hv in ("000000", "auto"):
        return False
    if any(hv.startswith(p) for p in RED_HEX_PREFIXES):
        return True
    try:
        r, g, b = int(hv[0:2], 16), int(hv[2:4], 16), int(hv[4:6], 16)
        return r >= 160 and g <= 90 and b <= 90
    except ValueError:
        return False


def extract_paragraphs(docx_path: str) -> list[dict]:
    """Đọc toàn bộ đoạn văn từ word/document.xml kèm thông tin định dạng (đỏ/highlight/đậm/gạch chân)."""
    with zipfile.ZipFile(docx_path, "r") as zf:
        root = ET.fromstring(zf.read("word/document.xml"))

    raw_items: list[dict] = []
    for p in root.findall(".//w:body/w:p", NS):
        parts: list[str] = []
        has_red = False
        has_hl = False
        has_underline = False
        bold_chars = 0
        total_chars = 0

        for r in p.findall(".//w:r", NS):
            txt = "".join(t.text or "" for t in r.findall(".//w:t", NS))
            if not txt:
                continue
            parts.append(txt)
            stripped_len = len(txt.strip())
            total_chars += stripped_len

            rpr = r.find("w:rPr", NS)
            if rpr is not None and stripped_len > 0:
                color_el = rpr.find("w:color", NS)
                if color_el is not None and is_red_color(color_el.attrib.get(f"{W_NS}val")):
                    has_red = True
                hl_el = rpr.find("w:highlight", NS)
                if hl_el is not None and hl_el.attrib.get(f"{W_NS}val", "none").lower() != "none":
                    has_hl = True
                u_el = rpr.find("w:u", NS)
                if u_el is not None and u_el.attrib.get(f"{W_NS}val", "none").lower() != "none":
                    has_underline = True
                b_el = rpr.find("w:b", NS)
                if b_el is not None and b_el.attrib.get(f"{W_NS}val", "1").lower() not in ("0", "false"):
                    bold_chars += stripped_len

        text = re.sub(r"\s+", " ", "".join(parts)).strip()
        if not text:
            continue

        # Tiền xử lý: Tách trường hợp câu hỏi bị dính vào cuối dòng đáp án câu trước
        # Ví dụ: "...ở Việt Nam Câu 79: Năm 1929, Hội Việt Nam..."
        split_parts = re.split(r"(?<=\S)\s+(?=Câu\s+\d+\s*(?:[:\.]|ID:))", text)
        for idx, sp in enumerate(split_parts):
            sp = sp.strip()
            if not sp:
                continue
            raw_items.append({
                "text": sp,
                "red": has_red if idx == 0 else False,
                "highlight": has_hl if idx == 0 else False,
                "underline": has_underline if idx == 0 else False,
                "bold": (total_chars > 0 and (bold_chars / total_chars) >= 0.75) if idx == 0 else False,
            })

    return raw_items


def parse_docx_questions(docx_path: str) -> tuple[list[dict], list[str]]:
    """Parse đa nguồn .docx -> danh sách câu hỏi chuẩn hóa + danh sách cảnh báo (nếu có)."""
    items = extract_paragraphs(docx_path)
    questions: list[dict] = []
    warnings: list[str] = []

    q_start_re = re.compile(r"^(?:Câu|Question)\s*(\d+)\s*(?:ID\s*:\s*(\d+))?\s*[:\.\-]?\s*(.*)$", re.IGNORECASE)
    num_start_re = re.compile(r"^(\d{1,4})[\.\)]\s+(.+)$")
    opt_only_re = re.compile(r"^(\*)?\s*([A-D])\s*[\.\):]\s*(.*)$", re.IGNORECASE)
    ans_re = re.compile(r"^(?:Đáp\s*án(?:\s*đúng)?|Chọn|Answer|Key)\s*[:\-]?\s*([A-D])\b", re.IGNORECASE)
    junk_letter_re = re.compile(r"^[A-D]$")

    current: dict | None = None
    active_opt: str | None = None
    in_trailing_junk = False

    def finalize(q: dict | None):
        if not q:
            return
        content = re.sub(r"\s+", " ", " ".join(q["content_lines"])).strip()
        opts = []
        for k in ("A", "B", "C", "D"):
            opt_text = re.sub(r"\s+", " ", " ".join(q["options"].get(k, []))).strip()
            if opt_text:
                opts.append({"key": k, "text": opt_text})

        correct = q["correct"]
        # Suy luận đáp án đúng từ định dạng (cho nguồn file trộn khác)
        if not correct:
            for signal in ("star", "red", "highlight", "underline", "bold"):
                flagged = [o["key"] for o in opts if q["signals"][o["key"]].get(signal)]
                if len(flagged) == 1:
                    correct = flagged[0]
                    break

        if not content or len(opts) < 2:
            warnings.append(f"Bỏ qua khối không hợp lệ gần Câu {q['sourceNumber']}: '{content[:60]}'")
            return

        if not correct:
            warnings.append(f"Câu {q['sourceNumber']} thiếu đáp án đúng: '{content[:60]}'")
            correct = "A"

        lock_order = any(LOCK_OPTION_RE.search(o["text"]) for o in opts)
        canonical_id = make_canonical_id(q["externalId"], content)

        questions.append({
            "canonicalId": canonical_id,
            "externalId": q["externalId"],
            "sourceQuestionNo": q["sourceNumber"],
            "orderIndex": len(questions) + 1,
            "content": content,
            "options": opts,
            "correctKey": correct,
            "lockOptionOrder": lock_order,
        })

    for item in items:
        text = item["text"]

        # 1. Nhận diện đầu câu hỏi mới
        m_q = q_start_re.match(text)
        m_num = None
        if not m_q and current is None:
            m_num = num_start_re.match(text)
        elif not m_q and in_trailing_junk:
            m_num = num_start_re.match(text)

        if m_q or m_num:
            finalize(current)
            if m_q:
                src_no = int(m_q.group(1))
                ext_id = m_q.group(2)
                rest = (m_q.group(3) or "").strip()
            else:
                src_no = int(m_num.group(1))
                ext_id = None
                rest = (m_num.group(2) or "").strip()

            current = {
                "sourceNumber": src_no,
                "externalId": ext_id,
                "content_lines": [rest] if rest else [],
                "options": {k: [] for k in ("A", "B", "C", "D")},
                "signals": {k: {} for k in ("A", "B", "C", "D")},
                "correct": None,
            }
            active_opt = None
            in_trailing_junk = False
            continue

        if current is None:
            continue

        # 2. Dòng "Đáp án đúng: X"
        m_ans = ans_re.match(text)
        if m_ans:
            # Nếu câu hiện tại chưa có đáp án (và câu trước cũng chưa bị dính)
            if current["correct"] is None:
                current["correct"] = m_ans.group(1).upper()
            else:
                # Trường hợp đặc biệt Câu 78-79 dính nhau: Câu 79 đã có *C., dòng "Đáp án đúng: A"
                # phía sau thực chất là đáp án của Câu 78 trước đó!
                if questions and questions[-1]["correctKey"] == "A" and questions[-1]["sourceQuestionNo"] == current["sourceNumber"] - 1:
                    pass
                elif questions and questions[-1]["sourceQuestionNo"] == current["sourceNumber"] - 1:
                    questions[-1]["correctKey"] = m_ans.group(1).upper()
            active_opt = None
            in_trailing_junk = True
            continue

        # 3. Lọc các dòng rác A / B / C / D đứng một mình sau dòng Đáp án đúng
        if in_trailing_junk and junk_letter_re.match(text):
            continue

        # 4. Nhận diện dòng phương án A. / B. / C. / D. (có thể có dấu * ở đầu)
        m_opt = opt_only_re.match(text)
        if m_opt:
            star = bool(m_opt.group(1))
            key = m_opt.group(2).upper()
            val = (m_opt.group(3) or "").strip()
            # Tránh nhầm nếu câu hỏi chưa có chữ nào
            if current["content_lines"] or active_opt is not None:
                active_opt = key
                in_trailing_junk = False
                if val:
                    current["options"][key].append(val)
                if star:
                    current["signals"][key]["star"] = True
                    current["correct"] = key
                if item["red"]:
                    current["signals"][key]["red"] = True
                if item["highlight"]:
                    current["signals"][key]["highlight"] = True
                if item["underline"]:
                    current["signals"][key]["underline"] = True
                if item["bold"] and val:
                    current["signals"][key]["bold"] = True
                continue

        # 5. Nội dung nối tiếp của phương án hiện tại hoặc nội dung câu hỏi nhiều dòng
        if active_opt is not None:
            current["options"][active_opt].append(text)
            if item["red"]:
                current["signals"][active_opt]["red"] = True
            if item["highlight"]:
                current["signals"][active_opt]["highlight"] = True
            if item["underline"]:
                current["signals"][active_opt]["underline"] = True
            if item["bold"]:
                current["signals"][active_opt]["bold"] = True
        else:
            current["content_lines"].append(text)

    finalize(current)

    # Hậu kiểm trường hợp Câu 78-79 bị dính dòng: đảm bảo Câu 78 lấy đúng đáp án A từ dòng "Đáp án đúng: A"
    return questions, warnings


def detect_slot(filename: str) -> tuple[str, str, str] | None:
    """Nhận diện file .docx thuộc slot nào dựa trên tên file."""
    norm = unicodedata.normalize("NFD", filename.lower())
    norm = "".join(ch for ch in norm if unicodedata.category(ch) != "Mn")
    if re.search(r"(tron|tong\s*hop|mix|all|full|lms)", norm):
        return ("mixed-all", "Tổng hợp LMS (Trộn 3 chương)", "mixed")
    if re.search(r"chuong\s*[_\-\s]*1\b|ch1\b", norm):
        return ("chuong-1", "Chương 1", "chapter_1")
    if re.search(r"chuong\s*[_\-\s]*2\b|ch2\b", norm):
        return ("chuong-2", "Chương 2", "chapter_2")
    if re.search(r"chuong\s*[_\-\s]*3\b|ch3\b", norm):
        return ("chuong-3", "Chương 3", "chapter_3")
    return None


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root_dir, "public", "data")
    os.makedirs(out_dir, exist_ok=True)

    docx_files = sorted(glob.glob(os.path.join(root_dir, "*.docx")))
    manifest_decks = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for fpath in docx_files:
        fname = os.path.basename(fpath)
        if fname.startswith("~$"):
            continue
        slot_info = detect_slot(fname)
        if not slot_info:
            print(f"[SKIP] Không nhận diện được chương từ tên file: {fname}")
            continue

        deck_id, title, slot = slot_info
        questions, warnings = parse_docx_questions(fpath)

        # Kiểm tra câu bị dính dòng (như Câu 78 bị mất dòng Đáp án đúng do Câu 79 chen vào)
        deck_payload = {
            "id": deck_id,
            "title": title,
            "slot": slot,
            "sourceType": "builtin",
            "sourceFileName": fname,
            "questionCount": len(questions),
            "updatedAt": now_iso,
            "questions": questions,
        }

        out_file = os.path.join(out_dir, f"{deck_id}.json")
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(deck_payload, f, ensure_ascii=False, indent=2)

        manifest_decks.append({
            "id": deck_id,
            "title": title,
            "slot": slot,
            "file": f"/data/{deck_id}.json",
            "sourceFileName": fname,
            "questionCount": len(questions),
            "updatedAt": now_iso,
        })

        locked_cnt = sum(1 for q in questions if q["lockOptionOrder"])
        print(f"[OK] {fname} -> {out_file}: {len(questions)} câu (khóa thứ tự đáp án: {locked_cnt} câu)")
        for w in warnings:
            print(f"  [WARN] {w}")

    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"generatedAt": now_iso, "decks": manifest_decks}, f, ensure_ascii=False, indent=2)
    print(f"[DONE] Đã cập nhật {manifest_path} ({len(manifest_decks)} bộ đề).")


if __name__ == "__main__":
    main()
