# «من هيكل لبيت»: غرفة وحدة تنبني گدام الكاميرا. python3 film.py w|t W H SPP OUT N i0 i1 step
import os
from sets import *
import io
X='/home/user/souq-tashteeb/img/x/'
cl=lambda v,a=0.,b=1.:max(a,min(b,v))
def seg(t,a,b):return cl((t-a)/(b-a))
eo=lambda u:1-(1-u)**3
io_=lambda u:u*u*(3-2*u)
def back(u,s=1.1):u-=1;return u*u*((s+1)*u+s)+1
DX0,DX1,DZ=1.93,2.93,2.17
ST=dict(elec=(.06,.19),plas=(.19,.335),pain=(.235,.40),floor=(.40,.585),door=(.585,.64),skirt=(.62,.68),light=(.68,.77),furn=(.77,.945))
def noise(nt,scale,detail=5,rough=.6,vec=None):
    n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough
    if vec:nt.links.new(vec,n.inputs['Vector'])
    return n.outputs[0]
def M_(nt,op,a,b=None,c=None):
    n=nt.nodes.new('ShaderNodeMath');n.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None:continue
        if isinstance(v,(int,float)):n.inputs[i].default_value=v
        else:nt.links.new(v,n.inputs[i])
    return n.outputs[0]
def wallmat():
    """لبخ ينفرد من اليمين لليسار، ووراه الرولة تصبغ خطوط من جوّا لفوگ"""
    m=mat('finish','#d9d3c8',rough=.93,nor='plastered_wall_04_n',ns=.30,size=2.4);nt=m.node_tree;L=nt.links;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    g=nt.nodes.new('ShaderNodeNewGeometry');s=nt.nodes.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],s.inputs[0]);x,z=s.outputs[0],s.outputs[2];V={}
    for k in('e1','e2'):n=nt.nodes.new('ShaderNodeValue');n.name=k;V[k]=n
    n1=M_(nt,'SUBTRACT',noise(nt,1.6,8,.62),.5)
    a=M_(nt,'MULTIPLY_ADD',n1,1.5,x);a=M_(nt,'SUBTRACT',a,V['e1'].outputs[0]);r=nt.nodes.new('ShaderNodeMapRange');r.interpolation_type='SMOOTHSTEP';r.inputs['From Min'].default_value=-.012;r.inputs['From Max'].default_value=.012;L.new(a,r.inputs[0]);L.new(r.outputs[0],b.inputs['Alpha'])
    # حافة اللبخ أغمگ لأن بعدها رطبة
    wet=nt.nodes.new('ShaderNodeMapRange');wet.inputs['From Min'].default_value=0;wet.inputs['From Max'].default_value=1.1;wet.inputs['To Min'].default_value=.55;wet.inputs['To Max'].default_value=1;L.new(a,wet.inputs[0])
    lane=M_(nt,'MULTIPLY',M_(nt,'FLOOR',M_(nt,'DIVIDE',x,.23)),.23);h=M_(nt,'MULTIPLY',M_(nt,'SUBTRACT',lane,V['e2'].outputs[0]),2.3);n2=M_(nt,'SUBTRACT',noise(nt,9,4,.6),.5);d=M_(nt,'SUBTRACT',M_(nt,'MULTIPLY_ADD',n2,.8,h),z);q=nt.nodes.new('ShaderNodeMapRange');q.interpolation_type='SMOOTHSTEP';q.inputs['From Min'].default_value=-.05;q.inputs['From Max'].default_value=.10;L.new(d,q.inputs[0])
    hs=nt.nodes.new('ShaderNodeHueSaturation');hs.inputs['Color'].default_value=lin('#d9d3c8');L.new(wet.outputs[0],hs.inputs['Value'])
    mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';A=[i for i in mx.inputs if i.type=='RGBA'];L.new(q.outputs[0],mx.inputs[0]);L.new(hs.outputs[0],A[0]);A[1].default_value=lin('#3f6d8e');L.new([o for o in mx.outputs if o.type=='RGBA'][0],b.inputs['Base Color'])
    return m,V
