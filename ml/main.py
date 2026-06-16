import io
import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, UploadFile, File, Response
import uvicorn
from PIL import Image

app = FastAPI(title="ML Backend")

MODEL_PATH = "underwater_enhancement.onnx"
session = ort.InferenceSession(MODEL_PATH)
input_name = session.get_inputs()[0].name

def apply_ml(image_bytes: bytes) -> bytes:
    image = Image.open(io.BytesIO(image_bytes))
    original_format = image.format if image.format else "JPEG"
    if image.mode != "RGB":
        image = image.convert("RGB")
        
    img_np = np.array(image).astype(np.float32) / 255.0
    img_np = img_np.transpose(2, 0, 1)                
    img_np = img_np[np.newaxis, :, :, :]              
    inputs = {input_name: img_np}
    outputs = session.run(None, inputs)
    
    result = outputs[0][0]                            
    result = result.transpose(1, 2, 0)                
    result = np.clip(result * 255, 0, 255).astype(np.uint8)
    
    output_bytes_io = io.BytesIO()
    filtered_image = Image.fromarray(result)
    filtered_image.save(output_bytes_io, format=original_format)
    
    return output_bytes_io.getvalue()

@app.post("/process-image")
async def process_image(file: UploadFile = File(...)):
    image_bytes = await file.read()
    processed_bytes = apply_ml(image_bytes)
    return Response(content=processed_bytes, media_type=file.content_type)

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8081)
