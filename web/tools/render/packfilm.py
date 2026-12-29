# كادرات «من هيكل لبيت»: 96 كادر بالعرض و96 بالطول
import os
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
S=os.environ.get('ZR_WORK','./')+'ziru/film/f/';O='/home/user/souq-hosh/img/b/';os.makedirs(O,exist_ok=True)
def one(a):
    v,i=a;p=f'{S}{v}{i:03d}.png'
    if not os.path.exists(p):return 0
    Image.open(p).convert('RGB').filter(ImageFilter.UnsharpMask(1.0,35,2)).save(f'{O}{v}{i:02d}.webp','WEBP',quality=66 if v=='w' else 62,method=6);return 1
with ThreadPoolExecutor(3) as e:print(sum(e.map(one,[(v,i) for v in 'wt' for i in range(96)])))
