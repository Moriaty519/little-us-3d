"""Build the standalone KTV room HTML.

The house no longer opens this room. The file keeps the 3D model so it can
still be opened on its own.
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SRC, DIST = ROOT / 'src', ROOT / 'dist'


def without_imports(source):
    return re.sub(r'^import\s+[\s\S]*?\s+from\s+[\'"][^\'"]+[\'"];?\s*', '', source, flags=re.M)


def wrap_vendor(filename, namespace, imports=None):
    source = (DIST / 'assets' / filename).read_text()
    source = without_imports(source)
    exports = re.search(r'export\s*\{([\s\S]*?)\};?\s*$', source)
    if not exports:
        raise ValueError(f'Missing exports in {filename}')
    names = re.sub(r'(\w+)\s+as\s+(\w+)', r'\2: \1', exports.group(1).strip())
    source = source[:exports.start()]
    preamble = f'const {{{imports}}}=THREE;\n' if imports else ''
    return f'const {namespace}=(()=>{{\n{preamble}{source}\nreturn {{{names}}};\n}})();\n'


def build():
    bundle = wrap_vendor('three.module.js', 'THREE')
    bundle += wrap_vendor('OrbitControls.js', 'ControlsModule', 'EventDispatcher,MOUSE,Quaternion,Spherical,TOUCH,Vector2,Vector3,Plane,Ray,MathUtils')
    bundle += 'const {OrbitControls}=ControlsModule;\n'
    bundle += wrap_vendor('RoundedBoxGeometry.js', 'GeometryModule', 'BoxGeometry,Vector3')
    bundle += 'const {RoundedBoxGeometry}=GeometryModule;\n'
    for name in ('ui.js', 'room-frame.js', 'room-details.js', 'cinema-frame.js', 'guitar-model.js', 'ktv-video.js', 'ktv-scene.js'):
        source = without_imports((SRC / name).read_text())
        source = re.sub(r'^export\s+', '', source, flags=re.M)
        bundle += source + '\n'
    bundle += (ROOT / 'tools' / 'ktv-shell.js').read_text() + '\n'
    bundle = '(()=>{\n"use strict";\n' + bundle + '\n})();\n'
    template = (ROOT / 'tools' / 'ktv-standalone.template.html').read_text()
    html = template.replace('__BUNDLE__', bundle.replace('</script', '<\\/script'))
    out = ROOT / 'ktv-room.html'
    out.write_text(html)
    print(f'Built standalone KTV room: {out.name} ({out.stat().st_size / 1024 / 1024:.1f} MB)')


if __name__ == '__main__':
    build()
