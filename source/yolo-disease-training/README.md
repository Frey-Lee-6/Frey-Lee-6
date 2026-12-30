# YOLO Disease Training Experiments

A Python experiment workflow for crop disease detection, including dataset splitting, label counting, standard YOLO training, and a three-stage fine-tuning schedule.

**Python · Ultralytics YOLO · PyTorch**

[Project overview](../../projects/crop-disease.md) · [Training script](train.py) · [Dataset example](data.example.yaml)

## Included files

| File | Purpose |
| --- | --- |
| `train.py` | Standard training, staged training, and validation/test evaluation calls |
| `split_dataset.py` | Copy JPG images and matching label files into a 70/20/10 split |
| `analyze_dataset.py` | Count class IDs in the source label directory |
| `data.example.yaml` | Dataset paths and example disease labels |
| `requirements.txt` | Declared Python dependencies |

## Environment setup

Create an isolated environment, then install the declared dependencies. The requirements use minimum versions, so record the actual installed versions when running an experiment.

```sh
git clone https://github.com/Frey-Lee-6/Frey-Lee-6.git
cd Frey-Lee-6/source/yolo-disease-training
python -m venv .venv
```

Activate the environment for your shell.

```powershell
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

```sh
# macOS or Linux
source .venv/bin/activate
```

```sh
python -m pip install -r requirements.txt
```

Select a PyTorch installation compatible with your hardware if you intend to use CUDA. Check the installed Ultralytics version's YOLO11 support before using the default checkpoint. [Ultralytics installation guidance](https://docs.ultralytics.com/quickstart/)

## Prepare the dataset

Use images with YOLO detection labels. Each label row should identify a class and a normalized bounding box.

```text
class_id x_center y_center width height
```

For an already partitioned dataset, use this layout.

```text
dataset/
├── train/
│   ├── images/
│   └── labels/
├── val/
│   ├── images/
│   └── labels/
└── test/
    ├── images/
    └── labels/
```

Copy `data.example.yaml` to `data.yaml`. Set `path` to the dataset's absolute path and align the class names with the numeric IDs in the annotations.

The sample classes are BrownSpot (0), RiceBlast (1) and BacterialBlight (2). Keep the YAML class order aligned with `CLASSES` in `analyze_dataset.py`.

### Audit and split

Place JPG, JPEG or PNG files in `train/images` and matching text files in `train/labels`. Use an empty label file for a confirmed background image. Run these commands from this directory.

```sh
python -m unittest
python analyze_dataset.py
python split_dataset.py
```

The audit checks filename matches, duplicate stems, class IDs and normalised coordinates. It counts objects separately from images. It does not decode image pixels or detect near duplicates.

The split script requires at least ten images and a new output directory. It sorts names before shuffling with seed 42, then writes a 70/20/10 split and `dataset/manifest.csv`. Keep related photographs of the same plant together if evaluating on new plants. This script splits individual files.

## Training interface

Inspect the available arguments first.

```sh
python train.py --help
```

| Argument | Default | Meaning |
| --- | --- | --- |
| `--data` | `data.yaml` | Dataset configuration |
| `--model` | `yolo11n.pt` | Initial weights |
| `--img-size` | `640` | Input image size |
| `--epochs` | `100` | Total epochs |
| `--device` | `0` | Compute device, such as `0` or `cpu` |
| `--project` | `rice_disease` | Experiment output project |
| `--three-stage` | Disabled | Enable staged fine-tuning |

Run standard training with the following command.

```sh
python train.py --data data.yaml --model yolo11n.pt --device cpu --epochs 100
```

Add `--three-stage` to select the staged schedule.

| Stage | Epoch allocation | Configured freeze count | Initial learning rate |
| --- | --- | --- | --- |
| 1 | 30% | 10 | 0.01 |
| 2 | 40% | 5 | 0.001 |
| 3 | Remaining epochs | 0 | 0.0001 |

All stages use a batch size of 8. The staged command requires at least four epochs so every stage runs.

## Checkpoint handling

The script reads `model.trainer.best` after each run and checks that the file exists. Each subsequent stage loads that checkpoint. The final validation and test calls reload the final best weights.

Simulated runs checked standard and three-stage path handling with custom output directories. Full training with image data remains unverified.

## Evaluation

The script calls validation on the validation and test splits and prints precision, recall, mAP@0.5, and mAP@0.5:0.95. Dataset images, trained checkpoints, and a verified result table are not bundled.

For a reproducible comparison, retain the dataset source and license, split manifest, dependency versions, training arguments, random seeds, checkpoint identity, and evaluation output. This enables later comparison of the standard and staged schedules.
