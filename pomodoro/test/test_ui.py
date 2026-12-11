import unittest
from html.parser import HTMLParser
from pathlib import Path


WEB_DIR = Path(__file__).resolve().parents[1] / "web"


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.elements = []
        self.buttons = []
        self.button = None
        self.text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.elements.append((tag, attrs))
        if tag == "button":
            self.button = {"attrs": attrs, "text": ""}

    def handle_data(self, data):
        self.text.append(data)
        if self.button is not None:
            self.button["text"] += data

    def handle_endtag(self, tag):
        if tag == "button" and self.button is not None:
            self.button["text"] = self.button["text"].strip()
            self.buttons.append(self.button)
            self.button = None


class TimerPageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = PageParser()
        cls.page.feed((WEB_DIR / "index.html").read_text(encoding="utf-8"))
        cls.page.close()

    def test_controls_start_disabled_until_javascript_initializes(self):
        buttons = {button["text"]: button["attrs"] for button in self.page.buttons}
        self.assertEqual(set(buttons), {"開始", "リセット"})
        for attrs in buttons.values():
            self.assertIn("disabled", attrs)
            self.assertEqual(attrs.get("type"), "button")

    def test_sections_have_accessible_names(self):
        sections = [attrs for tag, attrs in self.page.elements if tag == "section"]
        ids = {attrs["id"] for _, attrs in self.page.elements if "id" in attrs}
        self.assertEqual(len(sections), 2)
        for section in sections:
            label = section.get("aria-label")
            labelledby = section.get("aria-labelledby")
            self.assertTrue(label or labelledby)
            if labelledby:
                self.assertTrue(set(labelledby.split()).issubset(ids))

    def test_stylesheet_and_module_reference_existing_files(self):
        styles = [
            attrs.get("href") for tag, attrs in self.page.elements
            if tag == "link" and attrs.get("rel") == "stylesheet"
        ]
        modules = [
            attrs.get("src") for tag, attrs in self.page.elements
            if tag == "script" and attrs.get("type") == "module"
        ]
        self.assertEqual(len(styles), 1)
        self.assertEqual(len(modules), 1)
        for url in styles + modules:
            self.assertTrue(url and url.startswith("/static/"))
            filename = url[len("/static/"):]
            self.assertTrue(filename and "/" not in filename)
            self.assertTrue((WEB_DIR / filename).is_file())


if __name__ == "__main__":
    unittest.main()
