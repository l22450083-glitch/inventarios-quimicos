from __future__ import annotations
import datetime, hashlib, hmac, io, mimetypes, os, posixpath, zipfile
import xml.etree.ElementTree as ET
from flask import Flask, render_template, request, jsonify, session

try:
    from openpyxl import load_workbook
    from openpyxl.utils import get_column_letter
    from openpyxl.utils.cell import coordinate_to_tuple
    from openpyxl.styles.colors import COLOR_INDEX
    HAS_OPENPYXL = True
except ImportError:
    COLOR_INDEX = ()
    HAS_OPENPYXL = False

try:
    from PIL import Image
except ImportError:
    Image = None

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "clave-secreta-ambiental-modelo-2026")

# <-- CAMBIA AQUÍ EL CORREO Y CONTRASEÑA DEL SUPERVISOR -->
SUPERVISOR_CORREO = os.environ.get("SUPERVISOR_CORREO", "supervisor@ab-inbev.com").strip().lower()
SUPERVISOR_PASSWORD = os.environ.get("SUPERVISOR_PASSWORD", "Ambiental2026")

NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
    "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "mc": "http://schemas.openxmlformats.org/markup-compatibility/2006",
}
EMU_PER_PX = 9525.0
THEME_ORDER = [
    "lt1", "dk1", "lt2", "dk2",
    "accent1", "accent2", "accent3", "accent4", "accent5", "accent6",
    "hlink", "folHlink",
]


def _zip_path(base_file: str, target: str) -> str:
    if target.startswith("/"):
        return target.lstrip("/")
    return posixpath.normpath(posixpath.join(posixpath.dirname(base_file), target))


def _rels(zf: zipfile.ZipFile, part_path: str) -> dict:
    p = posixpath.join(posixpath.dirname(part_path), "_rels", posixpath.basename(part_path) + ".rels")
    if p not in zf.namelist():
        return {}
    root = ET.fromstring(zf.read(p))
    return {
        rel.attrib.get("Id", ""): {
            "type": rel.attrib.get("Type", ""),
            "target": _zip_path(part_path, rel.attrib.get("Target", "")),
            "mode": rel.attrib.get("TargetMode", ""),
        }
        for rel in root.findall("rel:Relationship", NS)
    }


def _load_theme_colors(zf: zipfile.ZipFile) -> list:
    theme_path = "xl/theme/theme1.xml"
    if theme_path not in zf.namelist():
        return []
    root = ET.fromstring(zf.read(theme_path))
    scheme = root.find(".//a:clrScheme", NS)
    if scheme is None:
        return []
    by_name = {}
    for ch in scheme:
        tag = ch.tag.split("}")[-1]
        srgb = ch.find("a:srgbClr", NS)
        sys_c = ch.find("a:sysClr", NS)
        if srgb is not None and srgb.attrib.get("val"):
            by_name[tag] = "#" + srgb.attrib["val"][-6:]
        elif sys_c is not None and sys_c.attrib.get("lastClr"):
            by_name[tag] = "#" + sys_c.attrib["lastClr"][-6:]
    return [by_name.get(name) for name in THEME_ORDER]


def _apply_tint(hex_rgb: str, tint: float) -> str:
    h = hex_rgb.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    if tint > 0:
        r = round(r + (255 - r) * tint)
        g = round(g + (255 - g) * tint)
        b = round(b + (255 - b) * tint)
    elif tint < 0:
        r = round(r * (1.0 + tint))
        g = round(g * (1.0 + tint))
        b = round(b * (1.0 + tint))
    r, g, b = max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b))
    return f"#{r:02X}{g:02X}{b:02X}"


def _resolve_color(color_obj, theme_colors: list):
    if color_obj is None:
        return None
    ctype = getattr(color_obj, "type", None)
    if ctype == "theme":
        t_idx = getattr(color_obj, "theme", None)
        tint = float(getattr(color_obj, "tint", 0.0) or 0.0)
        if t_idx is not None and 0 <= t_idx < len(theme_colors) and theme_colors[t_idx]:
            return _apply_tint(theme_colors[t_idx], tint)
        return None
    if ctype == "indexed":
        idx = getattr(color_obj, "indexed", None)
        if idx is not None and idx not in {64, 65} and 0 <= idx < len(COLOR_INDEX):
            return "#" + str(COLOR_INDEX[idx])[-6:]
        return None
    rgb = getattr(color_obj, "rgb", None)
    if isinstance(rgb, str) and rgb not in {"00000000", ""} and len(rgb) in {6, 8}:
        return "#" + rgb[-6:]
    return None