def planks():
    W,Ln=.125,.625;out=[];ms=[]
    m=bpy.data.materials.new('oak');m.use_nodes=True;nt=m.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(X+'oak.webp',check_existing=True);u=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(u.outputs['UV'],t.inputs[0]);oi=nt.nodes.new('ShaderNodeObjectInfo');mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs['To Min'].default_value=.62;mr.inputs['To Max'].default_value=1.02;nt.links.new(oi.outputs['Random'],mr.inputs[0]);h=nt.nodes.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=1.12;nt.links.new(t.outputs[0],h.inputs['Color']);nt.links.new(mr.outputs[0],h.inputs['Value']);nt.links.new(h.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.36;b.inputs['Coat Weight'].default_value=.12
    r=random.Random(4)
    for k in range(10):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(Ln-.0015,W-.0015,.014),verts=bm.verts);bmesh.ops.bevel(bm,geom=bm.edges,offset=.0014,segments=1,affect='EDGES');me=bpy.data.meshes.new('pk');bm.to_mesh(me);me.materials.append(m);uv=me.uv_layers.new();ox,oy=r.random(),r.random()
        for l in me.loops:c=me.vertices[l.vertex_index].co;uv.data[l.index].uv=(ox+c.y/.9,oy+c.x/.9)
        ms.append(me)
    A=RZ(45)
    for a in range(-90,91):
        for q in range(-14,15):
            for v in(0,1):
                bx,by=a*W+q*Ln,a*W-q*Ln;c=Vector((bx+Ln/2,by+W/2,0)) if not v else Vector((bx+Ln+W/2,by+W-Ln/2,0));p=A@c;p.y-=2.2
                if not(-4.3<p.x<4.3 and -4.7<p.y<.32):continue
                o=bpy.data.objects.new('pk',r.choice(ms));bpy.context.scene.collection.objects.link(o);o['b']=(p.x,p.y,45+90*v+(180 if r.random()<.5 else 0));out.append(o)
    # الشغل يمشي من يمين الغرفة ومن الحايط باتجاه الكاميرا
    k=[(-o['b'][0]*.55-o['b'][1]*1.0+r.uniform(-.25,.25)) for o in out];lo,hi=min(k),max(k)
    for o,v in zip(out,k):o['k']=(v-lo)/(hi-lo);o['w']=r.uniform(-1,1)
    return out
class It:
    def __init__(s,tag,a,b,kind='drop',h=1.5):s.o=ITEMS[tag] if isinstance(tag,str) else tag;s.a,s.b,s.kind,s.h=a,b,kind,h;s.m=[(o,o.matrix_world.copy()) for o in s.o if o.parent is None];P_=[m@Vector(c) if o.type!='MESH' else m@Vector(c) for o,m in s.m for c in ([o.matrix_world.inverted()@o.matrix_world.translation] if o.type!='MESH' else o.bound_box)];q=[o.matrix_world@Vector(c) for o in s.o if o.type=='MESH' for c in o.bound_box];s.c=sum(q,Vector())/len(q);s.z=min(p.z for p in q);s.t=max(p.z for p in q)
    def at(s,t):
        u=seg(t,s.a,s.b);on=u>0 if s.kind!='off' else u<1
        for o in s.o:o.hide_render=not on
        if not on:return
        if s.kind=='drop':f=eo(u);k=.90+.10*f;A=T((0,0,s.h*(1-f)))@T((s.c.x,s.c.y,s.z))@Matrix.Diagonal((k,k,k,1))@T((-s.c.x,-s.c.y,-s.z))
        elif s.kind=='down':A=T((0,0,s.h*(1-eo(u))))
        elif s.kind=='grow':f=max(.02,back(u));A=T((s.c.x,s.c.y,s.z))@Matrix.Diagonal((f,f,f,1))@T((-s.c.x,-s.c.y,-s.z))
        elif s.kind=='wall':f=max(.02,back(u));A=T(s.c)@Matrix.Diagonal((f,f,f,1))@T(-s.c)
        elif s.kind=='roll':f=max(.02,io_(u));A=T((s.o0,0,0))@Matrix.Diagonal((f,1,1,1))@T((-s.o0,0,0))
        elif s.kind=='off':A=T((0,0,3.6*(u**2)))
        for o,m in s.m:o.matrix_world=A@m
        if s.kind=='off' and u>=1:
            for o in s.o:o.hide_render=True
