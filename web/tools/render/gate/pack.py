# يجمع ضوه الغرف والقطع والهندسة بملفات صغيرة للموقع
import numpy as np,json,io,os,sys
from PIL import Image
O=sys.argv[1];os.makedirs(O,exist_ok=True);rng=np.random.default_rng(3)
def save(a,f,q):
    e=np.sqrt(np.clip(a,0,4)/4)*255+rng.uniform(-.5,.5,a.shape[:2]+(1,));Image.fromarray(np.clip(np.round(e),0,255).astype('uint8')).save(f'{O}/{f}.webp',quality=q,method=6);print(f,a.shape[1],a.shape[0],os.path.getsize(f'{O}/{f}.webp')//1024,'KB')
def fill(a,it=48):
    """يمد اللون برّا حدود الشكل حتى ما يبيّن خط غامق بالحواف"""
    m=a.sum(2)>1e-4
    for _ in range(it):
        s=np.zeros_like(a);n=np.zeros(m.shape,np.float32)
        for d,ax in((1,0),(-1,0),(1,1),(-1,1)):r=np.roll(m,d,ax);s+=np.roll(a,d,ax)*r[...,None];n+=r
        g=(~m)&(n>0);a[g]=s[g]/n[g][:,None];m=m|g
    return a
for k,q in(('wall-w',86),('wall-t',86),('floor',86),('band',90),*((f'room{i}',88) for i in range(7))):
    p=f'b1/{k}_d.npy'
    if not os.path.exists(p):p=f'b1/{k}.npy' if os.path.exists(f'b1/{k}.npy') else f'b0/{k}_d.npy'
    if not os.path.exists(p):print('no',k);continue
    a=fill(np.load(p).astype(np.float32))
    if k[:4]=='wall':a[-9:]=a[-10]
    save(a,k,q)
C=[]
for i in range(7):
    if os.path.exists(f'c1/{i}.json'):C+=json.load(open(f'c1/{i}.json'))
I=[(c,Image.open(f"c1/{c['f']}.png")) for c in C if os.path.exists(f"c1/{c['f']}.png")];I.sort(key=lambda t:-t[1].height);W=1600;x=y=h=0;P=[]
for c,im in I:
    if x+im.width>W:x=0;y+=h+4;h=0
    P.append((c,im,x,y));x+=im.width+4;h=max(h,im.height)
H=y+h;A=Image.new('RGBA',(W,H))
for c,im,x,y in P:A.paste(im,(x,y));c['uv']=[round(x/W,5),round(1-(y+im.height)/H,5),round((x+im.width)/W,5),round(1-y/H,5)]
A.save(f'{O}/cards.webp',quality=84,method=6,alpha_quality=90);print('cards',W,H,os.path.getsize(f'{O}/cards.webp')//1024,'KB')
if os.path.exists('pack/gate.json'):
    j=json.load(open('pack/gate.json'));j['c']=[{k:v for k,v in c.items() if k!='f'} for c in C if 'uv' in c];json.dump(j,io.open(f'{O}/gate.json','w'),separators=(',',':'));io.open(f'{O}/gate.bin','wb').write(open('pack/gate.bin','rb').read());print('geo',os.path.getsize(f'{O}/gate.bin')//1024,'KB')