def _border_css(side, theme_colors: list) -> str:
    if side is None or not side.style:
        return ""
    w = "2px" if side.style in {"medium", "thick"} else "1px"
    line = "dashed" if "dash" in side.style else ("dotted" if "dot" in side.style else ("double" if side.style == "double" else "solid"))
    col = _resolve_color(side.color, theme_colors) or "#94A3B8"
    return f"{w} {line} {col}"


def _save_media_url(raw_bytes: bytes, media_path: str, src_rect=None, xfrm=None) -> tuple:
    ext = posixpath.splitext(media_path)[1].lower() or ".png"
    mime = mimetypes.guess_type(media_path)[0] or "image/png"
    needs_crop = bool(src_rect and any(src_rect.get(k, 0) != 0 for k in ("l", "t", "r", "b")))
    needs_xfrm = bool(xfrm and (xfrm.get("rot", 0) != 0 or xfrm.get("flipH") or xfrm.get("flipV")))

    if Image is not None and (ext in {".emf", ".wmf", ".bmp", ".tif", ".tiff"} or needs_crop or needs_xfrm):
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                img = img.convert("RGBA")
                if needs_crop:
                    w, h = img.size
                    l = max(0, round(w * (src_rect["l"] / 100000.0)))
                    t = max(0, round(h * (src_rect["t"] / 100000.0)))
                    r = min(w, round(w * (1.0 - src_rect["r"] / 100000.0)))
                    b = min(h, round(h * (1.0 - src_rect["b"] / 100000.0)))
                    if r > l and b > t:
                        img = img.crop((l, t, r, b))
                if xfrm:
                    tr = getattr(Image, "Transpose", Image)
                    if xfrm.get("flipH"):
                        img = img.transpose(tr.FLIP_LEFT_RIGHT)
                    if xfrm.get("flipV"):
                        img = img.transpose(tr.FLIP_TOP_BOTTOM)
                    rot = xfrm.get("rot", 0)
                    if rot:
                        img = img.rotate(-(rot / 60000.0), expand=True)
                out = io.BytesIO()
                img.save(out, format="PNG")
                raw_bytes, ext, mime = out.getvalue(), ".png", "image/png"
        except Exception:
            pass

    upload_dir = os.path.join(app.root_path, "static", "uploads", "excel_imgs")
    os.makedirs(upload_dir, exist_ok=True)
    fname = f"{hashlib.sha1(raw_bytes).hexdigest()[:16]}{ext}"
    fpath = os.path.join(upload_dir, fname)
    if not os.path.exists(fpath):
        with open(fpath, "wb") as f:
            f.write(raw_bytes)
    return f"/static/uploads/excel_imgs/{fname}", mime


def _cum(sizes: list) -> list:
    acc = [0.0]
    for s in sizes:
        acc.append(acc[-1] + s)
    return acc


def _idx_px(cum_pos: list, px: float) -> int:
    for idx in range(1, len(cum_pos)):
        if px <= cum_pos[idx]:
            return idx
    return max(1, len(cum_pos) - 1)


