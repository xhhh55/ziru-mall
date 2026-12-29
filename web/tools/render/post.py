# تلوين أخير: الأصفر يرجع بلون الشعار، والأبيض أصفى
import sys,numpy as np,colorsys
from PIL import Image,ImageFilter
def grade(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32)/255
    mx=a.max(2);mn=a.min(2);s=(mx-mn)/np.maximum(mx,1e-4)
    r,g,b=a[...,0],a[...,1],a[...,2]
    # اللون الأصفر: أحمر وأخضر متقاربين وأزرق أقل
    hue=np.where(mx-mn>1e-4,(60*((g-b)/np.maximum(mx-mn,1e-4)))%360,0)
    w=np.clip((hue-45)/5,0,1)*np.clip((70-hue)/6,0,1)*np.clip((s-.20)/.18,0,1)*np.clip((mx-.35)/.2,0,1)*(r>=g*.93)
    t=np.stack([mx*1.06,mx*1.00,mx*.0+mn*.12],2);a=a*(1-w[...,None])+np.clip(t,0,1)*w[...,None]
    # شوية تباين وإضاءة للأبيض
    l=a.mean(2,keepdims=True);a=np.clip(a+(a-l)*.02,0,1);a=np.clip(a*1.05,0,1);a=a+(a*a*(3-2*a)-a)*.18
    # وهج خفيف حول النيون
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8));g=Image.fromarray(((np.clip(t,0,1)*w[...,None])*255).astype(np.uint8))
    bl=np.asarray(g.filter(ImageFilter.GaussianBlur(im.width/90))).astype(np.float32)/255*.22
    b=np.asarray(im).astype(np.float32)/255;return Image.fromarray(((1-(1-b)*(1-bl))*255+.5).astype(np.uint8))
if __name__=='__main__':
    for p in range(1,len(sys.argv),2):grade(Image.open(sys.argv[p])).save(sys.argv[p+1],quality=int(84) if sys.argv[p+1].endswith('webp') else 90,**({'method':6} if sys.argv[p+1].endswith('webp') else {}))
