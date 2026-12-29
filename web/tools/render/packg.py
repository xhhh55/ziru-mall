# صور المنتجات: img/g بعرض 864 وimg/gs بعرض 432
import os,sys
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
S=os.environ.get('ZR_WORK','./')+'ziru/prod/f/';D=[ '/home/user/souq-hosh/img/']
for q in('g','gs'):os.makedirs(D[0]+q,exist_ok=True)
def one(f):
    k=f[:-4];o=D[0]+'g/'+k+'.webp'
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(S+f):return 0
    im=Image.open(S+f).convert('RGB');im.filter(ImageFilter.UnsharpMask(1.1,45,2)).save(o,'WEBP',quality=80,method=5);im.resize((432,540),Image.LANCZOS).filter(ImageFilter.UnsharpMask(.7,45,2)).save(D[0]+'gs/'+k+'.webp','WEBP',quality=78,method=5);return 1
F=[f for f in sorted(os.listdir(S)) if f.endswith('.png')]
with ThreadPoolExecutor(2) as e:print(sum(e.map(one,F)),'of',len(F))