def build():
    b=[mat('cmu%d'%i,c,rough=.96,nor='plastered_wall_04_n',ns=1.1,size=.7) for i,c in enumerate(('#a8a198','#9b948a','#b3aca2','#a39a8e'))];r=random.Random(3);jm=mat('jnt','#8b8479',rough=.98,nor='plastered_wall_04_n',ns=1,size=.5)
    for a in((-5,DX0,0,6),(DX1,5,0,6),(DX0,DX1,DZ,6)):box(jm,a[0],a[1],.012,.2,a[2],a[3],tag='W')
    for j in range(29):
        z=j*.205
        for i in range(-13,13):
            x0=i*.41+(j%2)*.205;x1=x0+.40
            for q0,q1 in(((x0,min(x1,DX0)),(max(x0,DX1),x1)) if z+.19<DZ+.1 else ((x0,x1),)):
                if q1-q0>.03:box(r.choice(b),q0,q1,-.002+r.uniform(-.003,.003),.05,z,z+.195,.004,'W')
    box(mat('lint','#b9b2a7',rough=.95,nor='plastered_wall_04_n',ns=1.1,size=.7),DX0-.2,DX1+.2,-.004,.05,DZ-.0,DZ+.2,.004,'W')
    box(mat('fraw','#96908a',rough=.95,nor='plastered_wall_04_n',ns=1.1,size=1.1),-14,14,-14,4,-.22,-.02,tag='F')
    hall=mat('hallw','#e9e4da',rough=.9);box(hall,-6,9,2.6,2.8,0,5,tag='x');box(hall,-6,-5.8,.2,2.8,0,5,tag='x')
    fm,V=wallmat()
    for a in((-5,DX0,0,6),(DX1,5,0,6),(DX0,DX1,DZ,6)):box(fm,a[0],a[1],-.030,-.026,a[2],a[3],tag='fin')
    fin=[o for o in bpy.data.objects if o.get('tag')=='fin']
    # تأسيس الكهرباء: خراطيم تنزل من السقف وعلبها
    cd=mat('cond','#e0762a',rough=.45);bx=mat('cbox','#26282b',rough=.55);C=[]
    for i,(x,z) in enumerate(((1.62,1.18),(-2.25,.34),(-1.02,.34),(.98,.34),(-.62,1.9))):
        o=cyl(cd,.0125,z,6,x,-.010,tag='c');q=box(bx,x-.043,x+.043,-.022,.0,z-.085,z,.003,'c');C.append((o,q,x,z,i))
    o=cyl(cd,.0125,-1.64,1.64,0,0,tag='c');o.matrix_world=T((-1.635+1.64-0.0,-.012,.30))@Matrix.Rotation(D(90),4,'Y');bpy.data.objects.remove(o,do_unlink=True)
    pl=mat('plate','#f7f6f2',rough=.25,coat=.3);sw=[]
    for x,z in((1.62,1.18),(-2.25,.34),(-1.02,.34),(.98,.34)):sw.append(box(pl,x-.043,x+.043,-.040,-.030,z-.085,z+.001,.003,'s'));sw.append(box(pl,x-.022,x+.022,-.045,-.040,z-.064,z-.020,.002,'s'))
    PK=planks()
    sk=mat('skirt','#f5f3ee',rough=.42);SK=[box(sk,-5,DX0-.03,-.046,-.030,0,.13,.003,'sk'),box(sk,DX1+.03,5,-.046,-.030,0,.13,.003,'sk')]
    I=[]
    lo,hi=P('door',0,0),None;d=lo
    for o in ITEMS['door']:
        if o.parent is None:o.matrix_world=T(((DX0+DX1)/2,-.03,0))@Matrix.Diagonal(((DX1-DX0+.05)/d.x,1,(DZ+.03)/d.z,1))@o.matrix_world
    bpy.context.view_layer.update();I.append(It('door',*ST['door'],'drop',2.4))
    a,b_=ST['light'];P('pend4',-1.05,-1.25,hang=3.2,s=1.1);cw=cyl(mat('cw','#1b1b1c',rough=.5),.006,3.15,7,-1.05,-1.25,tag='x');ITEMS['pend4'].append(cw);I.append(It('pend4',a,a+.055,'down',2.0));P('lamp2',1.20,-.62);I.append(It('lamp2',a+.035,a+.08,'drop',1.6))
    a,b_=ST['furn'];n=.024
    P('rug5',-.1,-1.75,0,s=1.2);q=It('rug5',a,a+.05,'roll');q.o0=max((o.matrix_world@Vector(c)).x for o in ITEMS['rug5'] if o.type=='MESH' for c in o.bound_box);I.append(q)
    P('sofa7',-.2,-.72,0,s=1.0);I.append(It('sofa7',a+n,a+n+.05))
    P('mirror',.12,-.075,z=1.36,s=1.0);I.append(It('mirror',a+2.4*n,a+2.4*n+.045,'wall'))
    P('coffee4',-.15,-1.75,0,s=.95);I.append(It('coffee4',a+3*n,a+3*n+.045))
    P('arm7',1.55,-1.85,-38);I.append(It('arm7',a+4*n,a+4*n+.045))
    P('side3',-1.50,-.70);I.append(It('side3',a+4.6*n,a+4.6*n+.04))
    P('plant2',-2.05,-.62,s=1.25);I.append(It('plant2',a+5.3*n,a+5.3*n+.045,'grow'))
    # عدة الشغل اللي تطلع قبل الأرضية
    P('toolch',-1.65,-1.05,18);I.append(It('toolch',.355,.41,'off'));st=[]
    cm=mat('cmu0')
    for rr in range(3):
        for i in range(3-rr):
            M=T((.62+i*.42+rr*.21,-.72,rr*.195-.02))
            for a_ in((-.2,.2,-.1,-.068,0,.19),(-.2,.2,.068,.1,0,.19),(-.2,-.17,-.068,.068,0,.19),(.17,.2,-.068,.068,0,.19),(-.016,.016,-.068,.068,0,.19)):q=box(cm,*a_,.003,'x');q.matrix_world=M@q.matrix_world;st.append(q)
    bpy.context.view_layer.update();I.append(It(st,.18,.235,'off'))
    for k,v in(('toolch',0),):
        pass
    lit('pend4',0);lit('lamp2',3.0,lo=.8,hi=.95)
    L=[bulb(-1.05,-1.25,2.06,0,'#ffc98a',.10),bulb(1.12,-.80,1.30,0,'#ffd2a0',.12)]
    return dict(V=V,fin=fin,C=C,sw=sw,PK=PK,SK=SK,I=I,L=L)
