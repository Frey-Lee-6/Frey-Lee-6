import argparse
from pathlib import Path

def check_yolo_available():
    try:
        from ultralytics import YOLO
        return True
    except ImportError:
        return False

def best_checkpoint(model):
    """Use the trainer's actual path, including any run-name suffix."""
    path = Path(model.trainer.best)
    if not path.is_file():
        raise FileNotFoundError(f"Missing best checkpoint: {path}")
    return str(path)


def train_three_stage(data_yaml, model_name='yolo11n.pt', img_size=640, epochs=100, device='0', project_name='rice_disease'):
    from ultralytics import YOLO
    from datetime import datetime

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')

    print(f"=" * 60)
    print(f"开始三阶段训练策略")
    print(f"项目名称: {project_name}_{timestamp}")
    print(f"=" * 60)

    model = YOLO(model_name)

    total_epochs = epochs
    stage1_epochs = int(total_epochs * 0.3)
    stage2_epochs = int(total_epochs * 0.4)
    stage3_epochs = total_epochs - stage1_epochs - stage2_epochs

    print(f"\n第一阶段: 热身训练 ({stage1_epochs} epochs)")
    print(f"- 冻结骨干网络，训练头部")
    print(f"- 较高的学习率")
    model.train(
        data=data_yaml,
        epochs=stage1_epochs,
        imgsz=img_size,
        device=device,
        batch=8,
        patience=50,
        save=True,
        plots=True,
        lr0=0.01,
        lrf=0.1,
        freeze=10,
        project=project_name,
        name=f'stage1_{timestamp}'
    )

    print(f"\n第二阶段: 精调训练 ({stage2_epochs} epochs)")
    print(f"- 解冻大部分层，使用中等学习率")
    best_model1 = best_checkpoint(model)
    model = YOLO(best_model1)
    model.train(
        data=data_yaml,
        epochs=stage2_epochs,
        imgsz=img_size,
        device=device,
        batch=8,
        patience=50,
        save=True,
        plots=True,
        lr0=0.001,
        lrf=0.01,
        freeze=5,
        project=project_name,
        name=f'stage2_{timestamp}'
    )

    print(f"\n第三阶段: 最终精调 ({stage3_epochs} epochs)")
    print(f"- 解冻所有层，使用低学习率进行最终优化")
    best_model2 = best_checkpoint(model)
    model = YOLO(best_model2)
    model.train(
        data=data_yaml,
        epochs=stage3_epochs,
        imgsz=img_size,
        device=device,
        batch=8,
        patience=50,
        save=True,
        plots=True,
        lr0=0.0001,
        lrf=0.001,
        freeze=0,
        project=project_name,
        name=f'stage3_{timestamp}'
    )

    final_model = best_checkpoint(model)
    model = YOLO(final_model)
    print(f"\n" + "=" * 60)
    print(f"三阶段训练完成！")
    print(f"最终模型: {final_model}")
    print(f"=" * 60)

    val_results = model.val(data=data_yaml, imgsz=img_size, device=device, split='val')
    print_results(val_results, "验证集")

    test_results = model.val(data=data_yaml, imgsz=img_size, device=device, split='test')
    print_results(test_results, "测试集")

    return final_model

def print_results(results, title="验证集"):
    print(f"\n{title}:")
    print(f"    - 精确率 (Precision): {results.box.mp:.2%}")
    print(f"    - 召回率 (Recall): {results.box.mr:.2%}")
    print(f"    - mAP@0.5: {results.box.map50:.2%}")
    print(f"    - mAP@0.5:0.95: {results.box.map:.2%}")

def train_normal(data_yaml, model_name='yolo11n.pt', img_size=640, epochs=100, device='0', project_name='rice_disease'):
    from ultralytics import YOLO
    from datetime import datetime

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')

    print(f"=" * 60)
    print(f"开始标准训练策略")
    print(f"项目名称: {project_name}_{timestamp}")
    print(f"=" * 60)

    model = YOLO(model_name)

    model.train(
        data=data_yaml,
        epochs=epochs,
        imgsz=img_size,
        device=device,
        batch=8,
        patience=50,
        save=True,
        plots=True,
        project=project_name,
        name=f'normal_{timestamp}'
    )

    final_model = best_checkpoint(model)
    model = YOLO(final_model)
    print(f"\n训练完成！")
    print(f"最终模型: {final_model}")

    val_results = model.val(data=data_yaml, imgsz=img_size, device=device, split='val')
    print_results(val_results, "验证集")

    test_results = model.val(data=data_yaml, imgsz=img_size, device=device, split='test')
    print_results(test_results, "测试集")

    return final_model

def main():
    parser = argparse.ArgumentParser(description='作物病害检测训练脚本')
    parser.add_argument('--data', type=str, default='data.yaml', help='数据集配置文件路径')
    parser.add_argument('--model', type=str, default='yolo11n.pt', help='预训练模型')
    parser.add_argument('--img-size', type=int, default=640, help='输入图像尺寸')
    parser.add_argument('--epochs', type=int, default=100, help='总训练轮数')
    parser.add_argument('--device', type=str, default='0', help='使用的设备 (0 或 cpu)')
    parser.add_argument('--project', type=str, default='rice_disease', help='项目名称，用于避免覆盖之前结果')
    parser.add_argument('--three-stage', action='store_true', help='使用三阶段训练策略')

    args = parser.parse_args()

    if args.epochs < (4 if args.three_stage else 1):
        parser.error("Use at least four epochs for staged training or one for standard training")
    if not check_yolo_available():
        parser.error("Install the dependencies in requirements.txt")

    data_path = Path(args.data)
    if not data_path.exists():
        parser.error(f"Missing dataset configuration: {args.data}")

    if args.three_stage:
        final_model = train_three_stage(
            data_yaml=args.data,
            model_name=args.model,
            img_size=args.img_size,
            epochs=args.epochs,
            device=args.device,
            project_name=args.project
        )
    else:
        final_model = train_normal(
            data_yaml=args.data,
            model_name=args.model,
            img_size=args.img_size,
            epochs=args.epochs,
            device=args.device,
            project_name=args.project
        )

if __name__ == '__main__':
    main()
