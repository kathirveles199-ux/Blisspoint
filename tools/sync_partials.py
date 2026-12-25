#!/usr/bin/env python3
"""Copy the shared header and footer into every page that has the markers.

Usage, from the repository root:
    python3 tools/sync_partials.py          update the pages
    python3 tools/sync_partials.py --check  only report pages that are out of date

A page opts in with these comments:
    <!-- header:start --> ... <!-- header:end -->
    <!-- footer:start --> ... <!-- footer:end -->
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME_PAGES = {"index.html", "home-preview.html"}


def render(name, page):
    depth = len(page.relative_to(ROOT).parts) - 1
    # GitHub Pages serves 404.html at any address, so its links start at "/".
    root = "/" if page.name == "404.html" else "../" * depth
    # Pages with their own enquiry form send "Plan a trip" to it.
    is_home = str(page.relative_to(ROOT)) in HOME_PAGES
    values = {
        "root": root,
        "home": "#top" if is_home else f"{root}index.html",
        "contact": "#contact" if is_home else f"{root}contact.html",
    }
    html = (ROOT / "tools" / "partials" / f"{name}.html").read_text(encoding="utf-8")
    for key, value in values.items():
        html = html.replace("{{" + key + "}}", value)
    if name == "header":  # mark the current page in the menu
        html = html.replace(f'<a href="{page.name}">', f'<a href="{page.name}" aria-current="page">')
        if depth:  # packages/vagamon.html belongs to the Packages menu item
            section = f'<a href="{root}{page.parent.name}.html"'
            html = html.replace(section + ">", section + ' aria-current="true">')
    return html.strip()


def main():
    check = "--check" in sys.argv
    stale = []
    for page in sorted(ROOT.rglob("*.html")):
        if "partials" in page.parts:
            continue
        old = new = page.read_text(encoding="utf-8")
        for name in ("header", "footer"):
            pattern = rf"(<!-- {name}:start -->).*?(<!-- {name}:end -->)"
            block = render(name, page)
            new = re.sub(pattern, lambda m: f"{m[1]}\n{block}\n{m[2]}", new, flags=re.S)
        if new != old:
            stale.append(page.relative_to(ROOT))
            if not check:
                page.write_text(new, encoding="utf-8")
    for page in stale:
        print(("out of date: " if check else "updated: ") + str(page))
    return 1 if check and stale else 0


if __name__ == "__main__":
    sys.exit(main())
