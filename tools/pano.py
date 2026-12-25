# bake/pano.hdr (tools/bake.py pano çıktısı) -> tex/pano.webp : yansımalarda kullanılan 360 derece görüntü.
#   python tools/pano.py
import os, cv2, numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = cv2.imread(R + '/bake/pano.hdr', cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[:, :, ::-1].astype('f4')   # BGR -> RGB
e = np.clip(a / 3, 0, 1) ** (1 / 2.2)
Image.fromarray((e * 255 + .5).astype('u1')).save(R + '/tex/pano.webp', quality=88, method=6)
print('pano', e.shape, os.path.getsize(R + '/tex/pano.webp') // 1024, 'KB')