def state(B,t,S):
    a,b=ST['elec']
    for o,q,x,z,i in B['C']:
        u=eo(seg(t,a+i*.016,a+.05+i*.016));o.hide_render=u<=0;o.matrix_world=T((0,0,(1-u)*4.2));q.hide_render=u<.98
    e=lambda k:4.6-(4.6+4.9)*seg(t,*ST[k])
    B['V']['e1'].outputs[0].default_value=e('plas');B['V']['e2'].outputs[0].default_value=4.6-(4.6+7.4)*seg(t,*ST['pain'])
    for o in B['fin']:o.hide_render=t<=ST['plas'][0]
    for o in B['sw']:o.hide_render=t<.405
    a,b=ST['floor'];d=.042
    for o in B['PK']:
        s=a+o['k']*(b-a-d);u=seg(t,s,s+d);o.hide_render=u<=0
        if u<=0:continue
        f=u*u if 0 else eo(u);h=(1-f);x,y,r=o['b'];o.matrix_world=T((x,y,-.007+.55*h))@Matrix.Rotation(D(24*h*o['w']),4,'X')@Matrix.Rotation(D(16*h*o['w']),4,'Y')@RZ(r+20*h*o['w'])
    a,b=ST['skirt'];u=io_(seg(t,a,b))
    for o,x in zip(B['SK'],(DX0,5)):o.hide_render=u<=0;o.matrix_world=T((x,0,0))@Matrix.Diagonal((max(u,.01),1,1,1))@T((-x,0,0))
    for i in B['I']:i.at(t)
    on=io_(seg(t,.735,.765));B['L'][0].data.energy=30*on;B['L'][1].data.energy=16*on
    # الشمس تمشي ويا الوقت
    p=t;d=Vector((.86-.40*p,.60,-.42-.12*p));S['sun'].rotation_euler=d.to_track_quat('-Z','Y').to_euler();S['sun'].data.energy=2.7+.5*p
