# واجهات المحلات: حجر فاتح مقصوص، لوحة فارغة للاسم، زجاج بإطار أسود، وبضاعة المحل بالداخل
import sys;import os;Z=os.environ.get('ZR_WORK','./');sys.path[:0]=[Z+'v2']
from beit import *
I=Matrix.Identity(4);T=Matrix.Translation
st=lambda k='st',c='#e7e1d6':mat(k,c,rough=.8,nor='plastered_wall_04_n',ns=.18,size=2.4)
steel=lambda:mat('steel','#0d0d0e',rough=.34,metal=.5)
G=dict(granite='granite')
def pic(k,im,size=1,rough=.3,bump=None,coat=0):
    """مادة من صور خامات الموقع"""
    p='/home/user/souq-hosh/img/x/'+im
    if k in MT:return MT[k]
    m=mat(k,'#ffffff',rough=rough,coat=coat);nt=m.node_tree;N=nt.nodes;L=nt.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');c=N.new('ShaderNodeTexCoord');q=N.new('ShaderNodeMapping');q.inputs['Scale'].default_value=(1/size,)*3;t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(p,check_existing=True);L.new(c.outputs['UV'],q.inputs[0]);L.new(q.outputs[0],t.inputs[0]);L.new(t.outputs[0],b.inputs['Base Color']);return m
W,H,DP=4.2,3.95,6.2   # فتحة الزجاج وعمق المحل
def facade():
    F=-.5   # وجه الجناحات
    # الجناحات: بلوكات أفقية بفواصل
    r=random.Random(4)
    for sx in(-1,1):
        x0,x1=sorted((sx*2.48,sx*4.6))
        box(mat('joint','#8b8578',rough=.9),x0,x1,F+.03,.4,-.1,11,tag='j')
        z=0;hs=[.96]+[.74,.62,.74,.72,.74,.72,.74,.72,.66,.72,.70,.70,.70,.70]
        for h in hs:box(st(),x0,x1,F,F+.1,z+.008,z+h-.008,.004,'w');z+=h
        # إطار الجناح الداخلي
        a,b=sorted((sx*2.10,sx*2.48));box(st(),a,b,F+.06,.4,.965,7.195,.006,'w');box(st(),a-(.0 if sx<0 else .02),b+(.02 if sx<0 else .0),F+.03,.4,0,.955,.006,'w')
    # العتبة والكورنيش
    box(st(),-2.48,2.48,F+.06,.4,7.20,7.62,.006,'w')
    box(st(),-2.50,2.50,F-.02,.4,7.64,7.92,.006,'w')
    for i,(z,h) in enumerate(((7.95,.55),(8.52,.42),(8.96,.9),(9.88,1))):
        for a,b in((-2.48,-1.06),(-1.045,1.045),(1.06,2.48)):box(st(),a+.004,b-.004,F+.04,.4,z,z+h-.015,.004,'w')
    # اللوحة الفارغة
    box(st('pan','#ebe6dc'),-2.12,2.12,-.02,.4,H,7.22,tag='w')
    # الزجاج
    f=.085
    def bar(x0,x1,z0,z1,d=.12):box(steel(),x0,x1,-.02-d,.06,z0,z1,.004,'x')
    bar(-2.1,2.1,H-.10,H);bar(-2.1,2.1,0,.09);bar(-2.1,-2.1+f,0,H);bar(2.1-f,2.1,0,H);bar(-2.1,2.1,2.86,2.86+.10)
    bar(-1.05,-1.05+f,0,H);bar(1.05-f/2,1.05+f/2,0,2.9);bar(1.02-f,1.02,0.09,2.86,.08)
    box(steel(),.90,.925,-.22,-.19,.95,1.75,.006,'x')
    g=mat('gl','#ffffff',rough=.02)
    s=glassm('#fbf6ec',.96);box(s,-2.1,2.1,.0,.008,.05,H-.05,tag='x')
    # الرصيف
    for i in range(-4,5):
        for j in range(5):box(mat('pav','#d8d3c8',rough=.7,nor='plastered_wall_04_n',ns=.15),i*1.05-.52,i*1.05+.52,-.5-(j+1)*.62+.006,-.5-j*.62,-.1,-.004 if j else 0,.003,'x')
    box(mat('pj','#8c867b',rough=.9),-6,6,-6,-.4,-.12,-.012,tag='x');box(mat('sill','#d8d3c8',rough=.7),-2.5,2.5,-.52,.1,-.1,0,tag='x')
