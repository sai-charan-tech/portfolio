"""Check the local links and assets used by the static site with Python 3."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re
import unittest

ROOT = (Path(__file__).resolve().parent / "dist").resolve()


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if not value:
                continue
            if name in ("href", "src", "poster", "data-src"):
                self.targets.append(value)
            if name == "srcset":
                self.targets.extend(item.strip().split()[0] for item in value.split(","))
            if name == "value" and tag == "option" and "assets/" in value:
                self.targets.append(value)
            if name == "id":
                self.ids.add(value)


class SiteTest(unittest.TestCase):
    def test_pages(self):
        pages = {}
        for page in ROOT.rglob("*.html"):
            parser = Links()
            parser.feed(page.read_text(encoding="utf-8"))
            pages[page] = parser
        self.assertIn(ROOT / "index.html", pages)
        for path, parser in pages.items():
            for value in parser.targets:
                url = urlsplit(value)
                if url.scheme or url.netloc:
                    continue
                target = (path.parent / unquote(url.path)).resolve() if url.path else path
                self.assertTrue(target.is_relative_to(ROOT), value)
                self.assertTrue(target.is_file(), (path.name, value))
                if url.fragment and target in pages:
                    self.assertIn(url.fragment, pages[target].ids, (path.name, value))

    def test_styles_and_movies(self):
        for path in ROOT.rglob("*.css"):
            for value in re.findall(r"""url\(["']?([^"')]+)""", path.read_text(encoding="utf-8")):
                if not urlsplit(value).scheme:
                    self.assertTrue((path.parent / value).is_file(), value)
        videos = list(ROOT.rglob("*.mp4"))
        self.assertEqual(len(videos), 5)
        for video in videos:
            with video.open("rb") as stream:
                self.assertEqual(stream.read(8)[4:8], b"ftyp", video)


if __name__ == "__main__":
    unittest.main()
