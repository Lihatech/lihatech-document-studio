"""Run after node tests/renderIntent.mjs, using Python with pypdf installed."""
import json
from pathlib import Path
from tempfile import gettempdir
from pypdf import PdfReader

folder = Path(gettempdir()) / 'techliha-intent-check'
expected = json.loads((folder / 'expected-text.json').read_text(encoding='utf8'))
compact = lambda text: ''.join(text.split())
images = []
for name in ['with-stamp.pdf', 'without-stamp.pdf']:
    document = PdfReader(folder / name)
    assert len(document.pages) == 2, name
    text = compact(''.join(page.extract_text() for page in document.pages))
    for paragraph in expected:
        assert compact(paragraph) in text, f'{name}: missing or changed wording: {paragraph}'
    images.append(len(document.pages[1].images))
assert images[0] == images[1] + 1, 'Only the stamp image should disappear'
print('Both real PDFs have two pages, every template paragraph, unchanged words without added hyphenation, and one optional stamp image.')