def room(fl,back,wall='#c9bda8',cove=1.0,ceil='#a99c88'):
    h=H-.05;wl=mat('iw'+wall,wall,rough=.75)
    box(fl,-W/2-.02,W/2+.02,.06,DP,-.05,0,tag='x');box(mat('ic'+ceil,ceil,rough=.8),-W/2,W/2,.06,DP,h,h+.1,tag='x')
    for sx in(-1,1):box(wl,*sorted((sx*W/2,sx*(W/2+.1))),.06,DP,0,h,tag='x')
    box(wl,-W/2,W/2,DP,DP+.1,0,h,tag='x')
    # جدار الصدر بارز وحواليه ضوه مخفي
    box(back,-1.45,1.45,DP-.22,DP-.12,.0,2.95,.006,'x')
    e=mat('cove','#ffd9a8',emit=3.4*cove)
    for a in((-1.52,-1.47,.0,3.0),(1.47,1.52,.0,3.0),(-1.5,1.5,2.98,3.03)):box(e,a[0],a[1],DP-.12,DP-.08,a[2],a[3],tag='x')
    # شريط ضوه بالسقف
    for sx in(-1,1):box(e,*sorted((sx*1.92,sx*1.97)),.5,DP-.3,h-.05,h-.03,tag='x')
    for x in(-1.1,0,1.1):
        for y in(1.2,2.9,4.5):cyl(mat('dl','#fff4e2',emit=14),.045,h-.012,h-.002,x,y,tag='x')
    area((0,3.0,h-.08),(0,3.0,0),2.6,4.2,62*cove,'#ffeacf');area((0,DP-1.5,h-.15),(0,DP,1.2),2.2,.5,46*cove,'#ffe6c4')
def shelf(x,y,w,rows,m=None,d=.36,r=0,z0=.42,gap=.58):
    m=m or mat('shw',tex='american_walnut_veneer_d',tint='#7a4a28',rough=.45,size=.9);M=T((x,y,0))@Matrix.Rotation(D(r),4,'Z');o=[]
    for i in range(rows):o.append(box(m,-w/2,w/2,-d/2,d/2,z0+i*gap,z0+i*gap+.035,.003,'x'))
    for a in(-w/2,w/2-.03):o.append(box(steel(),a,a+.03,-d/2,d/2,0,z0+(rows-1)*gap+.05,tag='x'))
    for q in o:q.matrix_world=M@q.matrix_world
def stand(ks,x,y,w,rows,h=.42,z0=.42,gap=.58,seed=1):
    """بضاعة على الرفوف بصورها الحقيقية"""
    shelf(x,y,w,rows,z0=z0,gap=gap);i=0
    for r in range(rows):
        cx=-w/2+.06;n=0
        while n<9:
            k=ks[i%len(ks)];i+=1;im=bpy.data.images.load(f'/home/user/souq-tashteeb/img/q/{k}.webp',check_existing=True);wd=h*im.size[0]/im.size[1]
            hh=h if wd<w*.5 else w*.45*im.size[1]/im.size[0];wd=hh*im.size[0]/im.size[1]
            if cx+wd>w/2-.03:break
            card(k,x+cx+wd/2,y-.10,hh,z0+r*gap+.035,tag=f'{k}{r}{n}');cx+=wd+.05;n+=1
def slabs(ks,y=4.4,x0=-1.75,rot=68):
    """ألواح الكاشي والمرمر مصفوفة على جهة"""
