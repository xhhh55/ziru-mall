# صورة البطاقة: كل بضاعة السوق بنفس الاستوديو الأبيض ونفس الضوه، حتى لون القطعة بس هو اللي يبيّن
# python3 prodn.py W H SPP OUT [i/n | key...]
import prod
from prod import *
BG='#e6e4e1'
def pl(c,x0,x1,y0,y1,h,k=''):
    """الأرضية كلها تطلع لفوگ بدل المكعب، حتى الخلفية تبقى وحدة"""
    return box(paint(BG,.8,'pln'),-14,14,-12,.0,h-.4,h,tag='x')
prod.pick=lambda k,g:BG
prod.plinth=pl
# اللمبة شاغلة بس الشمسية يبقى شكلها ينشاف، والخلفية ما تصفرّ
L1,B1=prod.lit,prod.bulb
prod.lit=lambda k,s,**a:L1(k,s*.36,**a)
prod.bulb=lambda x,y,z,e,c,r:B1(x,y,z,e*.16,c,r)
def aim(k,W,HH):
    """كل قطعة تملي نفس المساحة من الصورة وتوگف بنفس المكان"""
    from bpy_extras.object_utils import world_to_camera_view as v2c
    sc=bpy.context.scene;c=sc.camera;d=c.data;bpy.context.view_layer.update();O=[o for o in (ITEMS.get(k) or bpy.data.objects) if o.type=='MESH' and o.get('tag') not in('W','F') and not o.name.startswith(('pln','rod') if k=='wire' else ('pln','rod','wire'))]
    P_=np.array([tuple(v2c(sc,c,o.matrix_world@v.co))[:2] for o in O for v in list(o.data.vertices)[::max(1,len(o.data.vertices)//4000)]]);(u0,v0),(u1,v1)=P_.min(0),np.minimum(P_.max(0),1.02)
    q=HH/W;f=max(.72,min(1.75,.80/(u1-u0),.74/(v1-v0)));X=((u0+u1)/2-.5)+d.shift_x;Y=((v0+v1)/2-.5)*q+d.shift_y;d.lens*=f;d.shift_x=X*f;top=v1>1;d.shift_y=(Y*f-.0*q) if not top else ((v1-.5)*q+d.shift_y)*f-.53*q
def go(k,W,HH,spp,p):
    reset();s=setup(W,HH,spp);scene(k);night=k in LAMP
    world('#f6f7f9',.92 if not night else .84)
    sun((.50,.62,-.62),1.9 if not night else 1.6,'#fff6ea',14)
    area((-3.4,-5.5,4.6),(0,0,1.1),4,3.4,150 if not night else 125,'#ffffff');area((4,-5,2.6),(0,-.6,1),2.4,2.8,40,'#ffffff')
    cam(0,prod.CZ[0],FW,W,HH,dist=9,eye=1.95);aim(k,W,HH);s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=.12;s.cycles.adaptive_threshold=.06;s.cycles.diffuse_bounces=2;s.cycles.max_bounces=5;s.render.filepath=p;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    W,HH,spp,out=*map(int,sys.argv[1:4]),sys.argv[4];spp=min(spp,30);O=Z+'ziru/prod/'+out+'/';os.makedirs(O,exist_ok=True);K=sys.argv[5:] or ['0/1']
    if '/' in K[0]:a,b=map(int,K[0].split('/'));K=list(IM)[a::b];skip=1
    else:skip=0
    for k in K:
        if skip and os.path.exists(O+k+'.png'):continue
        t0=time.time()
        try:go(k,W,HH,spp,O+k+'.png');print('DONE',k,round(time.time()-t0,1),flush=True)
        except Exception as e:
            import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
