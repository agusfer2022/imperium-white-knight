#!/usr/bin/env python3
"""Sube la versión de caché del sitio: ?v=N en las hojas de estilo y en cada módulo JS.

Los celulares guardan los archivos un rato; con una versión nueva en cada URL, una
publicación nunca mezcla módulos viejos con nuevos. Uso: python3 tools/bump-version.py 7
"""
import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
v = sys.argv[1]
html = (root / 'index.html').read_text()
html = re.sub(r'(css/[\w-]+\.css|js/main\.js)\?v=\w+', rf'\1?v={v}', html)
imports = {'three': './vendor/three/three.module.js', 'three/addons/': './vendor/three/addons/'}
for f in sorted((root / 'js').rglob('*.js')):
    rel = './' + f.relative_to(root).as_posix()
    imports[rel] = f'{rel}?v={v}'
block = json.dumps({'imports': imports}, indent=2, ensure_ascii=False)
block = '\n'.join('    ' + line for line in block.splitlines())
html = re.sub(r'(<script type="importmap">\n).*?(\n  </script>)', lambda m: m.group(1) + block + m.group(2), html, flags=re.S)
(root / 'index.html').write_text(html)
# version.json: las pestañas abiertas lo consultan para recargarse solas si hay una versión nueva
(root / 'version.json').write_text(json.dumps({'v': v}) + '\n')
print(f'versión {v}:', len(imports) - 2, 'módulos')
