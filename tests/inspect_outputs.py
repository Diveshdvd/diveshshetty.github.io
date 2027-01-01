"""Independent output checks. Run with PyMuPDF after npm run test:pilot."""
from pathlib import Path
from zipfile import ZipFile
import fitz

root = Path(__file__).resolve().parent
results = root / "results"
fixtures = root / "fixtures"

def open_result(name):
    return fitz.open(results / (name + ".pdf"))

def texts(name):
    with open_result(name) as doc:
        return [page.get_text().strip() for page in doc]

source = ["multi Page 1", "multi Page 2", "multi Page 3"]
assert texts("multi-merge") == source + ["one Page 1"]
assert texts("multi-delete") == [source[0], source[2]]
assert texts("multi-extract") == [source[1]]
assert texts("multi-reorder") == [source[2], *source[:2]]
assert texts("multi-duplicate") == [source[0], source[1], source[1], source[2]]
assert texts("multi-blank") == source + [""]
assert texts("multi-split-1") == [source[0]]
assert texts("multi-resize") == texts("multi-background") == source
assert texts("damaged-repair") == ["one Page 1"]
assert len(texts("one-merge")) == 501
print("Checked page text, page order, blank page, split, recovery and 501-page merge")

with open_result("form-flatten") as doc:
    assert not list(doc[0].widgets())
    assert doc.xref_get_key(doc[0].xref, "Annots")[1] in ("null", "[]")
with open_result("form-forms") as doc:
    assert next(doc[0].widgets()).field_value == "Test user"
with open_result("one-metadata") as doc:
    assert not doc.metadata["author"] and not doc.metadata["title"]
with open_result("one-protect") as doc:
    assert doc.needs_pass and not doc.authenticate("wrong")
    assert doc.authenticate("Test pass 234!")
    assert "AES" in doc.metadata["encryption"] and "256" in doc.metadata["encryption"]
assert texts("protected-unlock") == ["one Page 1"]
print("Checked form fields, flattened annotation references, metadata and AES-256 round trip")

with open_result("one-redact") as doc:
    page = doc[0]
    assert not page.get_text().strip() and not page.get_fonts()
    assert len(page.get_images()) == 1 and not page.get_xobjects()
    assert page.get_pixmap().pixel(120, 76) == (0, 0, 0)
    assert not doc.embfile_count()
for name in ["one-edit", "one-sign", "one-mark", "one-number"]:
    with open_result(name) as doc:
        assert doc[0].get_images() and doc[0].get_text().strip() == "one Page 1"
with open_result("scan-searchable") as doc:
    assert len(doc) == 2
    assert all("LOCAL DOCUMENT" in p.get_text() and p.get_images() for p in doc)
    assert doc[0].rect == fitz.Rect(0, 0, 600, 750)
assert "LOCAL DOCUMENT" in texts("photo-searchable")[0]
print("Checked image-only redaction, overlay layers and searchable OCR page size and text")

for name in ["test-webin", "note-create", "output-docin", "output-sheetin"]:
    assert any(texts(name))
assert "Local text" in texts("test-webin")[0]
assert "should never run" not in texts("test-webin")[0]
with ZipFile(results / "table-slides-2.pptx") as deck:
    slide = deck.read("ppt/slides/slide1.xml")
    assert b"Science" in slide and b"<p:pic>" in slide
assert (results / "image-compress-2.pdf").stat().st_size < (fixtures / "image.pdf").stat().st_size
print("Checked Office imports, inert HTML, editable PowerPoint text and JPEG compression")
