#!/usr/bin/env python3
"""把小屋数据里的媒体整理成「按功能分一级、再按媒体类型分」的目录。

目标结构（数据库仍放 数据库/）：

    小屋数据/
      相册/照片/
      足迹/照片/ 足迹/视频/
      回忆墙/照片/
      影院/照片/ 影院/音乐/
      录音台/视频/ 录音台/照片/
      KTV/视频/
      回收站/未引用/照片|视频|音乐/   ← 没有被任何记录引用的旧文件

默认只打印计划，不移动任何文件；加 --apply 才会执行。
执行前会把四份 JSON 复制到 数据库/迁移备份-时间戳/；只移动、不删除原文件。
"""
from __future__ import annotations

import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '小屋数据'
DB = DATA / '数据库'
TRASH = DATA / '回收站'
OLD_KINDS = ('照片', '视频', '音乐')
COLLECTIONS = {
    'memories': '回忆墙',
    'journeys': '足迹',
    'albums': '相册',
}
SETTINGS_FEATURE = {
    'cinema-playlist': '影院',
    'studio-videos': '录音台',
    'ktv-playlist': 'KTV',
    'album-cover': '相册',
}


def media_refs(value):
    found = []
    if isinstance(value, dict):
        for item in value.values():
            found.extend(media_refs(item))
    elif isinstance(value, list):
        for item in value:
            found.extend(media_refs(item))
    elif isinstance(value, str) and value.startswith('/media/'):
        found.append(value)
    return found


def transform(value, mapping):
    if isinstance(value, dict):
        return {k: transform(v, mapping) for k, v in value.items()}
    if isinstance(value, list):
        return [transform(v, mapping) for v in value]
    if isinstance(value, str) and value in mapping:
        return mapping[value]
    return value


def load(name):
    path = DB / f'{name}.json'
    return json.loads(path.read_text(encoding='utf-8'))


def unique_target(target: Path) -> Path:
    if not target.exists():
        return target
    stem, suffix = target.stem, target.suffix
    index = 2
    while True:
        candidate = target.with_name(f'{stem}-{index}{suffix}')
        if not candidate.exists():
            return candidate
        index += 1


def main() -> int:
    apply = '--apply' in sys.argv[1:]
    if not DATA.is_dir() or not DB.is_dir():
        print(f'找不到数据目录：{DATA}')
        return 1
    if not any((DATA / kind).is_dir() for kind in OLD_KINDS) and any(
            (DATA / feature).is_dir() for feature in ('相册', '足迹', '回忆墙', '影院', '录音台')):
        print('已经是按功能分类的新结构，无需再迁移。')
        return 0

    raw = {name: load(name) for name in ('memories', 'journeys', 'albums', 'settings')}
    ref_feature = {}
    for collection, feature in COLLECTIONS.items():
        for ref in media_refs(raw[collection]):
            ref_feature.setdefault(ref, feature)
    for key, value in raw['settings'].items():
        feature = SETTINGS_FEATURE.get(key)
        if not feature:
            continue
        for ref in media_refs(value):
            ref_feature.setdefault(ref, feature)

    files = []
    for kind in OLD_KINDS:
        folder = DATA / kind
        if folder.is_dir():
            files.extend(path for path in folder.iterdir() if path.is_file())

    missing = [ref for ref in ref_feature if not (DATA / ref[len('/media/'):]).is_file()]
    if missing:
        print('以下引用找不到原文件，已停止：')
        for ref in missing:
            print('  ', ref)
        return 1

    mapping = {}
    moves = []
    by_feature = {}
    for ref, feature in ref_feature.items():
        rel = ref[len('/media/'):]
        old_path = DATA / rel
        kind = rel.split('/', 1)[0]
        target = unique_target(DATA / feature / kind / old_path.name)
        new_ref = f'/media/{feature}/{kind}/{target.name}'
        mapping[ref] = new_ref
        moves.append((old_path, target))
        by_feature.setdefault(feature, []).append(old_path.name)

    referenced = set(ref_feature)
    trash_files = [path for path in files
                   if f'/media/{path.parent.name}/{path.name}' not in referenced]
    conflicts = [(src, dst) for src, dst in moves if dst.exists()]
    old_empty = [DATA / kind for kind in OLD_KINDS]

    print(f'媒体文件总数：{len(files)}')
    print(f'被引用：{len(referenced)}，将按功能移动；未引用：{len(trash_files)}，将放入 回收站/未引用/')
    for feature in sorted(by_feature):
        print(f'  {feature}: {len(by_feature[feature])} 个文件')
    if conflicts:
        print(f'注意：有 {len(conflicts)} 个目标文件已存在，将自动改名，不覆盖。')
    for path in trash_files:
        print(f'  未引用 → 回收站/未引用/{path.parent.name}/{path.name}')

    if not apply:
        print('\n当前是预览模式；确认后加 --apply 执行。')
        return 0

    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    backup = DB / f'迁移备份-{stamp}'
    backup.mkdir(parents=True)
    for name in ('memories', 'journeys', 'albums', 'settings'):
        shutil.copy2(DB / f'{name}.json', backup / f'{name}.json')
    print(f'JSON 已备份到：{backup}')

    for src, dst in moves:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))
    for src in trash_files:
        dst = unique_target(TRASH / '未引用' / src.parent.name / src.name)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))

    new_raw = {name: transform(value, mapping) for name, value in raw.items()}
    for name, value in new_raw.items():
        path = DB / f'{name}.json'
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
        tmp.replace(path)

    for folder in old_empty:
        try:
            folder.rmdir()
        except OSError:
            pass

    bad = []
    for name, value in new_raw.items():
        for ref in media_refs(value):
            if not (DATA / ref[len('/media/'):]).is_file():
                bad.append(f'{name}: {ref}')
    if bad:
        print('迁移后仍有引用找不到文件：')
        for item in bad:
            print('  ', item)
        return 2

    print(f'完成：移动 {len(moves)} 个文件，{len(trash_files)} 个未引用文件进入回收站。')
    print('四份 JSON 的媒体引用已同步更新。')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
