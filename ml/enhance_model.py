import torch
import torch.nn as nn
import torch.nn.functional as F
from models.lab_transforms import RGBToLAB, LABToRGB
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import UWnet

class UnderwaterEnhancementWithLAB(nn.Module):
    def __init__(self, original_model, target_size=256):
        super().__init__()
        self.model = original_model
        self.target_size = target_size
        self.rgb_to_lab = RGBToLAB()
        self.lab_to_rgb = LABToRGB()
    
    def forward(self, x):
        original_size = x.shape[2:]
        
        x_resized = F.interpolate(x, size=(self.target_size, self.target_size), mode='bilinear', align_corners=False)
        enhanced_resized = self.model(x_resized)
        
        original_lab = self.rgb_to_lab(x)
        enhanced_lab = self.rgb_to_lab(enhanced_resized)
        
        original_h, original_w = original_size
        A_upscaled = F.interpolate(enhanced_lab[:, 1:2, :, :], size=(original_h, original_w), mode='bilinear', align_corners=False)
        B_upscaled = F.interpolate(enhanced_lab[:, 2:3, :, :], size=(original_h, original_w), mode='bilinear', align_corners=False)
        
        result_lab = torch.cat([original_lab[:, 0:1, :, :], A_upscaled, B_upscaled], dim=1)
        result_rgb = self.lab_to_rgb(result_lab)
        
        return result_rgb

def export_to_onnx(checkpoint_path="snapshots/model_weights_only.pt", output_path="underwater_enhancement.onnx"):
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    
    print(f"Loading model architecture...")
    original_model = UWnet()
    
    print(f"Loading weights from {checkpoint_path}")
    state_dict = torch.load(checkpoint_path, map_location=device)
    original_model.load_state_dict(state_dict)
    original_model.eval()
    
    full_model = UnderwaterEnhancementWithLAB(original_model, target_size=256)
    full_model.eval()
    
    dummy_input = torch.randn(1, 3, 256, 256)
    
    torch.onnx.export(
        full_model,
        dummy_input,
        output_path,
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=['input'],
        output_names=['output'],
        dynamic_axes={
            'input': {0: 'batch_size', 2: 'height', 3: 'width'},
            'output': {0: 'batch_size', 2: 'height', 3: 'width'}
        }
    )
    
    print(f"ONNX model saved to {output_path}")

if __name__ == "__main__":
    export_to_onnx()