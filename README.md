# Grand Blue

------------------------------------------

### Repository structure

1. ```backend/``` — a FastAPI server
2. ```ml/``` — a FastAPI server of the CV model
3. ```frontend/``` — pure HTML/CSS/JS markup for the web app UI

### Requirements for local development
* [Python](https://www.python.org/)
* [NGINX](https://nginx.org/en/download.html)
* Any database, such as [PostgreSQL](https://www.postgresql.org/)

## Local development
1. Create a new Python virtual environment
2. Install libraries from ```/requirements.txt```
3. Create ```.env``` at the project root, copy content from ```/example.env``` to it and change fields according to your system 
4. Open ```frontend/script.js``` and change **BACKEND_URL** to *http://127.0.0.1:80*
4. Open your machine's ```nginx.conf```, insert ```include grandblue-nginx.conf;``` to **http** directive, remove **server** directives, and copy ```/grandblue-nginx.conf``` next to the ```nginx.conf``` *(replace $WWW_DIR with an absolute path to ```/frontend```)*
5. Run NGINX
6. Run ```/ml/main.py```
7. Run ```/backend/main.py```
8. Go to *http://127.0.0.1:80/index.html* and develop!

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
