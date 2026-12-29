#!/usr/bin/env python3
"""Met à jour les « ?v= » de admin/index.html d'après le contenu des fichiers, pour que les navigateurs prennent la nouvelle version.
À lancer avant chaque mise en ligne : python3 admin/versions.py"""
import hashlib, pathlib, re
ici = pathlib.Path(__file__).parent
page = ici / "index.html"
def version(m):
    f = ici / m[2]
    return m[0] if "/carte/" in m[2] else f'{m[1]}="{m[2]}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:8]}"'
page.write_text(re.sub(r'(src|href)="([^"?]+)\?v=[^"]*"', version, page.read_text()))
