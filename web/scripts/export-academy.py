import json
from html import escape
from pathlib import Path

from reportlab.lib import colors
from reportlab.graphics.shapes import Circle, Drawing, Line, String
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "src/lib/academy/guide.json"
PDF = ROOT / "static/buku-pedoman-market-labs.pdf"
INK, MUTED, ACCENT = map(colors.HexColor, ("#192421", "#48605a", "#087454"))
FONT_FILES = (
    (Path("C:/Windows/Fonts/arial.ttf"), Path("C:/Windows/Fonts/arialbd.ttf")),
    (Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
     Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")),
)
REGULAR, BOLD = next((pair for pair in FONT_FILES if all(f.is_file() for f in pair)), (None, None))
if REGULAR is None:
    raise RuntimeError("Install Arial or DejaVu Sans to export the guide")
pdfmetrics.registerFont(TTFont("Guide", str(REGULAR)))
pdfmetrics.registerFont(TTFont("GuideBold", str(BOLD)))
pdfmetrics.registerFontFamily("Guide", normal="Guide", bold="GuideBold")

title = ParagraphStyle("Title", fontName="GuideBold", fontSize=38, leading=42,
                       textColor=INK, spaceAfter=16)
heading = ParagraphStyle("Heading", fontName="GuideBold", fontSize=19, leading=23,
                         textColor=INK, spaceAfter=9)
small = ParagraphStyle("Small", fontName="GuideBold", fontSize=9.5, leading=14,
                       textColor=ACCENT, spaceAfter=5)
body = ParagraphStyle("Body", fontName="Guide", fontSize=10.5, leading=15,
                      alignment=TA_LEFT, textColor=INK, spaceAfter=8)
toc = ParagraphStyle("TOC", parent=body, textColor=ACCENT, leading=16, spaceAfter=5)
example = ParagraphStyle("Example", parent=body, backColor=colors.HexColor("#edf4f1"),
                         borderPadding=9, spaceBefore=5, spaceAfter=14)


def fibonacci_scale(points):
    drawing = Drawing(375, 78)
    for i, point in enumerate(points):
        y = 68 - i * 14
        drawing.add(String(0, y - 3, point["label"], fontName="Guide", fontSize=9, fillColor=INK))
        drawing.add(String(108, y - 3, point["price"], fontName="GuideBold", fontSize=9, fillColor=INK))
        drawing.add(Line(190, y, 365, y, strokeColor=MUTED, strokeWidth=.45))
        drawing.add(Circle(190 + 175 * point["level"] / 100, y, 2.5,
                           fillColor=ACCENT, strokeColor=None))
    return drawing


def make_pdf():
    guide = json.loads(GUIDE.read_text(encoding="utf-8-sig"))
    PDF.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(PDF), pagesize=A4, title=guide["title"], author="Market Labs",
                            leftMargin=54, rightMargin=54, topMargin=54, bottomMargin=55)
    pages = [
        Spacer(1, 28),
        Paragraph(escape(guide["edition"]), small),
        Paragraph(escape(guide["title"]), title),
        Paragraph(escape(guide["intro"]), body),
        Spacer(1, 16),
        Paragraph("Daftar bab", heading),
    ]
    for i, chapter in enumerate(guide["chapters"], 1):
        pages.append(Paragraph(
            f'<link href="#{chapter["id"]}">{i:02d} · {escape(chapter["title"])}</link>', toc
        ))
    pages += [Paragraph('<link href="#referensi">Referensi</link>', toc), PageBreak()]
    for i, chapter in enumerate(guide["chapters"], 1):
        label = "Hasil backtest lokal" if chapter["id"] in {"ihsg", "support"} else "Contoh"
        pages.extend([
            KeepTogether([
                Paragraph(f'<a name="{chapter["id"]}"/>Bab {i}', small),
                Paragraph(escape(chapter["title"]), heading),
                Paragraph(escape(chapter["concept"]), body),
                Paragraph("Cara membaca", small),
                Paragraph(escape(chapter["use"]), body),
                Paragraph(f'<b>{label}</b><br/>{escape(chapter["example"])}', example),
                *([fibonacci_scale(guide["fibonacciExample"])] if chapter["id"] == "fibonacci" else []),
            ]),
            Spacer(1, 12),
        ])
    pages.append(KeepTogether([
        Paragraph('<a name="referensi"/>Referensi', heading),
        *(Paragraph(f'<link href="{escape(s["url"], quote=True)}">{escape(s["label"])}</link>', toc)
          for s in guide["sources"]),
    ]))

    def footer(canvas, document):
        canvas.setStrokeColor(colors.HexColor("#cedbd6"))
        canvas.line(54, 40, A4[0] - 54, 40)
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 9)
        canvas.drawString(54, 26, "Market Labs  /  Buku Pedoman")
        canvas.drawRightString(A4[0] - 54, 26, str(document.page))

    doc.build(pages, onFirstPage=footer, onLaterPages=footer)


if __name__ == "__main__":
    make_pdf()
