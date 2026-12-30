#!/usr/bin/env python3
"""Copy the shared head block, header, trip search and footer into every page that has the markers,
version the links to site.css and site.js, and take ".html" out of the links to our own pages.

Usage, from the repository root:
    python3 tools/sync_partials.py          update the pages
    python3 tools/sync_partials.py --check  only report pages that are out of date

A page opts in with these comments:
    <!-- head:start --> ... <!-- head:end -->
    <!-- header:start --> ... <!-- header:end -->
    <!-- search:start --> ... <!-- search:end -->
    <!-- footer:start --> ... <!-- footer:end -->
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME_PAGES = {"index.html"}
# Pages, besides the homepage, with their own enquiry form.
FORM_PAGES = {"college-tours.html"}
# Pages that sit under a menu item without being in its folder.
MENU_PARENT = {"college-tours.html": "group-tours"}
# Folders whose menu item has a different name.
FOLDER_PARENT = {"trips": "experiences"}

# How each page opens (see "Page openings" in site.css). Pages in a folder share one.
OPENINGS = {
    "index.html": "horizon",
    "destinations.html": "ridge",
    "group-tours.html": "seats",
    "college-tours.html": "page",
    "packages.html": "days",
    "experiences.html": "lens",
    "about.html": "doors",
    "contact.html": "message",
    "package-details.html": "road",
    "destinations/": "slope",
    "packages/": "road",
    "trips/": "lens",
}


def set_opening(html, page):
    address = page.relative_to(ROOT).as_posix()
    opening = OPENINGS.get(address) or OPENINGS.get(address.split("/")[0] + "/")
    attribute = f' data-opening="{opening}"' if opening else ""
    return re.sub(r'<html lang="en-IN"[^>]*>', f'<html lang="en-IN"{attribute}>', html, count=1)


def render(name, page):
    depth = len(page.relative_to(ROOT).parts) - 1
    # GitHub Pages serves 404.html at any address, so its links start at "/".
    root = "/" if page.name == "404.html" else "../" * depth
    # Pages with their own enquiry form send "Plan a trip" to it.
    address = str(page.relative_to(ROOT))
    is_home = address in HOME_PAGES
    values = {
        "root": root,
        "home": "#top" if is_home else root or "./",
        "contact": "#contact" if is_home or address in FORM_PAGES else f"{root}contact",
    }
    html = (ROOT / "tools" / "partials" / f"{name}.html").read_text(encoding="utf-8")
    for key, value in values.items():
        html = html.replace("{{" + key + "}}", value)
    html = clean_addresses(html)
    if name == "header":  # mark the current page in the menu
        html = html.replace(f'<a href="{page.stem}">', f'<a href="{page.stem}" aria-current="page">')
        if address in MENU_PARENT:
            parent = f'<a href="{root}{MENU_PARENT[address]}"'
            html = html.replace(parent + ">", parent + ' aria-current="true">')
        if depth:  # packages/vagamon.html belongs to the Packages menu item
            parent = FOLDER_PARENT.get(page.parent.name, page.parent.name)
            section = f'<a href="{root}{parent}"'
            html = html.replace(section + ">", section + ' aria-current="true">')
    return html.strip()


def version_assets(html):
    """Add a content hash to the stylesheet and script addresses.

    Browsers keep these files for a while. A new address after each change
    stops them from showing a new page with an old stylesheet.
    """
    for asset in ("assets/css/site.css", "assets/js/site.js"):
        digest = hashlib.sha256((ROOT / asset).read_bytes()).hexdigest()[:8]
        html = re.sub(rf'({re.escape(asset)})(\?v=\w+)?"', rf'\1?v={digest}"', html)
    return html


def clean_addresses(text):
    """Take ".html" out of the addresses of our own pages: about.html becomes about.

    GitHub Pages opens about.html at both /about and /about.html. The site links
    only to the first. Links to other websites and to admin.html and crm.html stay.
    """
    def clean(match):
        folder, name = match.groups()
        if name in ("admin", "crm"):
            return match[0]
        return (folder or "./") if name == "index" else folder + name

    return re.sub(
        r'(?<=["=>])((?:https://blisspointholidays\.co\.in)?[\w./-]*/|)([\w-]+)\.html(?=["#?<])',
        clean, text)


def main():
    check = "--check" in sys.argv
    stale = []
    for page in sorted(ROOT.rglob("*.html")):
        if "partials" in page.parts:
            continue
        old = new = page.read_text(encoding="utf-8")
        for name in ("head", "header", "search", "footer"):
            pattern = rf"(<!-- {name}:start -->).*?(<!-- {name}:end -->)"
            block = render(name, page)
            new = re.sub(pattern, lambda m: f"{m[1]}\n{block}\n{m[2]}", new, flags=re.S)
        if "<!-- header:start -->" in new:
            new = set_opening(version_assets(new), page)
        if page.name not in ("admin.html", "crm.html"):
            new = clean_addresses(new)
        if new != old:
            stale.append(page.relative_to(ROOT))
            if not check:
                page.write_text(new, encoding="utf-8")
    sitemap = ROOT / "sitemap.xml"
    old = sitemap.read_text(encoding="utf-8")
    new = clean_addresses(old)
    if new != old:
        stale.append(sitemap.relative_to(ROOT))
        if not check:
            sitemap.write_text(new, encoding="utf-8")
    for page in stale:
        print(("out of date: " if check else "updated: ") + str(page))
    return 1 if check and stale else 0


if __name__ == "__main__":
    sys.exit(main())