def _extract_pics(el: ET.Element) -> list:
    pics = []
    for ch in el:
        if ch.tag.endswith("Fallback"):
            continue
        if ch.tag.endswith("pic"):
            blip, src_rect, xfrm_info = None, None, {}
            for sub in ch.iter():
                stag = sub.tag.split("}")[-1]
                if stag == "blip" and blip is None:
                    blip = sub.attrib.get(f"{{{NS['r']}}}embed") or sub.attrib.get(f"{{{NS['r']}}}link")
                elif stag == "srcRect" and src_rect is None:
                    src_rect = {
                        "l": int(sub.attrib.get("l", "0")),
                        "t": int(sub.attrib.get("t", "0")),
                        "r": int(sub.attrib.get("r", "0")),
                        "b": int(sub.attrib.get("b", "0")),
                    }
                elif stag == "xfrm" and not xfrm_info:
                    xfrm_info = {
                        "rot": int(sub.attrib.get("rot", "0")),
                        "flipH": sub.attrib.get("flipH") in {"1", "true"},
                        "flipV": sub.attrib.get("flipV") in {"1", "true"},
                    }
            if blip:
                pics.append({"rid": blip, "src_rect": src_rect, "xfrm": xfrm_info})
        else:
            pics.extend(_extract_pics(ch))
    if not pics:
        blip, src_rect = None, None
        for sub in el.iter():
            if sub.tag.endswith("Fallback"):
                break
            stag = sub.tag.split("}")[-1]
            if stag == "blip" and blip is None:
                blip = sub.attrib.get(f"{{{NS['r']}}}embed") or sub.attrib.get(f"{{{NS['r']}}}link")
            elif stag == "srcRect" and src_rect is None:
                src_rect = {
                    "l": int(sub.attrib.get("l", "0")),
                    "t": int(sub.attrib.get("t", "0")),
                    "r": int(sub.attrib.get("r", "0")),
                    "b": int(sub.attrib.get("b", "0")),
                }
        if blip:
            pics.append({"rid": blip, "src_rect": src_rect, "xfrm": {}})
    return pics


def _floating_imgs(zf: zipfile.ZipFile, sheet_path: str, col_cum: list, row_cum: list) -> list:
    imgs = []
    srels = _rels(zf, sheet_path)
    drawings = [v["target"] for v in srels.values() if v["type"].endswith("/drawing") and v["target"] in zf.namelist()]
    for dp in drawings:
        drels = _rels(zf, dp)
        root = ET.fromstring(zf.read(dp))
        anchors = []
        for ch in root:
            if ch.tag.endswith("AlternateContent"):
                choice = ch.find("mc:Choice", NS)
                if choice is not None:
                    anchors.extend(list(choice))
            else:
                anchors.append(ch)
        for anc in anchors:
            tag = anc.tag.split("}")[-1]
            if tag not in {"twoCellAnchor", "oneCellAnchor", "absoluteAnchor"}:
                continue
            pics = _extract_pics(anc)
            if not pics:
                continue

            if tag == "twoCellAnchor":
                fr, to = anc.find("xdr:from", NS), anc.find("xdr:to", NS)
                if fr is None or to is None:
                    continue
                fc, frow = int(fr.findtext("xdr:col", "0", NS)), int(fr.findtext("xdr:row", "0", NS))
                fco, fro = float(fr.findtext("xdr:colOff", "0", NS)) / EMU_PER_PX, float(fr.findtext("xdr:rowOff", "0", NS)) / EMU_PER_PX
                tc, trow = int(to.findtext("xdr:col", "0", NS)), int(to.findtext("xdr:row", "0", NS))
                tco, tro = float(to.findtext("xdr:colOff", "0", NS)) / EMU_PER_PX, float(to.findtext("xdr:rowOff", "0", NS)) / EMU_PER_PX
                x1 = (col_cum[fc] if 0 <= fc < len(col_cum) else col_cum[-1]) + fco
                y1 = (row_cum[frow] if 0 <= frow < len(row_cum) else row_cum[-1]) + fro
                x2 = (col_cum[tc] if 0 <= tc < len(col_cum) else col_cum[-1]) + tco
                y2 = (row_cum[trow] if 0 <= trow < len(row_cum) else row_cum[-1]) + tro
                w_px, h_px = max(20.0, x2 - x1), max(20.0, y2 - y1)
                row_i, col_i = _idx_px(row_cum, (y1 + y2) / 2.0), _idx_px(col_cum, (x1 + x2) / 2.0)
                from_r, from_c = frow + 1, fc + 1
                end_r = _idx_px(row_cum, max(y1 + 2.0, y2 - 2.0))
                end_c = _idx_px(col_cum, max(x1 + 2.0, x2 - 2.0))
            elif tag == "oneCellAnchor":
                fr, ext = anc.find("xdr:from", NS), anc.find("xdr:ext", NS)
                if fr is None:
                    continue
                fc, frow = int(fr.findtext("xdr:col", "0", NS)), int(fr.findtext("xdr:row", "0", NS))
                fco, fro = float(fr.findtext("xdr:colOff", "0", NS)) / EMU_PER_PX, float(fr.findtext("xdr:rowOff", "0", NS)) / EMU_PER_PX
                w_px = float(ext.attrib.get("cx", "0")) / EMU_PER_PX if ext is not None else 48.0
                h_px = float(ext.attrib.get("cy", "0")) / EMU_PER_PX if ext is not None else 48.0
                x1 = (col_cum[fc] if 0 <= fc < len(col_cum) else col_cum[-1]) + fco
                y1 = (row_cum[frow] if 0 <= frow < len(row_cum) else row_cum[-1]) + fro
                row_i, col_i = _idx_px(row_cum, y1 + h_px / 2.0), _idx_px(col_cum, x1 + w_px / 2.0)
                from_r, from_c = frow + 1, fc + 1
                end_r = _idx_px(row_cum, y1 + max(2.0, h_px - 2.0))
                end_c = _idx_px(col_cum, x1 + max(2.0, w_px - 2.0))
            else:
                pos, ext = anc.find("xdr:pos", NS), anc.find("xdr:ext", NS)
                x1 = float(pos.attrib.get("x", "0")) / EMU_PER_PX if pos is not None else 0.0
                y1 = float(pos.attrib.get("y", "0")) / EMU_PER_PX if pos is not None else 0.0
                w_px = float(ext.attrib.get("cx", "0")) / EMU_PER_PX if ext is not None else 48.0
                h_px = float(ext.attrib.get("cy", "0")) / EMU_PER_PX if ext is not None else 48.0
                row_i, col_i = _idx_px(row_cum, y1 + h_px / 2.0), _idx_px(col_cum, x1 + w_px / 2.0)
                from_r, from_c, end_r, end_c = row_i, col_i, row_i, col_i

            for p in pics:
                rid = p["rid"]
                if rid not in drels or drels[rid].get("mode") == "External":
                    continue
                mp = drels[rid]["target"]
                if mp not in zf.namelist():
                    continue
                url, mime = _save_media_url(zf.read(mp), mp, p["src_rect"], p["xfrm"])
                imgs.append({
                    "mode": "floating", "row": row_i, "col": col_i,
                    "from_row": from_r, "from_col": from_c,
                    "to_row": max(from_r, end_r), "to_col": max(from_c, end_c),
                    "width_px": round(w_px, 1), "height_px": round(h_px, 1),
                    "filename": posixpath.basename(mp), "mime": mime, "data_url": url,
                })
    return imgs


