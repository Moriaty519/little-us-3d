"""Dev-only page that exposes the living room view as `window.room`.

Lets browser checks pose the opening, flights and moods directly instead of
racing the real animations. Output: dist/room-harness.html (not linked).
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SRC, DIST = ROOT / 'src', ROOT / 'dist'


def without_imports(source):
    return re.sub(r'^import\s+[\s\S]*?\s+from\s+[\'"][^\'"]+[\'"];?\s*', '', source, flags=re.M)


def wrap_vendor(filename, namespace, imports=None):
    source = without_imports((DIST / 'assets' / filename).read_text())
    exports = re.search(r'export\s*\{([\s\S]*?)\};?\s*$', source)
    names = re.sub(r'(\w+)\s+as\s+(\w+)', r'\2: \1', exports.group(1).strip())
    source = source[:exports.start()]
    preamble = f'const {{{imports}}}=THREE;\n' if imports else ''
    return f'const {namespace}=(()=>{{\n{preamble}{source}\nreturn {{{names}}};\n}})();\n'


MODULES = ('ui.js', 'china-map-data.js', 'cities.js', 'china-map.js', 'home-store.js', 'storage.js',
           'album-storage.js', 'album-pages.js', 'album-fold.js', 'pegboard-album.js', 'album-isolation.js',
           'room-frame.js', 'feature-frame.js', 'pop-up.js', 'cinema-frame.js', 'projection-art.js',
           'bird-character.js', 'room-life.js', 'bird-tour-flight.js', 'hand-drawn-style.js',
           'illustrated-room.js', 'scene.js')

bundle = wrap_vendor('three.module.js', 'THREE')
bundle += wrap_vendor('OrbitControls.js', 'ControlsModule', 'EventDispatcher,MOUSE,Quaternion,Spherical,TOUCH,Vector2,Vector3,Plane,Ray,MathUtils')
bundle += 'const {OrbitControls}=ControlsModule;\n'
bundle += wrap_vendor('RoundedBoxGeometry.js', 'GeometryModule', 'BoxGeometry,Vector3')
bundle += 'const {RoundedBoxGeometry}=GeometryModule;\n'
for name in MODULES:
    bundle += re.sub(r'^export\s+', '', without_imports((SRC / name).read_text()), flags=re.M) + '\n'
bundle += '''
window.selected=[];
window.room=createRoom(document.getElementById('scene'),(id,hit)=>window.selected.push([id,hit?.action||null]),
  {projection:new URLSearchParams(location.search).has('projection')});
'''
escaped = bundle.replace('</script', '<\\/script')
html = f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>room harness</title>
<style>html,body{{margin:0;height:100%;overflow:hidden}}#scene{{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 42%,#cfc5b1,#b9af9b)}}#scene canvas{{display:block;width:100%;height:100%}}</style>
</head><body><div id="scene"></div><script>(()=>{{"use strict";
{escaped}
}})();</script></body></html>'''
(DIST / 'room-harness.html').write_text(html)
print('Built dist/room-harness.html')
