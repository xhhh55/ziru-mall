# قطع الغرف: كل قطعة تنصوّر وحدها بضوه غرفتها، وتنحط لوح شفاف بمكانها
import os,sys;os.environ['SIDE']='w'
from g3 import *
i0=int(sys.argv[1]);spp=int(sys.argv[2])
reset();s=setup(64,64,spp);court();rooms();light(2.3);props([i0])
s.render.film_transparent=True;s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=.1
for o in bpy.data.objects:
    if o.type=='MESH' and not str(o.get('tag','')).startswith('item:') and not str(o.get('tag','')).startswith('pl') and o.get('tag')!='x':o.visible_camera=False
bpy.context.view_layer.update();out=[];k=bpy.data.cameras.new('c');q=bpy.data.objects.new('c',k);s.collection.objects.link(q);s.camera=q
for i,kk,x,y,a,p in PR:
    if i!=i0:continue
    t=p.get('tag',kk);D0=5.0;yp=Y0(i)+y;ob=[o for o in ITEMS[t] if o.type=='MESH']
    if kk=='lamp3':ob+=[o for o in bpy.data.objects if o.get('tag')=='x' and o.type=='MESH']
    P=[]
    for o in ob:
        M=np.array(o.matrix_world);n=len(o.data.vertices);v=np.empty(n*3,np.float32);o.data.vertices.foreach_get('co',v);v=np.c_[v.reshape(-1,3),np.ones(n)]@M.T;f=D0/(v[:,1]-(yp-D0));P.append(np.c_[v[:,0]*f,1.7+(v[:,2]-1.7)*f])
    P=np.concatenate(P);lo=P.min(0)-.04;hi=P.max(0)+.04;W,H=hi-lo;px=min(760,int(300*max(W,H)));w,h=(px,int(px*H/W)) if W>H else(int(px*W/H),px)
    for o in bpy.data.objects:
        if str(o.get('tag','')).startswith('item:') or o.get('tag')=='x':o.hide_render=not(o in ITEMS[t] or (kk=='lamp3' and o.get('tag')=='x'))
    s.render.resolution_x=w;s.render.resolution_y=h;k.sensor_width=36;k.sensor_fit='HORIZONTAL';k.lens=36*D0/W;q.location=(0,yp-D0,1.7);q.rotation_euler=(D(90),0,0);k.shift_x=(lo[0]+hi[0])/2/W;k.shift_y=((lo[1]+hi[1])/2-1.7)/W;k.clip_start=.01
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=os.path.abspath(f'c1/{t}.png');bpy.ops.render.render(write_still=True)
    out.append(dict(f=t,r=i,y=round(yp,3),x0=round(float(lo[0]),3),x1=round(float(hi[0]),3),z0=round(float(lo[1]),3),z1=round(float(hi[1]),3)));print('CARD',t,w,h,flush=True)
json.dump(out,io.open(f'c1/{i0}.json','w'))
