# الشمس تمشي بالغرفة الصفرة: أساس ثابت + شمس مباشرة لكل لقطة + ارتداد الشمس من مفاتيح
import sys,os,time
from sets import *
import sets,numpy as np
v,W,HH,N,spp,out=sys.argv[1],*map(int,sys.argv[2:6]),sys.argv[6];OUT=Z+'ziru/anim/'+out+'/';os.makedirs(OUT,exist_ok=True);T0=time.time()
reset();s=setup(W,HH,64);i=S['zero']();s.render.use_persistent_data=True
s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='32';s.view_settings.view_transform='Raw' if 0 else s.view_settings.view_transform
x,z,w=i[v];cam(x,z,w,W,HH);s.cycles.adaptive_threshold=.012
def shot(p):
    s.render.filepath=p;bpy.ops.render.render(write_still=True);im=bpy.data.images.load(p);im.colorspace_settings.name='Non-Color';a=np.empty(im.size[0]*im.size[1]*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(im.size[1],im.size[0],4)[::-1,:,:3].copy();bpy.data.images.remove(im);os.remove(p);return a
before=set(bpy.data.objects)
world('#f1f3f7',.95);area((-3,-6,4.5),(0,0,1.2),4,3,80,'#ffffff');amb=[o for o in bpy.data.objects if o not in before]
A=shot(OUT+'a.exr');print('amb',round(time.time()-T0),flush=True)
for o in amb:o.hide_render=True
world('#000000',0)
def pose(t):
    e=t*t*(3-2*t);return dict(d=(.62-.50*e,.60,-.50-.10*e),at=(.30+.62*e,0,1.5-.05*e))
now=[]
def light(t):
    global now
    for o in now:bpy.data.objects.remove(o,do_unlink=True)
    b=set(bpy.data.objects);q=pose(t);sun(q['d'],i['se'],i['sc'],.7);gobo(q['d'],size=i['g']['size'],at=q['at']);now=[o for o in bpy.data.objects if o not in b]
c=s.cycles;full=(c.max_bounces,c.diffuse_bounces,c.glossy_bounces,c.samples)
def direct(on):
    if on:c.max_bounces=0;c.diffuse_bounces=0;c.glossy_bounces=0;c.samples=spp
    else:c.max_bounces,c.diffuse_bounces,c.glossy_bounces,c.samples=full
K=[0,.25,.5,.75,1];I_=[]
for t in K:
    light(t);direct(0);F=shot(OUT+'f.exr');direct(1);D_=shot(OUT+'d.exr');I_.append(np.maximum(F-D_,0));print('key',t,round(time.time()-T0),flush=True)
def neutral(c):
    x=c.min(-1,keepdims=True);c=c-np.where(x<.08,x-6.25*x*x,.04);p=c.max(-1,keepdims=True);st=.76;d=1-st;n=1-d*d/(p+d-st);g=1-1/(.15*(p-n)+1);return np.where(p<st,c,(c*n/np.maximum(p,1e-6))*(1-g)+n*g)
def srgb(c):c=np.clip(c,0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
import subprocess
enc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{W}x{HH}','-r','24','-i','-','-c:v','ffv1','-pix_fmt','gbrp10le',OUT+'raw.mkv'],stdin=subprocess.PIPE)
r=np.random.default_rng(3);B=(N-1)*7//3;last=None
# الظل طري والحركة بطيئة: نرندر N لقطة وندمج بيناتهن حتى تصير 24 باللقطة
def comp(n):
    t=n/(N-1);light(t);D_=shot(OUT+'d.exr');j=min(int(t*4),3);u=t*4-j;return A+D_+I_[j]*(1-u)+I_[j+1]*u
cur=comp(0);nx=comp(1);at=0
for f in range(B+1):
    q=f*3/7
    while q>at+1:at+=1;cur=nx;nx=comp(min(at+1,N-1));print('frame',at,round(time.time()-T0),flush=True) if at%8==0 else 0
    m=cur*(1-(q-at))+nx*(q-at);im=srgb(neutral(m))+r.normal(0,.0022,A.shape);enc.stdin.write((np.clip(im,0,1)*65535).astype('<u2').tobytes())
enc.stdin.close();enc.wait();print('ALLDONE',round(time.time()-T0),flush=True)
