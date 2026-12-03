"""重新生成扩展图标：python3 scripts/generate-icons.py（需要 Pillow）。"""
from pathlib import Path
from PIL import Image, ImageDraw

target = Path(__file__).resolve().parents[1] / "icons"
target.mkdir(exist_ok=True)
image = Image.new("RGBA", (512, 512))
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((0, 0, 511, 511), radius=140, fill="#2e6c57")
draw.arc((114, 114, 398, 398), 15, 310, fill="#f1f5df", width=30)
draw.line([(256, 165), (256, 261), (314, 294)], fill="#f1f5df", width=27)
draw.line([(106, 107), (106, 198), (196, 198)], fill="#f1f5df", width=27)
draw.line([(361, 96), (361, 154)], fill="#c7dda1", width=16)
draw.line([(332, 125), (390, 125)], fill="#c7dda1", width=16)
for size in (16, 32, 48, 128):
    image.resize((size, size), Image.Resampling.LANCZOS).save(target / f"icon-{size}.png")