CAMS=dict(w=[(0,-.25,1.25,5.7),(.20,-.10,1.28,5.6),(.40,.20,1.22,5.5),(.58,.35,1.05,5.5),(.70,.35,1.22,5.5),(.95,.18,1.12,5.55),(1,.18,1.12,5.5)],
 t=[(0,-.75,1.22,3.45),(.17,-.55,1.26,3.35),(.225,.85,1.28,3.35),(.37,-.45,1.28,3.35),(.42,.20,1.05,3.35),(.57,.30,1.02,3.35),(.61,1.60,1.18,3.25),(.655,1.45,1.18,3.25),(.72,.20,1.35,3.35),(.82,-.20,1.28,3.75),(1,-.20,1.26,3.7)])
def camat(k,t):
    c=CAMS[k]
    for a,b in zip(c,c[1:]):
        if t<=b[0]:u=io_(seg(t,a[0],b[0]));return [p+(q-p)*u for p,q in zip(a[1:],b[1:])]
    return c[-1][1:]
if __name__=='__main__':
    v,W,HH,spp,out,N=sys.argv[1],*map(int,sys.argv[2:5]),sys.argv[5],int(sys.argv[6]);i0,i1,st_=map(int,sys.argv[7:10]);O=Z+'ziru/film/'+out+'/';os.makedirs(O,exist_ok=True)
    reset();s=setup(W,HH,spp);world('#f1f3f7',.95);S=dict(sun=sun(SUN,3.0,'#fff1dc',.7));gobo((.66,.60,-.48),size=(2.8,2.8),at=(-.2,0,1.75));area((-3,-6,4.5),(0,0,1.2),4,3,85,'#ffffff');B=build()
    cam(0,1.3,6,W,HH,dist=6.8,eye=2.15);k=s.camera
    s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=.05;s.cycles.adaptive_threshold=.02;s.cycles.diffuse_bounces=3;s.cycles.max_bounces=6;s.cycles.seed=7
    for i in range(i0,i1,st_):
        p=O+f'{v}{i:03d}.png'
        if os.path.exists(p):continue
        t0=time.time();t=i/(N-1);state(B,t,S);cx,cz,wd=camat(v,t);k.location.x=cx;k.data.lens=36*6.8/wd;k.data.shift_y=(cz-2.15)/wd;s.render.filepath=p;bpy.ops.render.render(write_still=True);print('F',i,round(time.time()-t0,1),flush=True)
