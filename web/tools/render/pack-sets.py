# يحزم مشاهد الأقسام: النهائي إذا موجود، وإلا المسودة
import os,sys
from PIL import Image,ImageFilter
R='/home/user/souq-hosh/img/c/';os.makedirs(R,exist_ok=True)
K=sys.argv[1:] or ['zero','home','surface','water','power','open','yard','pro','air','base','raw','done']
def src(k,v):
    for d in('f','d'):
        p=f'sets/{d}/{k}_{v}.png'
        if os.path.exists(p):return Image.open(p).convert('RGB'),d
    return None,None
def save(im,w,h,p,q=80):
    a=w/h;W,H=im.size
    if W/H>a:n=round(H*a);im=im.crop(((W-n)//2,0,(W-n)//2+n,H))
    else:n=round(W/a);im=im.crop((0,H-n,W,H))
    im.resize((w,h),Image.LANCZOS).save(p,'WEBP',quality=q,method=6);return os.path.getsize(p)//1024
for k in K:
    a,d1=src(k,'w');b,d2=src(k,'t');o=[k,d1,d2]
    if a:o.append(save(a,1920,1080,R+k+'-w.webp'))
    if b:o+= [save(b,1080,1440,R+k+'-t.webp'),save(b,480,640,R+k+'-s.webp',78)]
    print(*o)