def _rich_imgs(zf: zipfile.ZipFile) -> dict:
    names = set(zf.namelist())
    if not {"xl/metadata.xml", "xl/richData/rdRichValue.xml", "xl/richData/richValueRel.xml"}.issubset(names):
        return {}
    rv_rels = _rels(zf, "xl/richData/richValueRel.xml")
    rel_media = [rv_rels.get(el.attrib.get(f"{{{NS['r']}}}id", ""), {}).get("target", "") for el in ET.fromstring(zf.read("xl/richData/richValueRel.xml"))]
    img_idx = 0
    if "xl/richData/rdRichValueStructure.xml" in names:
        for s_el in ET.fromstring(zf.read("xl/richData/rdRichValueStructure.xml")):
            if s_el.attrib.get("t") == "_localImage":
                for i, k in enumerate(s_el):
                    if k.attrib.get("n") == "_rvRel:LocalImageIdentifier":
                        img_idx = i
                        break
    rv_list = list(ET.fromstring(zf.read("xl/richData/rdRichValue.xml")))
    meta = ET.fromstring(zf.read("xl/metadata.xml"))
    rich_t = None
    mtypes = meta.find("main:metadataTypes", NS)
    if mtypes is not None:
        for i, mt in enumerate(mtypes.findall("main:metadataType", NS), start=1):
            if mt.attrib.get("name") == "XLRICHVALUE":
                rich_t = str(i)
                break
    vm_map = {}
    val_meta = meta.find("main:valueMetadata", NS)
    if val_meta is None:
        return {}
    for vm_i, bk in enumerate(val_meta.findall("main:bk", NS), start=1):
        for rc in bk.findall("main:rc", NS):
            if rich_t and rc.attrib.get("t") != rich_t:
                continue
            rv_i = int(rc.attrib.get("v", "-1"))
            if 0 <= rv_i < len(rv_list):
                vals = [v.text for v in rv_list[rv_i]]
                if img_idx < len(vals) and vals[img_idx] is not None:
                    ri = int(vals[img_idx])
                    if 0 <= ri < len(rel_media) and rel_media[ri] in names:
                        url, mime = _save_media_url(zf.read(rel_media[ri]), rel_media[ri])
                        vm_map[vm_i] = (url, mime, posixpath.basename(rel_media[ri]))
    return vm_map


