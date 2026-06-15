import torch
import torch.nn as nn

class RGBToLAB(nn.Module):
    def forward(self, rgb):
        rgb_linear = torch.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
        
        rgb_to_xyz = torch.tensor([
            [0.4124564, 0.3575761, 0.1804375],
            [0.2126729, 0.7151522, 0.0721750],
            [0.0193339, 0.1191920, 0.9503041]
        ], dtype=rgb.dtype, device=rgb.device)
        
        xyz = torch.einsum('ij,bjhW->bihW', rgb_to_xyz, rgb_linear)
        
        xyz_ref = torch.tensor([0.95047, 1.0, 1.08883], dtype=rgb.dtype, device=rgb.device)
        xyz_n = xyz / xyz_ref.view(3, 1, 1)
        
        mask = xyz_n > 0.008856
        xyz_n = torch.where(mask, xyz_n ** (1/3), 7.787 * xyz_n + 16/116)
        
        L = 116 * xyz_n[:, 1:2, :, :] - 16
        a = 500 * (xyz_n[:, 0:1, :, :] - xyz_n[:, 1:2, :, :])
        b = 200 * (xyz_n[:, 1:2, :, :] - xyz_n[:, 2:3, :, :])
        
        return torch.cat([L, a, b], dim=1)


class LABToRGB(nn.Module):
    def forward(self, lab):
        L, a, b = lab[:, 0:1], lab[:, 1:2], lab[:, 2:3]
        
        y = (L + 16) / 116
        x = a / 500 + y
        z = y - b / 200
        
        xyz = torch.cat([x, y, z], dim=1)
        mask = xyz > 0.2068966
        xyz = torch.where(mask, xyz ** 3, (xyz - 16/116) / 7.787)
        
        xyz_to_rgb = torch.tensor([
            [3.2404542, -1.5371385, -0.4985314],
            [-0.9692660, 1.8760108, 0.0415560],
            [0.0556434, -0.2040259, 1.0572252]
        ], dtype=lab.dtype, device=lab.device)
        
        rgb_linear = torch.einsum('ij,bjhW->bihW', xyz_to_rgb, xyz)
        rgb = torch.where(rgb_linear > 0.0031308, 1.055 * (rgb_linear ** (1/2.4)) - 0.055, 12.92 * rgb_linear)
        
        return rgb