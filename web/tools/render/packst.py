# واجهات الشارع: تلوين أخير وتصغير لـ900 و450. python3 packst.py <img/st> s1 s1-n …
import sys,os,numpy as np;from PIL import Image,ImageEnhance,ImageFilter
D=sys.argv.pop(1).rstrip('/')+'/';S=os.environ.get('ZR_WORK','')+'ziru/r/st/';os.makedirs(D,exist_ok=True)
def grade(im,n):
    im=ImageEnhance.Color(im).enhance(1.12 if n else 1.25)
    if n:return im
    # الأبيض يرجع أبيض والألوان تبقى مشبّعة: الرفع على أعلى قناة، بكتف ناعم
    a=np.asarray(im).astype(np.float32)/255;l=a.max(2,keepdims=True);t=l*1.24;t=np.where(t>.82,.82+(1-np.exp(-(t-.82)/.17))*.17,t);return Image.fromarray((np.clip(a*t/np.maximum(l,1e-4),0,1)*255+.5).astype(np.uint8))
if __name__=='__main__':
    for f in sys.argv[1:]:
        n=f.endswith('-n');im=grade(Image.open(S+f+'.png').convert('RGB'),n)
        im.filter(ImageFilter.UnsharpMask(1,40,2)).save(D+f+'.webp','WEBP',quality=82,method=6);im.resize((450,675),Image.LANCZOS).filter(ImageFilter.UnsharpMask(.7,45,2)).save(D+f+'-s.webp','WEBP',quality=78,method=6)
        im.resize((680,1020),Image.LANCZOS).filter(ImageFilter.UnsharpMask(.6,35,2)).save(D+f+'-m.webp','WEBP',quality=74,method=6)
        print(f,os.path.getsize(D+f+'.webp')//1024,os.path.getsize(D+f+'-s.webp')//1024)
