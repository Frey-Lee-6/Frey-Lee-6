# Crop disease detection

[Dataset checks and training scripts](../source/yolo-disease-training/) · [Portfolio](../README.md)

My undergraduate project connected a Vue interface and Spring Boot application to a Flask prediction service. The public code covers dataset preparation and YOLO training. The application, images and weights stay outside this repository.

## What counts as a labelled image?

Counting text files gives the wrong answer if a label has no image or an image has no label. The audit matches file stems, counts the images and checks each bounding box. A confirmed background image has an empty label file. An absent file requires review.

## Comparing training schedules

The standard run uses YOLO11n. The alternative starts with ten frozen layers, then five, then none. Each stage reloads the preceding stage’s best checkpoint. A fair comparison would hold the split manifest, initial weights, image size and epoch budget constant. The scripts report precision, recall and mAP. No accuracy improvement is claimed without comparable training runs.
