import os,sys;SD_=sys.argv[2] if len(sys.argv)>2 else 'w';os.environ['SIDE']=SD_
from g3 import *
import time;SIDE=SD_
q=sys.argv[1];spp=int(sys.argv[3]);out=sys.argv[4]
reset();s=setup(64,64,spp)
c=s.cycles;c.max_bounces=8;c.diffuse_bounces=7;c.use_denoising=True;c.use_adaptive_sampling=False
st=mat('nero','#0b0b0c',rough=.3)
light(1.0 if q in('wall','band','floor') else 2.3)
def bake(o,W,H,name):
    im=bpy.data.images.new('B',W,H,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color' if 0 else im.colorspace_settings.name
    m=o.data.materials[0];nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexImage');n.image=im;nt.nodes.active=n;n.select=True
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
    b=s.render.bake;b.use_pass_direct=True;b.use_pass_indirect=True;b.use_pass_color=False;b.margin=6;b.margin_type='EXTEND'
    t=time.time();bpy.ops.object.bake(type='DIFFUSE',uv_layer='L');a=np.empty(W*H*4,dtype=np.float32);im.pixels.foreach_get(a);a=a.reshape(H,W,4)[::-1,:,:3];np.save(f'{out}/{name}.npy',a.astype(np.float16));print('BAKED',name,W,H,round(time.time()-t,1),a.mean(),flush=True)
F=float(sys.argv[5]) if len(sys.argv)>5 else 1
if q in('wall','band','floor'):
    court()
    if q=='wall':word(st,SIDE=='w')
    if q!='floor':gobo(SUNV,'palm',at=(-4.6,0,6.3) if SIDE=='w' else (-1.2,0,9.4),dist=7,tilt=0)
    roomesh(0,mat('r0','#ffdc50',rough=.85))
    N=bpy.data.objects
    if q=='wall':
        ex=N['wall'].copy();ex.data=N['wall'].data.copy();ex.name='ex';bpy.context.scene.collection.objects.link(ex);ex.location.z=WZ-.001
    if q=='wall':bake(N['wall'],int((4096 if SIDE=='w' else 1600)*F),int((2304 if SIDE=='w' else 2720)*F),'wall-'+SIDE)
    if q=='band':bake(N['band'],int(2048*F),int(256*F),'band')
    if q=='floor':bake(N['floor'],int(2048*F),int(1184*F),'floor')
else:
    i=int(q);court();rooms();props([i-1,i,i+1] if 0 else [i]);bake(bpy.data.objects[f'room{i}'],int(1536*F),int(1024*F),f'room{i}')
