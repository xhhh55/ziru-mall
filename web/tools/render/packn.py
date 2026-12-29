# يلبّس صور الاستوديو المحايد والغرف ومشاهد الأقسام للموقع: خلفية وحدة بالضبط، ومقاسات خفيفة للموبايل
# python3 packn.py <مجلد img بالمستودع> [prod rooms sets]
import json,os,sys,glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image,ImageFilter
Z=os.environ.get('ZR_WORK','/tmp/')+'ziru/';R=sys.argv[1].rstrip('/')+'/';WHAT=sys.argv[2:] or ['prod','rooms','sets']
WEB=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/data/');BG=np.array([244,244,243.])
def new(a,*b):return all(os.path.exists(x) and os.path.getmtime(x)>=os.path.getmtime(a) for x in b)
def level(im):
    """الخلفية تصير نفس لون سطح الموقع بالضبط: نقيسها من الحافة ونضبط التوازن"""
    a=np.asarray(im.convert('RGB')).astype(np.float32);h,w=a.shape[:2];e=max(4,h//60)
    s=np.concatenate([a[:e].reshape(-1,3),a[:,:e].reshape(-1,3),a[:,-e:].reshape(-1,3)]);l=s.sum(1);s=s[l>=np.percentile(l,55)];g=BG/np.median(s,0)
    a=a*g;l=a.mean(2);b=np.asarray(Image.fromarray(np.clip(l,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w/70))).astype(np.float32)
    # الأبيض على الأبيض: نبرز حدوده وخطوطه بس، وبلا هالة
    d=np.clip((l-b)*.9,-16,2)*np.clip((l-205)/25,0,1);return Image.fromarray(np.clip(a+d[...,None]+.5,0,255).astype(np.uint8))
def save(im,p,w,h,q):
    os.makedirs(os.path.dirname(p),exist_ok=True);im.resize((w,h),Image.LANCZOS).save(p,'WEBP',quality=q,method=6)
# قطع صورتها الأصلية مقصوصة من اليمين: نقرّب الكادر حتى القص يصير على الحافة
EDGE={'ppr':573}
def edge(im,k):
    if k not in EDGE:return im
    w,h=im.size;x=EDGE[k]/640;d=round(h*(1-x));return im.crop((0,d//2,round(w*x),d//2+round(h*x)))
def prod(p):
    k=os.path.basename(p)[:-4];a,b=R+f'n/{k}.webp',R+f'ns/{k}.webp'
    if new(p,a,b):return 0
    im=edge(level(Image.open(p)),k);save(im,a,720,900,80);save(im,b,360,450,74);return 1
SIZE={'h':(1920,1010,960,505),'w':(1680,1050,960,600),'t':(1080,1350,540,675)}
def room(p):
    k,v=os.path.basename(p)[:-4].split('-');W,H,w,h=SIZE[v];a,b=R+f'rm/{k}-{v}.webp',R+f'rm/{k}-{v}-s.webp'
    if new(p,a,b):return 0
    im=Image.open(p).convert('RGB');save(im,a,W,H,78);save(im,b,w,h,72);return 1
def sets(p):
    k,v=os.path.basename(p)[:-4].split('_');im=Image.open(p).convert('RGB')
    if v=='w':
        a=R+f'c/{k}-w.webp'
        if new(p,a):return 0
        save(im,a,1600,900,78)
    else:
        a,b=R+f'c/{k}-t.webp',R+f'c/{k}-s.webp'
        if new(p,a,b):return 0
        save(im,a,810,1080,78);save(im,b,420,560,72)
    return 1
# نقاط تتزاحم تتباعد شوية حتى الإصبع يصيب وحدة، وكلها تبقى جوّا الصورة. الأرضية اللي طلعت برّا ترجع لمكان ينشاف
GAP={'h':(.042,.08),'w':(.05,.08),'t':(.125,.10)};FIX={('cafe','h','terrazzo'):(.30,.93)}
def spread(k,v,l):
    P=[[im,*(FIX.get((k,v,im)) or (x,y))] for im,x,y in l];gx,gy=GAP[v];seen=set();main=[]
    for p in P:
        if p[0] not in seen:main.append(p);seen.add(p[0])
    ex,ey=gx*.55,gy*.55
    for _ in range(60):
        for p in main:p[1]=min(1-ex,max(ex,p[1]));p[2]=min(1-ey,max(ey,p[2]))
        for i,a in enumerate(main):
            for b in main[:i]:
                dx,dy=(a[1]-b[1])/gx,(a[2]-b[2])/gy;d=(dx*dx+dy*dy)**.5
                if d>=1:continue
                if d<1e-3:dx,dy,d=0,1,1
                m=(1-d)/2*.5;a[1]+=dx/d*m*gx;a[2]+=dy/d*m*gy;b[1]-=dx/d*m*gx;b[2]-=dy/d*m*gy
    return [[p[0],round(p[1],4),round(p[2],4)] for p in P]
def dots():
    D={}
    for p in sorted(glob.glob(Z+'rooms/f/*.json')):
        k,v=os.path.basename(p)[:-5].split('-')
        if os.path.exists(p[:-5]+'.png'):D.setdefault(k,{})[v]=spread(k,v,json.load(open(p)))
    json.dump(D,open(WEB+'rooms.json','w'),separators=(',',':'));print('rooms.json',{k:list(v) for k,v in D.items()})
with ThreadPoolExecutor(3) as T:
    if 'prod' in WHAT:l=glob.glob(Z+'prod/n/*.png');print('prod',len(l),sum(T.map(prod,l)))
    if 'rooms' in WHAT:l=glob.glob(Z+'rooms/f/*.png');print('rooms',len(l),sum(T.map(room,l)));dots()
    if 'sets' in WHAT:l=glob.glob(Z+'sets/n/*.png');print('sets',len(l),sum(T.map(sets,l)))
