"""Create a reproducible 70/20/10 split after validating all annotations."""
import csv
import random
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from analyze_dataset import inspect_pairs


def split_dataset(root=Path("train"), output=Path("dataset"), seed=42):
    output = Path(output)
    if output.exists():
        raise FileExistsError(f"Choose a new output directory: {output}")
    pairs, _ = inspect_pairs(root)
    n = len(pairs)
    if n < 10:
        raise ValueError("Provide at least 10 images for a 70/20/10 split")
    random.Random(seed).shuffle(pairs)
    a = 7 * n // 10
    b = a + 2 * n // 10
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / "dataset"
        stage.mkdir()
        with (stage / "manifest.csv").open("w", newline="", encoding="utf-8") as file:
            writer = csv.writer(file)
            writer.writerow(["split", "image", "label", "seed"])
            for name, group in (("train", pairs[:a]), ("val", pairs[a:b]), ("test", pairs[b:])):
                dest = stage / name
                for folder in ("images", "labels"):
                    (dest / folder).mkdir(parents=True)
                for image, label in group:
                    shutil.copy2(image, dest / "images" / image.name)
                    shutil.copy2(label, dest / "labels" / label.name)
                    writer.writerow([name, image.name, label.name, seed])
        stage.rename(output)
    return output / "manifest.csv"


if __name__ == "__main__":
    try:
        print(split_dataset())
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
