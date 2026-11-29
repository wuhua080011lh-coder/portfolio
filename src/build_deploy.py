"""构建求职作品集的可部署版本。

- 页面与脚本留本目录，素材从同级 `自我介绍网站/绝区零风格版/` 按 media.json 白名单读取。
- 图片统一转 WebP（清除 EXIF），页面里的引用同步改名为 .webp。
- 白名单里的文件缺失直接报错退出，不发布缺图版本。

用法：
    python build_deploy.py <输出目录>
"""

import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent
REPO_ROOT = SRC.parent
SOURCE_SITE = REPO_ROOT.parent / "自我介绍网站" / "绝区零风格版"
MEDIA_MANIFEST = SRC / "media.json"

PHOTO_MAX_EDGE = 1200
PHOTO_QUALITY = 78
ART_MAX_EDGE = 1600
ART_QUALITY = 88

# 带透明通道的素材保持 alpha
ALPHA_QUALITY = 90


def convert(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        image.load()
        has_alpha = image.mode in ("RGBA", "LA") or "transparency" in image.info
        image = image.convert("RGBA" if has_alpha else "RGB")
        image.thumbnail((ART_MAX_EDGE, ART_MAX_EDGE), Image.LANCZOS)
        target.parent.mkdir(parents=True, exist_ok=True)
        image.save(target, "WEBP", quality=ART_QUALITY, method=6, alpha_quality=100)


def main() -> int:
    if len(sys.argv) != 2:
        print("用法: python build_deploy.py <输出目录>", file=sys.stderr)
        return 2

    out = Path(sys.argv[1]).resolve()
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    manifest = json.loads(MEDIA_MANIFEST.read_text(encoding="utf-8"))
    renames = {}
    for relative in manifest["files"]:
        source = SOURCE_SITE / relative
        if not source.is_file():
            print(f"素材缺失：{source}", file=sys.stderr)
            return 1
        published = relative.rsplit(".", 1)[0] + ".webp"
        convert(source, out / published)
        renames[relative] = published

    pages = sorted(SRC.glob("*.html"))
    if not pages:
        print("本目录没有 HTML 页面", file=sys.stderr)
        return 1
    for page in pages:
        html = page.read_text(encoding="utf-8")
        for old, new in sorted(renames.items(), key=lambda item: len(item[0]), reverse=True):
            html = html.replace(old, new)
        (out / page.name).write_text(html, encoding="utf-8")

    # 飞机大战 demo：整目录原样复制，图片不做转码（引擎按 .png 路径加载）
    game = REPO_ROOT / "game"
    if game.is_dir():
        shutil.copytree(game, out / "game")

    files = [p for p in out.rglob("*") if p.is_file()]
    total = sum(p.stat().st_size for p in files)
    print(
        json.dumps(
            {
                "output": str(out),
                "pages": [p.name for p in pages],
                "assets": len(renames),
                "files": len(files),
                "size_mb": round(total / 1048576, 2),
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
