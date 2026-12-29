# داخل كل محل بلا إطار ولا زجاج، من نفس بُعد الممشى: الموقع يلبسه على غرفة بعمق حقيقي
import sys
sys.argv,_a=[sys.argv[0]],sys.argv
from st import *
sys.argv=_a
DC,EYE=7.0,1.7
def go(k,w,spp,p):
    t0=time.time();reset();s=setup(w,round(w*3.9/4.2),spp);sky();shop(k);box(mat('sillb','#141416',rough=.4),-2.6,2.6,-.4,.06,-.05,0,tag='x')
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);s.collection.objects.link(co);s.camera=co;c.sensor_width=36;c.sensor_fit='HORIZONTAL';c.lens=36*DC/4.2;co.location=(0,-DC,EYE);co.rotation_euler=(D(90),0,0);c.shift_y=(1.95-EYE)/4.2;c.clip_start=.1
    s.view_settings.exposure=.75;s.view_settings.look='AgX - Medium High Contrast';s.render.filepath=p;bpy.ops.render.render(write_still=True);print('DONE',k,round(time.time()-t0),flush=True)
if __name__=='__main__':
    w,spp,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];R=Z+f'ziru/tour/{out}/';os.makedirs(R,exist_ok=True)
    for k in sys.argv[4:]:
        try:go(k,w,spp,R+k+'.png')
        except Exception as e:import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
