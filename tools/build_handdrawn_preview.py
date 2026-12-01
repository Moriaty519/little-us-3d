"""Build a standalone hand-drawn living-room preview HTML (offline)."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC, DIST = ROOT / 'src', ROOT / 'dist'


def without_imports(source: str) -> str:
    return re.sub(r'^import\s+[\s\S]*?\s+from\s+[\'"][^\'"]+[\'"];?\s*', '', source, flags=re.M)


def wrap_vendor(filename: str, namespace: str, imports: str | None = None) -> str:
    source = (DIST / 'assets' / filename).read_text()
    source = without_imports(source)
    exports = re.search(r'export\s*\{([\s\S]*?)\};?\s*$', source)
    if not exports:
        raise ValueError(f'Missing exports in {filename}')
    names = exports.group(1).strip()
    names = re.sub(r'(\w+)\s+as\s+(\w+)', r'\2: \1', names)
    source = source[:exports.start()]
    preamble = f'const {{{imports}}}=THREE;\n' if imports else ''
    return f'const {namespace}=(()=>{{\n{preamble}{source}\nreturn {{{names}}};\n}})();\n'


ROOM_MODULES = (
    'ui.js',
    'china-map-data.js',
    'china-map.js',
    'wall-layout.js',
    'wall-decor.js',
    'home-store.js',
    'storage.js',
    'album-storage.js',
    'album-pages.js',
    'album-fold.js',
    'photo-wall-art.js',
    'pegboard-album.js',
    'album-isolation.js',
    'room-frame.js',
    'feature-frame.js',
    'pop-up.js',
    'room-details.js',
    'cinema-frame.js',
    'projection-art.js',
    'bird-character.js',
    'room-life.js',
    'guitar-model.js',
    'bird-tour-flight.js',
    'hand-drawn-style.js',
    'scene.js',
)

bundle = wrap_vendor('three.module.js', 'THREE')
bundle += wrap_vendor(
    'OrbitControls.js',
    'ControlsModule',
    'EventDispatcher,MOUSE,Quaternion,Spherical,TOUCH,Vector2,Vector3,Plane,Ray,MathUtils',
)
bundle += 'const {OrbitControls}=ControlsModule;\n'
bundle += wrap_vendor('RoundedBoxGeometry.js', 'GeometryModule', 'BoxGeometry,Vector3')
bundle += 'const {RoundedBoxGeometry}=GeometryModule;\n'

for name in ROOM_MODULES:
    source = without_imports((SRC / name).read_text())
    source = re.sub(r'^export\s+', '', source, flags=re.M)
    if name == 'scene.js':
        needle = 'return {birdTourCue:'
        inject = (
            'applyHandDrawnStyle({scene,room,renderer,sun,fill,sky,THREE});'
            'return {birdTourCue:'
        )
        if needle not in source:
            raise ValueError('scene.js return marker not found')
        source = source.replace(needle, inject, 1)
    bundle += source + '\n'

boot = '''
const stage=document.getElementById('stage');
const roomView=createRoom(stage,()=>{});
roomView.reset();
roomView.setActive(true);
document.getElementById('reset').onclick=()=>roomView.reset();
document.getElementById('zoom-in').onclick=()=>roomView.zoom(1.15);
document.getElementById('zoom-out').onclick=()=>roomView.zoom(1/1.15);
'''

css = '''
:root{color:#4f463a;font-family:"Songti SC","Noto Serif SC",ui-serif,Georgia,serif;background:#efe6d6}
*{box-sizing:border-box}
html,body{margin:0;height:100%;overflow:hidden;background:
  radial-gradient(ellipse at 50% 38%,#f7f0e3 0%,#ebe1cf 55%,#e2d6c2 100%)}
#stage{position:fixed;inset:0}
#stage canvas{display:block;width:100%;height:100%;touch-action:none}
.paper{position:fixed;inset:0;pointer-events:none;z-index:2;opacity:.22;mix-blend-mode:multiply;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E")}
.top{position:fixed;left:18px;right:18px;top:16px;z-index:3;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;pointer-events:none}
.top h1{margin:0;font:600 clamp(18px,2.4vw,26px)/1.25 "Songti SC",serif;letter-spacing:.04em;color:#4a4034;
  text-shadow:0 1px 0 #fff6e8aa}
.top p{margin:6px 0 0;font:12px/1.5 system-ui,-apple-system,sans-serif;color:#544a3e;max-width:42ch}
.controls{pointer-events:auto;display:flex;gap:8px;align-items:center;padding:8px;border-radius:999px;
  background:#fff8ecd9;border:1px solid #e7dcc8;backdrop-filter:blur(8px);box-shadow:0 8px 24px #5b4a2a14}
.controls button{width:40px;height:40px;border:0;border-radius:50%;background:#f4ebda;color:#5a5145;font-size:18px;cursor:pointer}
.controls button:active{transform:scale(.96)}
.note{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:3;margin:0;padding:8px 14px;
  border-radius:999px;background:#fff8ecd9;border:1px solid #e7dcc8;font:11px/1.4 system-ui,sans-serif;color:#746859;
  pointer-events:none;white-space:nowrap}
@media(max-width:700px){
  .top{left:12px;right:12px;top:12px}
  .top p{display:none}
  .note{bottom:16px;font-size:10px;max-width:92vw;white-space:normal;text-align:center}
}
'''

bundle_escaped = bundle.replace('</script', '<\\/script')
html = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>手绘风客厅 · 预览</title>
<style>{css}</style>
</head>
<body>
<div id="stage" aria-label="手绘风客厅预览"></div>
<header class="top">
  <div>
    <h1>手绘风客厅预览</h1>
    <p>家具、位置与主色保持现版；只换画风：墨线描边、水彩平涂、暖光与纸纹。独立预览，不影响正式小屋。</p>
  </div>
  <div class="controls" aria-label="视角控制">
    <button type="button" id="zoom-out" aria-label="缩小">−</button>
    <button type="button" id="reset" aria-label="重置视角">↺</button>
    <button type="button" id="zoom-in" aria-label="放大">＋</button>
  </div>
</header>
<p class="note">单指旋转 · 双指缩放 · 仅预览手绘风格</p>
<script>
{bundle_escaped}
{boot}
</script>
</body>
</html>
'''

out = ROOT / 'hand-drawn-room.html'
out.write_text(html)
(DIST / 'hand-drawn-room.html').write_text(html)
print(f'Built {out.name} ({out.stat().st_size / 1024 / 1024:.1f} MB)')