wal=lambda:mat('wal',tex='american_walnut_veneer_d',tint='#8a5a34',rough=.4,size=1.2)
dk=lambda:mat('dkw','#26201b',rough=.5)
FL=dict(marble=lambda:mat('fmb',tex='h_marble_beige',rough=.12,size=2),herr=lambda:mat('fhr',tex='herringbone_parquet_d',tint='#c99b6c',rough=.3,size=1.6),wood=lambda:mat('fwd',tex='wood_floor_d',tint='#d5a87a',rough=.3,size=2),terr=lambda:mat('fte',tex='h_terrazzo',rough=.2,size=1.6),mosul=lambda:mat('fms',tex='h_marble_mosul',rough=.12,size=2.2),conc=lambda:mat('fco','#a59c8f',rough=.35,nor='plastered_wall_04_n',ns=.2))
def panels(ks):
    """معارض كاشي: ألواح كبيرة على الجهتين والصدر"""
    M={'glaze':('h_glaze',1.2),'terrazzo':('h_terrazzo',1.3),'marble_mosul':('h_marble_mosul',1.8),'marble_beige':('h_marble_beige',1.8),'green':('x_marble_green',1.8),'zel':('k_zel_d',.9),'petal':('k_petal_d',.9),'blue':('k_blue_d',.9),'star':('k_green_d',.9),'stone':('h_stone',1.4),'parq':('x_parq_walnut',1.4),'slats':('x_slats',1),'herr':('herringbone_parquet_d',1.2),'chess':('k_chess_d',.9)}
    return[mat('pn'+k,tex=M[k][0],size=M[k][1],rough=.15,coat=.3) for k in ks]