def _in_cell_imgs(zf: zipfile.ZipFile, sheet_path: str, vm_map: dict) -> list:
    if not vm_map or sheet_path not in zf.namelist():
        return []
    imgs = []
    for c_el in ET.fromstring(zf.read(sheet_path)).findall(".//main:sheetData/main:row/main:c", NS):
        vm, ref = c_el.attrib.get("vm"), c_el.attrib.get("r")
        if vm and ref and int(vm) in vm_map:
            r, c = coordinate_to_tuple(ref)
            url, mime, fname = vm_map[int(vm)]
            imgs.append({
                "mode": "in_cell", "row": r, "col": c,
                "from_row": r, "from_col": c, "to_row": r, "to_col": c,
                "width_px": 56.0, "height_px": 56.0,
                "filename": fname, "mime": mime, "data_url": url,
            })
    return imgs


def _sheet_paths(zf: zipfile.ZipFile) -> dict:
    wb_rels = _rels(zf, "xl/workbook.xml")
    return {
        sh.attrib.get("name", ""): wb_rels[sh.attrib.get(f"{{{NS['r']}}}id", "")]["target"]
        for sh in ET.fromstring(zf.read("xl/workbook.xml")).findall(".//main:sheets/main:sheet", NS)
        if sh.attrib.get(f"{{{NS['r']}}}id", "") in wb_rels
    }


def _fmt_val(v) -> str:
    if v is None:
        return ""
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.strftime("%d/%m/%Y")
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def _extract_sustancias_resumen(rows_out: list) -> list:
    header_idx = 0
    for idx, row in enumerate(rows_out):
        non_empty = [c for c in row["cells"] if c["value"].strip()]
        if len(non_empty) >= 2:
            header_idx = idx
            break
    sustancias = []
    for row in rows_out[header_idx + 1:]:
        vals = [c["value"].strip() for c in row["cells"] if c["value"].strip()]
        imgs = [im["data_url"] for c in row["cells"] for im in c["images"]]
        if not vals and not imgs:
            continue
        sustancias.append({
            "nombre": vals[0] if len(vals) > 0 else "Registro",
            "ubicacion": vals[1] if len(vals) > 1 else "-",
            "min": vals[2] if len(vals) > 2 else "-",
            "max": vals[3] if len(vals) > 3 else "-",
            "consumo": vals[4] if len(vals) > 4 else "-",
            "clase": vals[5] if len(vals) > 5 else "-",
            "pictograma_imgs": imgs,
            "pictograma": "",
            "palabra": vals[6] if len(vals) > 6 else "-",
        })
    return sustancias


