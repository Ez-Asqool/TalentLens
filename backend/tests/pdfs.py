"""Test files for the CV checks, generated with PyMuPDF at test time (no files in the
repository). Each function returns the bytes of one kind of upload."""

import pymupdf

from app.core.constants import MAX_CV_PAGES, MAX_CV_SIZE_BYTES

ENGLISH_CV = (
    "Jane Doe. Senior Backend Engineer.\n\n"
    "Summary: eight years of experience building data pipelines and web services in "
    "Python and PostgreSQL. I led a team of four engineers and owned the payment "
    "service from design to production.\n\n"
    "Experience: Acme Corp, 2019 to today. Designed an event-driven billing system "
    "that processes two million invoices a month. Reduced cloud costs by thirty "
    "percent by moving batch jobs to scheduled workers.\n\n"
    "Education: Bachelor of Science in Computer Science."
)
ENGLISH_CV_WITH_ARABIC_LANGUAGE_SKILL = (
    ENGLISH_CV + "\n\nLanguages: English (fluent), Arabic (native), French (basic). "
    "Native language written as العربية."
)
ARABIC_CV = (
    "مهندس برمجيات أول. خبرة ثماني سنوات في بناء خطوط البيانات وخدمات الويب "
    "باستخدام بايثون وقواعد البيانات. قدت فريقا من أربعة مهندسين وتوليت مسؤولية "
    "خدمة الدفع من التصميم حتى الإنتاج. التعليم: بكالوريوس في علوم الحاسوب."
)
FRENCH_CV = (
    "Ingénieure logicielle senior. Huit ans d'expérience dans la création de chaînes "
    "de traitement de données et de services web avec Python et PostgreSQL. J'ai "
    "dirigé une équipe de quatre ingénieurs et j'ai été responsable du service de "
    "paiement, de la conception à la mise en production. Formation : licence en "
    "informatique."
)
SPANISH_CV = (
    "Ingeniera de software sénior. Ocho años de experiencia en la creación de "
    "canalizaciones de datos y servicios web con Python y PostgreSQL. Dirigí un "
    "equipo de cuatro ingenieros y fui responsable del servicio de pagos, desde el "
    "diseño hasta la producción. Formación: licenciatura en informática."
)
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
PAGE_BOX = pymupdf.Rect(36, 36, 560, 800)


def text_pdf(text: str, pages: int = 1) -> bytes:
    """A text PDF; the HTML box picks fallback fonts, so Arabic text works too."""
    document = pymupdf.open()
    for _ in range(pages):
        page = document.new_page()
        page.insert_htmlbox(PAGE_BOX, f"<p>{text}</p>".replace("\n", "<br>"))
    return document.tobytes()


def english_pdf(text: str = ENGLISH_CV) -> bytes:
    return text_pdf(text)


def too_many_pages_pdf() -> bytes:
    return text_pdf(ENGLISH_CV, pages=MAX_CV_PAGES + 1)


def image_only_pdf(watermark: str = "") -> bytes:
    """Like a scan: an image and at most a tiny text layer (S3-E7)."""
    document = pymupdf.open()
    page = document.new_page()
    pixmap = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 64, 64), False)
    pixmap.clear_with(200)
    page.insert_image(PAGE_BOX, pixmap=pixmap)
    if watermark:
        page.insert_text((40, 40), watermark)
    return document.tobytes()


def encrypted_pdf(user_password: str = "secret") -> bytes:
    """With a user password the file cannot be opened; with an owner password only it
    opens, but is still encrypted (architecture.md section 7, step 4)."""
    document = pymupdf.open(stream=english_pdf(), filetype="pdf")
    return document.tobytes(
        encryption=pymupdf.PDF_ENCRYPT_AES_256,
        owner_pw="owner-secret",
        user_pw=user_password,
    )


def damaged_pdf() -> bytes:
    """The PDF signature followed by bytes that are no PDF."""
    return b"%PDF-1.7\n" + b"\x00garbage, not a PDF body\n" * 50


def renamed_png() -> bytes:
    return PNG_SIGNATURE + b"\x00" * 2000


def oversized_pdf() -> bytes:
    """A valid start, one byte over the limit."""
    start = english_pdf()
    return start + b"%" * (MAX_CV_SIZE_BYTES + 1 - len(start))
