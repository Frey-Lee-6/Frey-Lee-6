"""Audit YOLO image and label pairs without loading model dependencies."""
from collections import Counter
from pathlib import Path

CLASSES = ("BrownSpot", "RiceBlast", "BacterialBlight")


def inspect_pairs(root=Path("train")):
    root = Path(root)
    images = sorted(p for p in (root / "images").iterdir()
                    if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png"})
    labels = {p.stem: p for p in (root / "labels").glob("*.txt") if p.is_file()}
    counts, errors, pairs = Counter(), [], []
    seen = set()
    if not images:
        errors.append("No JPG or PNG images found")
    for image in images:
        if image.stem.casefold() in seen:
            errors.append(f"Duplicate image stem: {image.name}")
            continue
        seen.add(image.stem.casefold())
        label = labels.pop(image.stem, None)
        if label is None:
            errors.append(f"Missing label: {image.name}")
            continue
        pairs.append((image, label))
        for line_num, line in enumerate(label.read_text(encoding="utf-8-sig").splitlines(), 1):
            if not line.strip():
                continue
            try:
                cls, *box = line.split()
                category = int(cls)
                x, y, width, height = map(float, box)
                if not (0 <= category < len(CLASSES) and 0 <= x <= 1 and 0 <= y <= 1
                        and 0 < width <= 1 and 0 < height <= 1):
                    raise ValueError
            except ValueError:
                errors.append(f"Invalid class or box: {label.name}, line {line_num}")
            else:
                counts[category] += 1
    errors.extend(f"Orphan label: {p.name}" for p in sorted(labels.values()))
    if errors:
        raise ValueError(f"{len(images)} images, {len(errors)} issues\n" + "\n".join(errors[:20]))
    return pairs, counts


if __name__ == "__main__":
    try:
        pairs, counts = inspect_pairs()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
    print(f"{len(pairs)} images, {sum(counts.values())} objects")
    for index, name in enumerate(CLASSES):
        print(name, counts[index])