def parse_excel_exact(file_bytes: bytes, filename: str) -> dict:
    wb = load_workbook(io.BytesIO(file_bytes), data_only=True)
    zf = zipfile.ZipFile(io.BytesIO(file_bytes), "r")
    theme_colors = _load_theme_colors(zf)
    paths, vm_map, sheets_out, sustancias_all = _sheet_paths(zf), _rich_imgs(zf), [], []
    try:
        with zf:
            for name in wb.sheetnames:
                ws = wb[name]
                if not hasattr(ws, "merged_cells") or ws.sheet_state == "hidden":
                    continue
                raw_max_r, raw_max_c = ws.max_row or 0, ws.max_column or 0
                def_w = getattr(ws.sheet_format, "defaultColWidth", None) or 10.5
                def_h = getattr(ws.sheet_format, "defaultRowHeight", None) or 18.0

                col_w, hidden_cols = [], set()
                for c in range(1, raw_max_c + 1):
                    dim = ws.column_dimensions.get(get_column_letter(c))
                    if dim and dim.hidden:
                        hidden_cols.add(c)
                        col_w.append(0.0)
                    else:
                        w = dim.width if (dim and dim.width) else def_w
                        col_w.append(round(w * 7.5 + 5.0, 1))

                row_h, hidden_rows = [], set()
                for r in range(1, raw_max_r + 1):
                    dim = ws.row_dimensions.get(r)
                    if dim and dim.hidden:
                        hidden_rows.add(r)
                        row_h.append(0.0)
                    else:
                        h = dim.height if (dim and dim.height) else def_h
                        row_h.append(round(h * (96.0 / 72.0), 1))

                col_cum, row_cum = _cum(col_w), _cum(row_h)

                sp = paths.get(name, "")
                imgs = (_floating_imgs(zf, sp, col_cum, row_cum) + _in_cell_imgs(zf, sp, vm_map)) if sp else []

                last_r, last_c = 0, 0
                for r in range(1, raw_max_r + 1):
                    if r in hidden_rows:
                        continue
                    for c in range(1, raw_max_c + 1):
                        if c in hidden_cols:
                            continue
                        v = ws.cell(row=r, column=c).value
                        if v is not None and str(v).strip() != "":
                            last_r, last_c = max(last_r, r), max(last_c, c)
                for im in imgs:
                    last_r = max(last_r, im["to_row"])
                    last_c = max(last_c, im["to_col"])
                for mr in ws.merged_cells.ranges:
                    if ws.cell(row=mr.min_row, column=mr.min_col).value is not None:
                        last_r, last_c = max(last_r, mr.max_row), max(last_c, mr.max_col)

                max_row, max_col = last_r, last_c
                if max_row == 0 or max_col == 0:
                    continue

                merges, covered = {}, set()
                merge_boxes = []
                for mr in ws.merged_cells.ranges:
                    if mr.min_row > max_row or mr.min_col > max_col:
                        continue
                    end_r, end_c = min(mr.max_row, max_row), min(mr.max_col, max_col)
                    merges[(mr.min_row, mr.min_col)] = (end_r - mr.min_row + 1, end_c - mr.min_col + 1)
                    merge_boxes.append((mr.min_row, mr.min_col, end_r, end_c))
                    for r in range(mr.min_row, end_r + 1):
                        for c in range(mr.min_col, end_c + 1):
                            if (r, c) != (mr.min_row, mr.min_col):
                                covered.add((r, c))

                by_cell, overlay_imgs = {}, []
                for im in imgs:
                    spans_multi = (im["to_row"] > im["from_row"] or im["to_col"] > im["from_col"])
                    inside_one_merge = any(
                        mr1 <= im["from_row"] and im["to_row"] <= mr2 and mc1 <= im["from_col"] and im["to_col"] <= mc2
                        for (mr1, mc1, mr2, mc2) in merge_boxes
                    )
                    if im["mode"] == "floating" and spans_multi and not inside_one_merge:
                        has_text = any(
                            ws.cell(row=rr, column=cc).value is not None and str(ws.cell(row=rr, column=cc).value).strip() != ""
                            for rr in range(im["from_row"], min(im["to_row"], max_row) + 1)
                            for cc in range(im["from_col"], min(im["to_col"], max_col) + 1)
                        )
                        if not has_text:
                            overlay_imgs.append(im)
                            continue
                    by_cell.setdefault((im["row"], im["col"]), []).append(im)

                rows_out = []
                for r in range(1, max_row + 1):
                    if r in hidden_rows:
                        continue
                    cells_out = []
                    for c in range(1, max_col + 1):
                        if c in hidden_cols or (r, c) in covered:
                            continue
                        cell = ws.cell(row=r, column=c)
                        rs, cs = merges.get((r, c), (1, 1))
                        c_imgs = []
                        for mr in range(r, r + rs):
                            for mc in range(c, c + cs):
                                c_imgs.extend(by_cell.get((mr, mc), []))

                        bg = None
                        if cell.fill and cell.fill.fill_type == "solid":
                            bg = _resolve_color(cell.fill.start_color, theme_colors)
                            if bg == "#000000" and getattr(cell.fill.start_color, "rgb", "") == "00000000":
                                bg = None

                        fg = _resolve_color(cell.font.color, theme_colors) if cell.font else None
                        fsize = round(float(cell.font.size) * 1.2, 1) if (cell.font and cell.font.size) else 12.0
                        bold = bool(cell.font and cell.font.bold)
                        align = (cell.alignment.horizontal if cell.alignment else None) or "left"
                        valign = (cell.alignment.vertical if cell.alignment else None) or "middle"
                        if valign == "center":
                            valign = "middle"

                        bt = _border_css(cell.border.top if cell.border else None, theme_colors)
                        bb = _border_css(cell.border.bottom if cell.border else None, theme_colors)
                        bl = _border_css(cell.border.left if cell.border else None, theme_colors)
                        br = _border_css(cell.border.right if cell.border else None, theme_colors)

                        cells_out.append({
                            "row": r, "col": c, "rowspan": rs, "colspan": cs,
                            "value": _fmt_val(cell.value),
                            "bg": bg, "color": fg, "bold": bold, "size": fsize,
                            "align": align, "valign": valign,
                            "bt": bt, "bb": bb, "bl": bl, "br": br,
                            "images": c_imgs,
                        })
                    rows_out.append({
                        "row_num": r,
                        "height_px": row_h[r - 1] if r - 1 < len(row_h) else 24.0,
                        "cells": cells_out,
                    })

                visible_col_w = [col_w[c - 1] for c in range(1, max_col + 1) if c not in hidden_cols]
                sustancias_all.extend(_extract_sustancias_resumen(rows_out))
                sheets_out.append({
                    "name": name,
                    "max_row": max_row,
                    "max_col": max_col,
                    "col_widths": visible_col_w,
                    "rows": rows_out,
                    "overlay_images": overlay_imgs,
                    "total_images": len(imgs),
                })
    finally:
        wb.close()

    return {"filename": filename, "sheets": sheets_out, "sustancias": sustancias_all}


