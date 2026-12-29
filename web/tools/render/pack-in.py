# صور الداخل بمقاسين: in- للحاسبة وصفحة المحل، وis- للموبايل. pack-in.py KEY...
import sys,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from post import grade
O='/home/user/souq-hosh/img/360/'
def go(k):
    g=grade(Image.open(f'tour/in/{k}.png').convert('RGB'));z=g.size;g=g.crop((9,9,z[0]-9,z[1]-9)).resize(z,Image.LANCZOS);r=[]  # حافة الفتحة تنشال
    for p,w,q in(('in',1024,80),('is',640,76)):
        y=g if g.width==w else g.resize((w,round(g.height*w/g.width)),Image.LANCZOS);y.save(f'{O}{p}-{k}.webp',quality=q,method=6);r.append(f'{p} {y.size} {os.path.getsize(f"{O}{p}-{k}.webp")//1024}KB')
    return k,r
for x in ThreadPoolExecutor(3).map(go,sys.argv[1:]): print(*x,flush=True)
