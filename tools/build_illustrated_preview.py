"""Build standalone illustrated living-room previews (offline, single HTML).

Writes the inked original and a smooth copy without screen-space outlines.
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC, DIST = ROOT / 'src', ROOT / 'dist'


def without_imports(source: str) -> str:
    return re.sub(r'^import\s+[\s\S]*?\s+from\s+[\'"][^\'"]+[\'"];?\s*', '', source, flags=re.M)


def wrap_vendor(filename: str, namespace: str, imports: str | None = None) -> str:
    source = without_imports((DIST / 'assets' / filename).read_text())
    exports = re.search(r'export\s*\{([\s\S]*?)\};?\s*$', source)
    if not exports:
        raise ValueError(f'Missing exports in {filename}')
    names = re.sub(r'(\w+)\s+as\s+(\w+)', r'\2: \1', exports.group(1).strip())
    source = source[:exports.start()]
    preamble = f'const {{{imports}}}=THREE;\n' if imports else ''
    return f'const {namespace}=(()=>{{\n{preamble}{source}\nreturn {{{names}}};\n}})();\n'


MODULES = (
    'china-map-data.js',
    'china-map.js',
    'home-store.js',
    'storage.js',
    'album-storage.js',
    'album-fold.js',
    'album-pages.js',
    'pegboard-album.js',
    'bird-character.js',
    'hand-drawn-style.js',
    'illustrated-room.js',
    'illustrated-pages.js',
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
for name in MODULES:
    source = without_imports((SRC / name).read_text())
    bundle += re.sub(r'^export\s+', '', source, flags=re.M) + '\n'

css = '''
:root{color:#4a3f33;font-family:"Songti SC","Noto Serif SC",ui-serif,Georgia,serif}
*{box-sizing:border-box}
html,body{margin:0;height:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#c6bca9 0%,#b9af9b 60%,#aaa08c 100%)}
#stage{position:fixed;inset:0}
#stage canvas{display:block;width:100%;height:100%;touch-action:none}
.top{position:fixed;left:18px;right:18px;top:16px;z-index:3;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;pointer-events:none}
.top h1{margin:0;font:600 clamp(18px,2.4vw,26px)/1.25 "Songti SC",serif;letter-spacing:.04em;color:#3f3428}
.top p{margin:6px 0 0;font:12px/1.5 system-ui,-apple-system,sans-serif;color:#4d4337;max-width:44ch}
.controls{pointer-events:auto;display:flex;gap:8px;align-items:center;padding:8px;border-radius:999px;
  background:#f4ecdcd9;border:1px solid #d9cdb6;backdrop-filter:blur(8px);box-shadow:0 8px 24px #3b2d1f1f}
.controls button{width:40px;height:40px;border:0;border-radius:50%;background:#e9dfcb;color:#4f4538;font-size:18px;cursor:pointer}
.controls button:active{transform:scale(.96)}
.note{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:3;margin:0;padding:8px 14px;border-radius:999px;
  background:#f4ecdcd9;border:1px solid #d9cdb6;font:11px/1.4 system-ui,sans-serif;color:#6a5e4f;pointer-events:none;white-space:nowrap}
.toast{position:fixed;left:50%;top:50%;z-index:20;transform:translate(-50%,-50%) scale(.96);padding:10px 18px;border-radius:999px;
  background:#3a2a1fe6;color:#f6eedf;font:600 15px/1.3 "Songti SC",serif;letter-spacing:.06em;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}
.toast.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
.controls .mood{font-size:19px;background:#3f4660;color:#f3e6c4}
.top h1,.top p,.controls,.controls button,.note{transition:color .6s,background-color .6s,border-color .6s}
body.night .top h1{color:#efe4cc}
body.night .top p{color:#c9c1b0}
body.night .controls,body.night .note{background:#2a2f3fd9;border-color:#454c63}
body.night .controls button{background:#3a4156;color:#e9dfc8}
body.night .controls .mood{background:#f0d9a2;color:#4a3a22}
body.night .note{color:#c9c1b0}
@media(max-width:700px){.top{left:12px;right:12px;top:12px}.top p{display:none}.note{bottom:16px;font-size:10px}}
'''

bundle_escaped = bundle.replace('</script', '<\\/script')


def boot(draw_ink: bool) -> str:
    flag = 'true' if draw_ink else 'false'
    return f'''
const toast=document.getElementById('toast');let toastTimer=0;
function notify(text){{
  toast.textContent=text;toast.classList.add('show');clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove('show'),1600);
}}
let pages=null;
const roomView=createIllustratedRoom(document.getElementById('stage'),{{mapPins:JOURNEYS.map(j=>[j.lon,j.lat]),drawInk:{flag},onSelect:(id,label)=>{{
  if(id==='map'||id==='screen'||id==='photos')pages.open(id);
  else notify(label||id);
}}}});
pages=createIllustratedPages({{room:roomView,notify}});
window.roomView=roomView;window.pages=pages;
document.getElementById('reset').onclick=()=>roomView.reset();
document.getElementById('zoom-in').onclick=()=>roomView.zoom(1.15);
document.getElementById('zoom-out').onclick=()=>roomView.zoom(1/1.15);
const moodButton=document.getElementById('mood');
moodButton.onclick=()=>{{
  const night=!roomView.isNight();roomView.setNight(night);
  document.body.classList.toggle('night',night);
  moodButton.textContent=night?'☀':'☾';
  moodButton.setAttribute('aria-label',night?'切换到白天':'切换到夜晚');
}};
'''


VARIANTS = (
    {
        'filename': 'illustrated-room.html',
        'title': '插画风客厅 · 预览',
        'heading': '插画风客厅 · 重做预览',
        'blurb': '只保留原来的大致布局，家具全部按参考图重新建模：蜂蜜色木头、人字拼地板、窗边暖光。点地图、幕布或照片墙进入对应页面，右上角月亮切换夜晚。',
        'note': '拖动旋转 · 双指或按钮缩放 · 独立预览，不影响正式小屋',
        'draw_ink': True,
    },
    {
        'filename': 'illustrated-room-smooth.html',
        'title': '插画风客厅 · 无描边预览',
        'heading': '插画风客厅 · 无描边预览',
        'blurb': '与插画预览同一套家具与配色，关闭屏幕空间墨线，减轻锯齿与转动闪动。点地图、幕布或照片墙进入对应页面，右上角月亮切换夜晚。',
        'note': '拖动旋转 · 双指或按钮缩放 · 无描边副本，不影响原版与正式小屋',
        'draw_ink': False,
    },
)


def write_variant(variant: dict) -> Path:
    html = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{variant['title']}</title>
<style>{css}</style>
</head>
<body>
<div id="stage" aria-label="{variant['title']}"></div>
<header class="top">
  <div>
    <h1>{variant['heading']}</h1>
    <p>{variant['blurb']}</p>
  </div>
  <div class="controls" aria-label="视角控制">
    <button type="button" class="mood" id="mood" aria-label="切换到夜晚">☾</button>
    <button type="button" id="zoom-out" aria-label="缩小">−</button>
    <button type="button" id="reset" aria-label="重置视角">↺</button>
    <button type="button" id="zoom-in" aria-label="放大">＋</button>
  </div>
</header>
<div class="toast" id="toast"></div>
<p class="note">{variant['note']}</p>
<script>
{bundle_escaped}
{boot(variant['draw_ink'])}
</script>
</body>
</html>
'''
    out = ROOT / variant['filename']
    out.write_text(html)
    (DIST / variant['filename']).write_text(html)
    print(f"Built {out.name} ({out.stat().st_size / 1024 / 1024:.1f} MB)")
    return out


for variant in VARIANTS:
    write_variant(variant)