@app.route("/")
def index():
    return render_template("Index.html")


@app.route("/api/supervisor/estado", methods=["GET"])
def supervisor_estado():
    correo = session.get("supervisor_correo", "")
    return jsonify({"autenticado": bool(correo), "correo": correo})


@app.route("/api/supervisor/login", methods=["POST"])
def supervisor_login():
    data = request.get_json(silent=True) or {}
    correo = (data.get("correo") or "").strip().lower()
    password = data.get("password") or ""
    if correo == SUPERVISOR_CORREO and hmac.compare_digest(password, SUPERVISOR_PASSWORD):
        session["supervisor_correo"] = correo
        return jsonify({"ok": True, "correo": correo})
    return jsonify({"ok": False, "error": "Correo o contraseña incorrectos."}), 401


@app.route("/api/supervisor/logout", methods=["POST"])
def supervisor_logout():
    session.pop("supervisor_correo", None)
    return jsonify({"ok": True})


@app.route("/api/leer-excel", methods=["POST"])
def leer_excel():
    if not HAS_OPENPYXL:
        return jsonify({"error": "Falta instalar openpyxl: pip install openpyxl pillow"}), 500
    if "archivo" not in request.files:
        return jsonify({"error": "No se envió ningún archivo"}), 400
    archivo = request.files["archivo"]
    if not archivo.filename:
        return jsonify({"error": "Nombre de archivo vacío"}), 400
    if archivo.filename.lower().endswith(".xls"):
        return jsonify({"error": "El formato antiguo .xls no admite imágenes OOXML; guárdalo como .xlsx en Excel y súbelo de nuevo."}), 400
    try:
        return jsonify(parse_excel_exact(archivo.read(), archivo.filename))
    except Exception as e:
        return jsonify({"error": f"Error leyendo el Excel: {str(e)}"}), 500


if __name__ == "__main__":
    if not HAS_OPENPYXL:
        print("[AVISO] Falta instalar openpyxl. Ejecuta: pip install openpyxl pillow")
    if Image is None:
        print("[AVISO] Falta instalar pillow (necesario para recortar pictogramas). Ejecuta: pip install pillow")
    print("Iniciando servidor en: http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=True)