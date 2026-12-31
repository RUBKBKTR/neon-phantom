"""Bundle the solo game, illustrations and licensed fonts into one local HTML file."""
from base64 import b64encode
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
MIME = {".ttf": "font/ttf", ".png": "image/png", ".svg": "image/svg+xml"}


def uri(asset):
    path = ROOT / asset
    return "data:" + MIME[path.suffix] + ";base64," + b64encode(path.read_bytes()).decode("ascii")


def bundle():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for name in ('arcade.css', 'battle.css', 'team.css','cockpit.css','parts.css'):
        css = (ROOT / name).read_text(encoding="utf-8")
        css = re.sub(r"url\((assets/[^)]+)\)", lambda m: "url(" + uri(m[1]) + ")", css)
        html = html.replace(f'<link rel="stylesheet" href="{name}">', '<style>' + css + '</style>')
    for name in ('supply.js','attributes.js','systems.js','arcade.js','presentation.js','team-room.js','team.js','cockpit.js','parts.js'):
        js = (ROOT / name).read_text(encoding="utf-8")
        html = html.replace(f'<script src="{name}"></script>', '<script>' + js + '</script>')
    html = html.replace('<link rel="preload" as="image" href="assets/skyline.png">', '')
    html = html.replace('src="assets/title.svg"', 'src="' + uri("assets/title.svg") + '"')
    terms = "\n".join(f.read_text(encoding="utf-8") for f in sorted((ROOT / 'assets/fonts').glob('*-LICENSE.txt')))
    assert 'assets/' not in html and '</script>' not in terms
    return html.replace('</body>', '<script type="text/plain" id="font-licenses">\n' + terms + '</script>\n</body>')


if __name__ == "__main__":
    target = Path(sys.argv[1] if len(sys.argv) > 1 else 'neon-phantom-forge.html')
    if target.resolve() == ROOT / 'index.html':
        raise SystemExit("Choose a separate output filename")
    target.write_text(bundle(), encoding='utf-8')
    print(target, target.stat().st_size, 'bytes')
