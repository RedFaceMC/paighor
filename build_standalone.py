#!/usr/bin/env python3
"""Build paighor-standalone.html by inlining CSS/JS into index.html."""
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text(encoding='utf-8')

# Inline CSS
css = (root / 'style.css').read_text(encoding='utf-8')
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>\n{css}\n</style>', 1)

# Inline scripts in order
scripts = [
    'lib/three.min.js',
    'js/core.js',
    'js/regions.js',
    'js/story.js',
    'js/vehicles.js',
    'js/effects.js',
    'js/world.js',
    'js/player.js',
    'js/weapons.js',
    'js/phone.js',
    'js/main.js',
]
for src in scripts:
    content = (root / src).read_text(encoding='utf-8')
    tag = f'<script src="{src}"></script>'
    if tag not in html:
        raise SystemExit(f'missing tag: {tag}')
    html = html.replace(tag, f'<script>\n{content}\n</script>', 1)

out = root / 'paighor-standalone.html'
out.write_text(html, encoding='utf-8')
print(f'wrote {out.name}: {out.stat().st_size // 1024} KB, {html.count("<script")} script tags, {html.count("<style>")} style tags')