def shop(k):
    P=lambda *a,**q:put(*a,**q)
    if k=='s1':
        a=panels(['petal','marble_mosul','glaze','terrazzo','zel','parq']);room(FL['marble'](),a[0])
        for i,(sx,y) in enumerate(((-1,2.0),(-1,3.6),(1,2.0),(1,3.6),(1,5.0))):
            o=box(a[1+i%5],-.62,.62,-.02,.02,.12,2.5,.004,'x');o.matrix_world=T((sx*1.86,y,0))@Matrix.Rotation(D(sx*-68),4,'Z')
        P('console2',0,4.7,0,s=1.0);P('vase5',0,4.7,z=.76)
    elif k=='s2':
        room(FL['conc'](),mat('pnt','#c8542e',rough=.8),'#e6dfd2');stand(['paint_white','primer','paint_color','putty'],-1.2,4.2,1.5,4,h=.40);stand(['paint_color','paint_white','paint_l','primer'],1.2,4.2,1.5,4,h=.40);card('ladder',.0,4.9,2.1);card('paint_color',-.35,2.7,.36);card('paint_white',.05,2.6,.36);card('roller',.5,2.6,.4)
    elif k=='s3':
        room(FL['herr'](),dk(),'#7d6a56',1.0,'#5d5044')
        for q,x,y,h,s in(('chand2',-1.0,2.6,3.6,1),('pend3',.55,2.2,3.7,1),('chand',1.2,4.0,3.6,1),('globe',-.2,4.2,3.6,1),('lantern2',-1.5,4.4,3.6,1),('pend4',1.55,2.1,3.7,1)):P(q,x,y,hang=h,s=s);bulb(x,y-.25,h-1.25,26)
        P('lamp2',-1.65,3.2);P('lamp',1.6,3.4,180);P('console2',0,5.2);P('lamp3',-.35,5.2,z=.76);P('lamp4',.4,5.2,z=.76);bulb(-.35,5.0,1.15,9);bulb(.4,5.0,1.15,9);bulb(-1.65,3.0,1.6,14)
    elif k=='s4':
        room(FL['conc'](),panels(['stone'])[0],'#cfc2ac');stand(['putty','elastic','primer','paint_white'],-1.25,4.6,1.4,4,h=.4);stand(['toolbox','glue','grout','foam'],1.25,4.6,1.4,4,h=.42)
        for i,(q,x,y,z) in enumerate((('cement',-1.1,2.6,0),('cement',-.62,2.65,0),('glue',-1.35,2.4,0),('cement',-.85,2.7,.44),('bitumen',.55,2.8,0),('bitumen',.85,2.7,0),('mesh',1.35,2.8,0))):card(q,x,y,.46 if q!='mesh' else .9,z,tag=f'{q}{i}')
        P('toolch',.1,4.8)
    elif k=='s5':
        a=panels(['glaze','marble_mosul']);room(FL['mosul'](),a[0]);P('vanity',0,5.35);P('mirror',0,5.9,z=1.35);card('wc',-1.35,4.3,.82);card('shower',1.35,4.6,2.05);card('faucet_brass',-.35,5.1,.24,.86);card('bathset',-1.0,2.7,.95)
    elif k=='s6':
        room(FL['herr'](),panels(['slats'])[0],'#cdb38c');P('door',-1.2,4.9);card('door2',1.2,4.9,2.2);P('kitchen',0,5.55,s=.62) if 0 else None;card('stairs',0,5.6,2.3) if 0 else None
        for i,q in enumerate(('parq_oak','parq_herring','parq_smoked')):card(q,-.55+i*.55,3.4,.62,tag=q)
        P('door',.0,5.6,s=1.0,tag='d3');card('slats',1.55,3.3,1.5) if 0 else None
    elif k=='s7':
        room(FL['terr'](),mat('alb','#d9d6cf',rough=.4),'#d8cfc0');P('window',0,5.8,z=.9,s=1.1);card('balcony',-1.25,4.4,2.2);P('partition',1.35,4.2,-25,s=.85) ;card('shower2',-.95,2.9,2.0) if 0 else None;P('planter',.15,4.9)
    elif k=='s8':
        a=panels(['green','marble_beige','marble_mosul','stone','zel','chess']);room(FL['mosul'](),a[0])
        for i,(sx,y) in enumerate(((-1,1.9),(-1,3.4),(1,1.9),(1,3.4),(-1,4.9))):
            o=box(a[1+i%5],-.62,.62,-.02,.02,.10,2.6,.004,'x');o.matrix_world=T((sx*1.86,y,0))@Matrix.Rotation(D(sx*-66),4,'Z')
        P('bust',0,5.0,s=1.2,z=.8);box(a[2],-.25,.25,4.8,5.2,0,.8,.01,'x')
    elif k=='s9':
        room(FL['herr'](),wal(),'#d6c1a0');P('rug2',0,3.4);P('sofa4',0,4.7);P('coffee5',0,3.4);P('arm3',-1.45,2.9,55);P('arm4',1.45,2.9,-55);P('mirror2',0,DP-.24,z=1.5);P('lamp2',1.6,4.9);P('plant2',-1.65,5.1);P('chand',0,3.4,hang=3.7);bulb(0,3.3,2.7,18)
    elif k=='s10':
        room(FL['conc'](),panels(['stone'])[0],'#cbbf9f');card('palm',-1.02,4.6,2.3);P('plant2',1.6,4.2,s=1.2);P('gset',.15,3.8);P('planter2',-1.2,3.0);P('planter4',1.35,2.6);P('planter3',.95,2.4);P('plant3',-1.55,2.2);card('swing',.55,5.4,1.9) if 0 else None;P('lounger',.9,5.2,90,s=.9)
    elif k=='s11':
        room(FL['mosul'](),mat('cool','#4d6f7c',rough=.6),'#dcd8cf');P('ac',0,DP-.24,z=2.2);P('ac',-1.0,DP-.24,z=1.5,tag='ac2');P('ac',1.0,DP-.24,z=1.5,tag='ac3');card('fridge',-1.35,4.6,1.85);card('cooler',1.35,4.5,1.15);card('washer',.75,4.9,.86);card('heater',-.6,4.9,.8)
    elif k=='s12':
        room(FL['terr'](),panels(['green'])[0],'#b98f64',.8);P('coffeebar',.1,4.9);P('menub',-1.55,3.1,20);P('stool4',-.45,3.9);P('stool4',.15,3.9,tag='st2');P('stool4',.75,3.9,tag='st3');P('cafeset',1.25,2.6)
        for x in(-.6,.1,.8):P('pend4',x,4.6,hang=3.6,tag='p%f'%x);bulb(x,4.5,2.4,9)
    elif k=='s13':
        room(FL['conc'](),dk(),'#d3c7b4');P('gondola',-1.25,4.6);P('rack2',1.25,4.4);P('cashier',.1,3.6);P('shelf4',.4,5.75) if 0 else None;P('display',0,5.75)
    elif k=='s14':
        room(FL['wood'](),panels(['slats'])[0],'#d8cdbb');P('desk3',0,4.4,180);P('ochair2',0,5.1,0);P('shelf4',-1.55,5.2);P('ochair3',.95,3.2,150);P('plant2',1.65,4.9);P('lamp4',.45,4.4,z=.76);P('arm6',-1.2,2.9,40)
    elif k=='s15':
        room(FL['terr'](),wal(),'#c8a98a');P('station',0,5.4);P('barber2',0,3.9,180);P('arm7',-1.45,3.0,50);P('mirror3',1.95,3.4,-90,z=1.2) if 0 else None;P('cashier',1.35,3.0,-40,s=.8);P('planter4',-1.6,4.9)
    elif k=='s16':
        room(FL['conc'](),dk(),'#b8ab98',.8);P('cctv',-.85,DP-.24,z=2.3);P('cctv',.85,DP-.24,z=2.3,tag='c2');stand(['cctv','smartlock','board','switch'],0,5.2,2.2,3,h=.36);card('door2',-1.5,4.4,2.1);P('cashier',.75,3.4,-20,s=.85)
    elif k=='s17':
        room(FL['conc'](),mat('sol','#3b3a38',rough=.5),'#d6c6a6');card('solar',-1.0,4.7,1.9);card('battery',.2,4.5,1.1);card('inverter',1.0,DP-.3,.75,1.3);card('genset',1.05,3.9,1.1);card('solarheat',-.2,5.5,1.9) if 0 else None;card('solarcable',-.15,3.2,.4)
    elif k=='s18':
        room(FL['wood'](),mat('apw','#e4ded2',rough=.5),'#ddd1bd');card('fridge',-1.15,5.2,1.86);card('cooker',-.15,5.0,.92);card('dishwasher',.55,5.0,.87);card('washer',1.25,4.9,.87);card('hood',-.15,DP-.28,.7,1.6);card('cooler',1.5,3.5,1.08)
    elif k=='s19':
        room(FL['wood'](),mat('kid','#7fa7b8',rough=.8),'#ead9bd');card('bunk',.35,5.3,1.78);card('kdesk',-1.25,4.3,.95);card('cot',1.35,3.6,.92);card('ktoys',-1.4,3.0,.9);P('rug5',0,3.4,s=.8);card('kshelf',-1.5,5.3,1.3)
    elif k=='s20':
        room(mat('rub','#2a2a2b',rough=.8,nor='plastered_wall_04_n',ns=.4),mat('gymw','#d8d2c6',rough=.7),'#b9b0a2',1.0,'#8d857a');card('treadmill',-1.05,4.4,1.45);card('bench',.75,4.8,1.2);card('dumbbell',1.35,3.4,1.0);card('bike',-.95,2.8,1.25)
    else:
        room(FL['marble'](),wal());P('console2',0,5.5);P('vase6',-.4,5.5,z=.76);P('lamp3',.45,5.5,z=.76);P('plant2',1.6,4.9);P('bench2',-1.55,3.6,90)
