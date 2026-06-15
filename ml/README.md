# Underwater Image Enhancement - ML Artifacts

## Model Architecture

- **Base model**: Shallow-UWnet (lightweight CNN, 0.22M parameters)
- **Enhancement method**: LAB color space processing
  - L (luminance) channel taken from original image (preserves details)
  - A/B (color) channels from neural network (corrects colors)
- **Output**: enhanced image at **original resolution**

## Files

| File | Description |
|------|-------------|
| `underwater_enhancement.onnx` | **Main file**. Ready-to-use ONNX model |
| `underwater_enhancement.onnx.data` | *Weights file**. (must be in same directory) |
| `model.py` | Neural network architecture (UWnet) |
| `models/lab_transforms.py` | RGB ↔ LAB conversions |
| `enhance_model.py` | Script to reproduce ONNX export |
| `requirements.txt` | Python dependencies |

## Installation

```bash
pip install onnxruntime pillow numpy
```


## Python Inference

```python
import onnxruntime as ort
import numpy as np
from PIL import Image

session = ort.InferenceSession('underwater_enhancement.onnx')

img = Image.open('underwater.jpg').convert('RGB')
img_np = np.array(img).astype(np.float32) / 255.0
img_np = img_np.transpose(2, 0, 1)
img_np = img_np[np.newaxis, :, :, :]

inputs = {session.get_inputs()[0].name: img_np}
outputs = session.run(None, inputs)

result = outputs[0][0].transpose(1, 2, 0)
result = np.clip(result * 255, 0, 255).astype(np.uint8)
Image.fromarray(result).save('enhanced.jpg')
```


## Input / Output Specification

| Parameter | Value |
|-----------|-------|
| Input shape | [batch, 3, height, width] |
| Input dtype | float32 |
| Input range | [0, 1] |
| Color space | RGB |
| Output shape | Same as input |
| Output range | [0, 1] |
| Size support | Any (dynamic height/width) |