def sky():
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');b.inputs[0].default_value=lin('#e9ecf0');b.inputs[1].default_value=.42
def go(k,w,h,spp,p):
    t0=time.time();reset();s=setup(w,h,spp);sky();facade();shop(k)
    # شمس بخط مائل على اللوحة: حواجز برّا الكادر تكسرها
    sun((.62,.80,-.62),4.6,'#fff1dc',2.0)
    q=box(mat('blk','#000000'),-24,24,-.05,.05,-30,0,tag='x');q.matrix_world=T((-7.0,-8.3,11.75))@Matrix.Rotation(D(43),4,'Y')@q.matrix_world;q.visible_camera=False
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(co);bpy.context.scene.camera=co
    vw=6.2;dist=13.0;c.sensor_width=36;c.sensor_fit='HORIZONTAL';c.lens=36*dist/vw;vh=vw*h/w;co.location=(0,-.5-dist,1.75);co.rotation_euler=(D(90),0,0);c.shift_y=(-.36+vh/2-1.75)/vw
    s.view_settings.exposure=.55;s.view_settings.look='AgX - Medium High Contrast';s.render.filepath=p;bpy.ops.render.render(write_still=True);print('DONE',k,round(time.time()-t0),flush=True)
if __name__=='__main__':
    w,h,spp=map(int,sys.argv[1:4]);R=Z+'ziru/r/f/';os.makedirs(R,exist_ok=True)
    for k in sys.argv[4:]:
        f=R+k+'.png'
        if '-n' in os.environ.get('F','') and os.path.exists(f):continue
        try:go(k,w,h,spp,f)
        except Exception as e:import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
