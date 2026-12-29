# شارع المحلات: كل محل بنايته من مهنته. نفس الشارع ونفس الشمس، والداخل من st.py
# python3 street.py 1000 1500 160 day,night s1 s2 ...
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import st;from st import *
NIGHT=False;F=-.42;X=3.055
lamp=lambda e:e if NIGHT else e*.12          # أضوية الواجهة: بالنهار مطفية تقريباً
def rr(x0,x1,z0,z1,r,n=8,low=True):
    o=[]
    for cx,cz,a,q in((x1-r,z0+r,-90,low),(x1-r,z1-r,0,1),(x0+r,z1-r,90,1),(x0+r,z0+r,180,low)):
        if q:o+=[(cx+r*math.cos(D(a+90*i/n)),cz+r*math.sin(D(a+90*i/n))) for i in range(n+1)]
        else:o.append((x1 if a==-90 else x0,z0))
    return o
circ=lambda cx,cz,r,n=48:[(cx+r*math.cos(2*math.pi*i/n),cz+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def wall(m,holes,y=F,th=.46,z1=11):return slab(m,rect(-X,X,-.1,z1),holes,th,T((0,y,0)),'w')
def plate(m,pts,y,th=.05,holes=()):return slab(m,pts,list(holes),th,T((0,y,0)),'w')
def ball(m,r,x,y,z,seg=20):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r);bmesh.ops.translate(bm,vec=(x,y,z),verts=bm.verts);me=bpy.data.meshes.new('s');bm.to_mesh(me);return link(me,m,'x',True)
def rod(m,r,a,b,seg=16):
    a,b=Vector(a),Vector(b);d=b-a;o=cyl(m,r,0,d.length,0,0,seg=seg);o.matrix_world=T(a)@d.to_track_quat('Z','Y').to_matrix().to_4x4();return o
plaster=lambda k,c,ns=.35,rough=.85,size=2.4:mat(k,c,rough=rough,nor='plastered_wall_04_n',ns=ns,size=size)
gloss=lambda k,c,rough=.16,coat=.6:mat(k,c,rough=rough,coat=coat)
def many(m,parts):
    """آلاف القطع بمجسم واحد: (وسط، نص المقاس، دوران حول x وحول z)"""
    V=[];P=[];C=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)];Q=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    for c,h,rx,rz in parts:
        M=T(c)@Matrix.Rotation(D(rz),4,'Y')@Matrix.Rotation(D(rx),4,'X');b=len(V);V+=[tuple(M@Vector((a[0]*h[0],a[1]*h[1],a[2]*h[2]))) for a in C];P+=[tuple(b+i for i in q) for q in Q]
    me=bpy.data.meshes.new('many');me.from_pydata(V,[],P);me.update();return link(me,m,'w')
def base():
    """الرصيف والجيران: نفس الشي للشارع كله، وبين كل بنايتين فاصل"""
    for i in range(-4,5):
        for j in range(5):box(mat('pav','#cfcac0',rough=.7,nor='plastered_wall_04_n',ns=.15),i*1.05-.52,i*1.05+.52,-.5-(j+1)*.62+.006,-.5-j*.62,-.1,-.004 if j else 0,.003,'x')
    box(mat('pj','#8c867b',rough=.9),-6,6,-6,-.4,-.12,-.012,tag='x');box(mat('sill','#d8d3c8',rough=.7),-3.0,3.0,-.52,.1,-.1,0,tag='x')
    for sx in(-1,1):box(mat('nb','#a39d92',rough=.9),*sorted((sx*3.145,sx*6)),F,.4,-.1,11,tag='x');box(mat('gap','#0c0b0a',rough=1),*sorted((sx*3.0,sx*3.2)),-.05,.1,-.1,11,tag='x')
def glaze(m=None,shape=None,door=.9,mid=True,top=True,cols=(-1.05,1.0),y=-.10,f=.075):
    """الزجاج وإطاره، بأي شكل فتحة"""
    m=m or steel();shape=shape or rect(-2.1,2.1,0,H);plate(m,shape,y,.12,[inset(shape,f)]);s=glassm('#fbf6ec',.96);plate(s,inset(shape,f*.5),y+.10,.006)
    zt=max(z for _,z in shape)
    if top:box(m,-2.08,2.08,y+.01,y+.09,2.78,2.86,.003,'x')
    for x in cols:box(m,x-.032,x+.032,y,y+.10,0,2.8 if top else zt-.12,.003,'x')
    if mid:box(m,cols[-1]-.13,cols[-1]-.105,y-.09,y-.06,.95,1.75,.006,'x')
def wash(x0=-1.7,x1=1.7,z=6.95,e=70,c='#ffe0b0',n=3,m=None,y=-1.05,fix=True):
    """كشافات فوق الاسم"""
    m=m or steel()
    for i in range(n):
        x=x0+(x1-x0)*i/(n-1) if n>1 else (x0+x1)/2
        if fix:rod(m,.014,(x,F,z+.34),(x,y+.15,z+.42));rod(m,.014,(x,y+.15,z+.42),(x,y,z+.28));o=cyl(m,.035,0,.2,0,0,r2=.09,tag='x');o.matrix_world=T((x,y,z+.30))@Matrix.Rotation(D(180-28),4,'X')
        if NIGHT:
            l=bpy.data.lights.new('w','SPOT');l.energy=e*9;l.color=lin(c)[:3];l.spot_size=D(96);l.spot_blend=.9;l.shadow_soft_size=.06;o=bpy.data.objects.new('w',l);bpy.context.scene.collection.objects.link(o);o.location=(x,y-.02,z+.05);o.rotation_euler=(Vector((x,F,4.9))-Vector((x,y,z+.05))).to_track_quat('-Z','Y').to_euler()
def awning(ca,cb,z0,z1,out,x=2.45,n=14,ribs=True):
    """مظلة قماش مقلّمة"""
    w=2*x/n;a,b=mat('awa',ca,rough=.9),mat('awb',cb,rough=.9)
    for i in range(n):
        x0=-x+i*w;me=bpy.data.meshes.new('aw');k=6;V=[];P=[]
        for j in range(k+1):
            t=j/k;V+=[(x0,F-out*t,z1-(z1-z0)*(t**1.15)),(x0+w,F-out*t,z1-(z1-z0)*(t**1.15))]
        V+=[(x0+w*q/6,F-out,z0-.16-.07*math.sin(math.pi*q/6)) for q in range(7)];P=[(2*j,2*j+1,2*j+3,2*j+2) for j in range(k)];P.append((2*k,2*k+1,*[2*k+2+q for q in range(6,-1,-1)]))
        me.from_pydata(V,[],P);me.update();link(me,a if i%2 else b,'w')
def leaves(n,where,seed=3,cols=('#3f6b2c','#5c8a3a','#2c5226','#7fa64a'),size=(.05,.11),bulge=.35):
    """نبات متسلّق: ورق حقيقي، كل ورقة باتجاه"""
    r=random.Random(seed);G=[([],[]) for _ in cols];c=0
    while c<n:
        x,z=r.uniform(-X,X),r.uniform(0,9.4);d=where(x,z)
        if r.random()>d:continue
        c+=1;s=r.uniform(*size);y=F-r.random()**1.6*bulge*(.4+d*.6);V,P=G[r.randrange(len(cols))];M=T((x,y,z))@Matrix.Rotation(r.uniform(-1.1,1.1),4,'Z')@Matrix.Rotation(r.uniform(-.2,1.2),4,'X')@Matrix.Rotation(r.uniform(-3.1,3.1),4,'Y');b=len(V)
        V+=[tuple(M@Vector(p)) for p in((0,0,0),(s*.42,-.012,s*.6),(0,.01,s*1.35),(-s*.42,-.012,s*.6))];P.append((b,b+1,b+2,b+3))
    for i,(V,P) in enumerate(G):
        me=bpy.data.meshes.new('lv');me.from_pydata(V,[],P);me.update();m=mat('lf%d'%i,cols[i],rough=.5)
        link(me,m,'w')
def cellimg():
    """لوح شمسي: خلايا وخطوط فضية"""
    p=Z+'ziru/r/pv.png'
    if not os.path.exists(p):
        from PIL import Image,ImageDraw
        im=Image.new('RGB',(600,1000),'#0a1a3a');d=ImageDraw.Draw(im);r=random.Random(2)
        for i in range(6):
            for j in range(10):
                x,y=i*100,j*100;v=r.randint(-5,7);d.rounded_rectangle((x+3,y+3,x+97,y+97),14,fill=(14+v,34+v,78+v*2))
                for q in range(1,4):d.line((x+q*25,y+3,x+q*25,y+97),fill=(120,134,160),width=1)
                for q in range(1,16):d.line((x+4,y+q*6.2,x+96,y+q*6.2),fill=(20+v,44+v,92+v),width=1)
        im.save(p)
    return p
def fimg(k,p,size,rough=.2,coat=.6):
    m=mat(k,'#ffffff',rough=rough,coat=coat);nt=m.node_tree;N=nt.nodes;L=nt.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');c=N.new('ShaderNodeTexCoord');q=N.new('ShaderNodeMapping');q.inputs['Scale'].default_value=(1/size[0],1/size[1],1);t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(p,check_existing=True);L.new(c.outputs['UV'],q.inputs[0]);L.new(q.outputs[0],t.inputs[0]);L.new(t.outputs[0],b.inputs['Base Color']);return m
free=lambda x,z,g=0:not(abs(x)<2.1+g and z<H+g) and not(abs(x)<2.2+g and 4.3-g<z<6.85+g)   # برّا الزجاج وبرّا اللوحة
R=lambda s:random.Random(s)

def b_s1():   # بيت الكاشي: قاشاني فيروزي كامل، وعقد بغدادي
    a=arch(0,0,4.1,H+.0);wall(pic('t1','glaze.webp',1.5,rough=.16,coat=.7),[a]);w=plaster('w1','#f3eee3',.2)
    plate(w,arch(0,0,4.42,H+.17),F-.05,.12,[a]);plate(w,rect(-2.28,2.28,4.28,6.82),F-.06,.07);plate(mat('bl','#16407f',rough=.2,coat=.6),rect(-2.18,2.18,4.38,6.72),F-.068,.02,[rect(-2.13,2.13,4.43,6.67)])
    box(w,-X,X,F-.14,0,7.62,7.80,.01,'w');box(w,-X,X,F-.08,0,7.50,7.62,.01,'w');glaze(shape=a,m=mat('fb','#14305c',rough=.35),cols=(-1.0,1.0));wash(m=brass())
def b_s2():   # أصباغ النخبة: كارت ألوان بحجم بناية
    wall(plaster('w2','#c8512c',.3),[rect(-2.1,2.1,0,H)]);r=R(7);C=['#f2c14e','#e98a3a','#d9482b','#a92f3f','#6d2e5b','#3b4a8c','#2f7fa8','#4fa59a','#86ad5b','#cdb75a','#efe3c8','#8b5a3c']
    for sx in(-1,1):
        for i in range(12):box(gloss('sw%d'%i,C[i],.45,.1),*sorted((sx*2.40,sx*3.0)),F-.10-.05*((i*5+(sx>0)*2)%3),F+.02,.06+i*.6,.06+i*.6+.565,.012,'w')
    for i in range(10):box(gloss('sw%d'%((i*7+3)%12),C[(i*7+3)%12],.45,.1),-3.0+i*.6+.017,-3.0+i*.6+.583,F-.08-.06*(i%3),F+.02,7.28,8.34,.012,'w')
    glaze(m=mat('fw','#f4efe6',rough=.4));wash(m=mat('fw2','#f4efe6',rough=.4))
def b_s3():   # الكهرباء الحديثة: معدن أسود، والاسم محاط بلمبات
    wall(mat('bk','#141416',rough=.55),[rect(-2.1,2.1,0,H)]);rb=mat('rb','#1c1c1f',rough=.42,metal=.55)
    many(rb,[((x,F-.03,(z0+z1)/2),(.035,.035,(z1-z0)/2),0,0) for i in range(44) for x in[-X+.07+i*.1407] for z0,z1 in([(0,11)] if abs(x)>2.42 else [(7.1,11)])])
    plate(mat('pn3','#0f0f11',rough=.3,coat=.3),rect(-2.4,2.4,4.05,7.05),F-.07,.08);b=mat('blb','#ffcf87',emit=26 if NIGHT else 7);s=mat('sk','#b98a3e',rough=.3,metal=1)
    P=[(-2.2+i*.314,q) for i in range(15) for q in(4.22,6.88)]+[(q,4.22+i*.2955) for i in range(1,9) for q in(-2.2,2.2)]
    for x,z in P:rod(s,.034,(x,F-.07,z),(x,F-.13,z));ball(b,.058,x,F-.175,z)
    if NIGHT:area((0,F-.9,5.5),(0,F,5.5),4,2.2,26,'#ffc98a')
    glaze()
def b_s4():   # مؤسسة الإعمار: طابوق وصب وجسر حديد
    wall(mat('br4',tex='brick_wall_006_d',nor='brick_wall_006_n',ns=1.1,rough=.85,size=2.1),[rect(-2.1,2.1,0,H)]);c=plaster('cn4','#b9b4aa',.8,.8,3);i=mat('ib','#b8371f',rough=.5)
    for sx in(-1,1):box(c,*sorted((sx*2.1,sx*2.62)),F-.10,.0,0,3.92,.012,'w')
    for z0,z1,y in((3.90,3.96,F-.32),(4.30,4.36,F-.32),(3.95,4.31,F-.14)):box(i,-X,X,y,F,z0,z1,.004,'w')
    for x in(-2.8,-2.36,2.36,2.8):
        for z in(4.05,4.21):ball(i,.03,x,F-.145,z,10)
    plate(c,rect(-2.3,2.3,4.52,6.85),F-.12,.14)
    for x in(-2.05,2.05):
        for z in(4.75,6.62):o=cyl(mat('th','#5f5b54',rough=.9),.035,0,.02,0,0);o.matrix_world=T((x,F-.122,z))@Matrix.Rotation(D(90),4,'X')
    for k in range(3):box(mat('cj','#8f8a80',rough=.9),-2.3,2.3,F-.1215,F-.1,4.52+.777*k-.003 if k else 4.52,4.52+.777*k+.003 if k else 4.521,tag='w')
    box(c,-X,X,F-.10,0,7.62,8.05,.012,'w');rb=mat('reb','#6b4b38',rough=.7,metal=.4)
    for q in range(12):x=-2.86+q*.52;rod(rb,.022,(x,F+.1,8.0),(x+.01*(q%3-1),F+.1,8.55+.12*(q%2)))
    glaze(m=mat('ibf','#26282b',rough=.4,metal=.5));wash(e=60)
def b_s5():   # صحيات الأمل: كاشي أصابع لمّاع، وزوايا مدوّرة
    h=rr(-2.1,2.1,0,H,.75,low=False);wall(gloss('w5','#3f8d9b'),[h]);r=R(5);ks=[gloss('kt%d'%i,c,.10,.9) for i,c in enumerate(('#6fb6c1','#5aa6b3','#82c3cc','#4b99a8'))]
    in_=lambda x,z:(abs(x)<2.2 and z<H+.1)
    for i in range(52):
        x=-X+.0588+i*.1175
        for j in range(12):
            z0=j*.78+(.39 if i%2 else 0)-.4;z1=z0+.755
            if in_(x,z0+.1) or in_(x,z1):
                if z1>H+.1 and abs(x)<2.2:z0=max(z0,H+.12)
                else:continue
            if abs(x)<2.32 and z1>4.35 and z0<6.8:continue
            if z1-z0<.1 or z1<0:continue
            cyl(ks[r.randrange(4)],.055,max(z0,0),z1,x,F,seg=14,tag='w')
    ch=mat('chr','#e8ecee',rough=.12,metal=1);plate(gloss('p5','#fbfcfb',.12),rr(-2.34,2.34,4.3,6.86,.42),F-.10,.12);plate(ch,rr(-2.40,2.40,4.24,6.92,.48),F-.07,.08,[rr(-2.33,2.33,4.31,6.85,.41)]);plate(ch,rr(-2.24,2.24,0,H+.14,.86,low=False),F-.08,.12,[h]);glaze(shape=h,m=ch);wash(m=ch,c='#eaf6ff')
def b_s6():   # ورشة الأرز: أضلاع خشب، كل ضلع بعمق
    wall(mat('dk6','#2a1a10',rough=.8),[rect(-2.1,2.1,0,H)]);r=R(6);W3=[mat('cd%d'%i,tex='american_walnut_veneer_d',tint=c,rough=.5,size=1.4) for i,c in enumerate(('#e39a58','#c97f42','#f0ad6c'))]
    for i in range(56):
        x=-X+.055+i*.109;d=.10+.16*(.5+.5*math.sin(i*.42))+r.uniform(0,.03);m=W3[r.randrange(3)]
        for z0,z1 in([(0,11)] if abs(x)>2.3 else [(H+.02,4.25),(6.92,11)]):box(m,x-.032,x+.032,F-d,F,z0,z1,.004,'w')
    q=mat('cs',tex='american_walnut_veneer_d',tint='#8a4c25',rough=.42,size=2.2)
    for k in range(6):box(q,-2.3,2.3,F-.10,F,4.27+k*.44,4.27+k*.44+.432,.005,'w')
    glaze(m=mat('fw6','#1a120c',rough=.5));wash(m=brass())
def b_s7():   # ألمنيوم الشروق: واجهة زجاج وألمنيوم
    wall(mat('dk7','#20262b',rough=.6),[rect(-2.1,2.1,0,H)]);r=R(9);al=mat('al7','#cfd3d6',rough=.28,metal=.9);xs=[-X,-2.14,-.72,.72,2.14,X];zs=[0,1.32,2.64,H+.02,4.22,6.92,7.95,9.0]
    for i in range(5):
        for j in range(7):
            if 0<i<4 and (j<3 or j==4 or j==3):continue
            m=mat('gs%d'%(j%3+i%2*3),['#5f7f8d','#7694a0','#4b6977','#86a1ab','#56727f','#6b8996'][j%3+i%2*3],rough=.03,metal=.75);o=box(m,-.5,.5,0,.02,-.5,.5,tag='w');o.matrix_world=T(((xs[i]+xs[i+1])/2,F-.02,(zs[j]+zs[j+1])/2))@Matrix.Rotation(D(r.uniform(-1.4,1.4)),4,'Z')@Matrix.Rotation(D(r.uniform(-2.2,1.2)),4,'X')@Matrix.Diagonal((xs[i+1]-xs[i],1,zs[j+1]-zs[j],1))
    for x in xs:
        for a,b in([(0,11)] if abs(x)>2 else [(6.9,11)]):box(al,x-.035,x+.035,F-.13,F,a,b,.004,'w')
    for z in zs[1:]:
        if z in(1.32,2.64):[box(al,*sorted((sx*2.14,sx*X)),F-.11,F,z-.03,z+.03,.004,'w') for sx in(-1,1)]
        else:box(al,-X,X,F-.11,F,z-.03,z+.03,.004,'w')
    for k in range(3):box(mat('ac7','#dfe2e4',rough=.36,metal=.55),-2.14+k*1.427+.004,-2.14+(k+1)*1.427-.004,F-.12,F-.02,4.26,6.88,.006,'w')
    glaze(m=al);wash(m=al,c='#f1f6ff')
def b_s8():   # مرمر الجبل: ألواح مرمر أخضر متقابلة ولوحة براص
    g=pic('mg','marble_green.webp',1.9,rough=.08,coat=.7);wall(mat('dk8','#0b1512',rough=.4),[rect(-2.1,2.1,0,H)]);b=mat('brs','#c99a4a',rough=.26,metal=1)
    for i,(x0,x1) in enumerate(((-X,-2.14),(2.14,X),)):
        for j in range(6):box(g,x0+.006,x1-.006,F-.06,F,j*1.62+.006,j*1.62+1.614,.004,'w')
    for i in range(4):
        for j,(z0,z1) in enumerate(((H+.05,4.28),(6.9,8.1),(8.1,9.6))):box(g,-2.14+i*1.07+.004,-2.14+(i+1)*1.07-.004,F-.06,F,z0+.004,z1-.004,.004,'w')
    plate(b,rect(-2.2,2.2,4.30,6.88),F-.12,.14);plate(mat('brd','#8c6629',rough=.35,metal=1),rect(-2.10,2.10,4.40,6.78),F-.126,.01,[rect(-2.085,2.085,4.415,6.765)])
    plate(b,rect(-2.22,2.22,0,H+.08),F-.10,.14,[rect(-2.1,2.1,0,H)]);glaze(m=b);wash(m=b)
def b_s9():   # معرض البيت: جص دافي، ثلاث شبابيك مقوسة، ومظلة
    A=[arch(x,0 if i==1 else .55,1.22,3.55 if i==1 else 3.0,kind='r') for i,x in enumerate((-1.42,0,1.42))];p=plaster('w9','#efe4cf',.5);wall(p,A);t=plaster('t9','#fbf5e8',.15)
    for i,a in enumerate(A):
        x=(-1.42,0,1.42)[i];plate(t,arch(x,0 if i==1 else .47,1.42,3.65 if i==1 else 3.18,kind='r'),F-.05,.09,[a]);glaze(shape=a,m=mat('g9','#1e4435',rough=.4),cols=(x,) if i!=1 else (),mid=False,top=False)
        if i!=1:box(t,x-.78,x+.78,F-.16,F,.43,.55,.012,'w');box(mat('px','#8a5a34',rough=.7),x-.62,x+.62,F-.34,F-.08,.20,.45,.01,'w')
    leaves(900,lambda x,z:1 if .40<z<.68 and .85<abs(x)<2.0 else 0,5,size=(.05,.10),bulge=.30)
    awning('#1e4b39','#f6efdf',3.62,4.22,.85,x=2.55,n=17);box(t,-X,X,F-.16,0,7.35,7.62,.015,'w');box(t,-X,X,F-.09,0,7.22,7.35,.015,'w')
    for x in(-2.62,2.62):P=rod(brass(),.02,(x,F,5.55),(x,F-.22,5.55));ball(mat('gb9','#fff0d2',emit=9 if NIGHT else .6),.13,x,F-.24,5.42)
    wash(m=brass())
def b_s10():   # حدائق دجلة: الجدار نفسه حديقة
    wall(mat('sg','#2a3a22',rough=.95),[rect(-2.1,2.1,0,H)]);wd=mat('wd10',tex='american_walnut_veneer_d',tint='#d49a62',rough=.55,size=1.7)
    leaves(26000,lambda x,z:(1 if free(x,z,.02) else 0)*(.55+.45*math.sin(x*2.1+1)*math.sin(z*1.7)+.15),4,size=(.06,.13),bulge=.42)
    leaves(1500,lambda x,z:1 if (z<.95 and abs(x)>2.05) else 0,9,cols=('#c9557a','#e7b23c','#f2ece0','#d6452f'),size=(.03,.055),bulge=.55)
    for k in range(5):box(wd,-2.3,2.3,F-.24,F-.18,4.32+k*.505,4.32+k*.505+.495,.006,'w')
    for x in(-1.6,1.6):box(wd,x-.06,x+.06,F-.18,F,4.3,6.85,.004,'w')
    plate(wd,rect(-2.3,2.3,0,H+.2),F-.16,.2,[rect(-2.1,2.1,0,H)]);glaze(m=mat('fg10','#22301c',rough=.5));wash(z=7.0,y=-1.25)
def b_s11():   # نسمة للتبريد: ريش أبيض ومراوح
    wall(mat('dk11','#a9c4d2',rough=.6),[rect(-2.1,2.1,0,H)]);w=mat('lv','#f7f9fa',rough=.35);L_=[]
    for j in range(62):
        z=.08+j*.148
        if z<H+.1:L_+=[((sx*2.61,F-.09,z),(.425,.085,.012),32,0) for sx in(-1,1)]
        elif 4.18<z<6.98:L_+=[((sx*2.72,F-.09,z),(.31,.085,.012),32,0) for sx in(-1,1)]
        elif z<7.05 or z>8.95:L_.append(((0,F-.09,z),(X-.02,.085,.012),32,0))
    many(w,L_);plate(mat('p11','#e4f1f7',rough=.3,coat=.3),rr(-2.36,2.36,4.22,6.94,.12),F-.14,.16);k=mat('fnb','#dfe7eb',rough=.4);d=mat('fnd','#39505e',rough=.6)
    plate(w,rect(-X,X,7.02,8.98),F-.12,.05,[circ(x,8.0,.82) for x in(-2.0,0,2.0)])
    for q,x in enumerate((-2.0,0,2.0)):
        plate(d,circ(x,8.0,.86),F-.02,.02)
        for i in range(5):
            M=T((x,F-.07,8.0))@Matrix.Rotation(D(72*i+q*20),4,'Y')@T((0,0,.42))@Matrix.Rotation(D(24),4,'Z');o=box(k,-.17,.17,-.008,.008,-.34,.34,.006,'w');o.matrix_world=M
        o=cyl(k,.14,0,.08,0,0);o.matrix_world=T((x,F-.06,8.0))@Matrix.Rotation(D(90),4,'X')
        for rr_ in(.22,.36,.50,.64,.78):plate(w,circ(x,8.0,rr_),F-.15,.012,[circ(x,8.0,rr_-.014)])
        for a in range(0,180,45):o=box(w,-.82,.82,-.006,.006,-.007,.007,tag='w');o.matrix_world=T((x,F-.146,8.0))@Matrix.Rotation(D(a),4,'Y')
    for sx in(-1,1):box(w,*sorted((sx*2.13,sx*2.17)),F-.17,F,0,H+.1,.004,'w')
    glaze(m=mat('f11','#f2f5f6',rough=.35));wash(m=mat('f11b','#f2f5f6',rough=.35),c='#e6f3ff')
def b_s12():   # محمصة: كاشي بني لمّاع ومظلة نحاس
    r=R(12);wall(mat('dk12','#1f120b',rough=.6),[rect(-2.1,2.1,0,H)]);G=[[] for _ in range(4)];s=.151
    for i in range(41):
        for j in range(62):
            x=-X+.0755+i*s*.9985;z=.0755+j*s
            if abs(x)<2.12 and z<H+.02 or abs(x)<2.33 and 4.2<z<6.95:continue
            G[r.randrange(4)].append(((x,F-.02,z),(.072,.02,.072),r.uniform(-1.6,1.6),0))
    for i,g in enumerate(G):many(gloss('cf%d'%i,('#5b2f1c','#6b3a22','#4a2516','#7a452a')[i],.09,.9),g)
    c=mat('cop','#c4703f',rough=.28,metal=1);o=[]
    for i in range(35):o.append(((-2.38+i*.14,F-.42,4.06),(.066,.44,.02),-9,0))
    many(c,o);box(c,-2.46,2.46,F-.87,F-.84,3.86,4.05,.004,'w')
    b=mat('p12','#17120f',rough=.35,coat=.4);plate(b,rect(-2.28,2.28,4.32,6.88),F-.09,.1)
    for z in(4.42,6.78):box(brass(),-2.18,2.18,F-.105,F-.08,z-.012,z+.012,.003,'w')
    for x in(-2.68,2.68):rod(brass(),.018,(x,F,3.05),(x,F-.2,3.05));ball(mat('gb12','#ffe2b0',emit=10 if NIGHT else .8),.11,x,F-.2,2.9)
    glaze(m=mat('f12','#17120f',rough=.4));wash(m=brass())
def b_s13():   # واجهات بغداد: إطارات متداخلة بلون واحد
    m=mat('red','#d2281f',rough=.32,coat=.35);n=6
    for i in range(n):
        o=rect(-(X-i*.15),X-i*.15,-.1,11 if i==0 else 8.62-(i-1)*.27);h=rect(-(X-(i+1)*.15),X-(i+1)*.15,-.1,8.62-i*.27);plate(m,o,-1.42+i*.19,.2,[inset(h,0)])
    wall(m,[rect(-2.1,2.1,0,H)],y=F+.12);glaze(m=mat('f13','#f5f1ea',rough=.35));e=mat('nl','#fff1df',emit=lamp(22))
    box(e,-2.1,2.1,-1.42+(n-1)*.19+.16,-1.42+(n-1)*.19+.19,7.22,7.25,tag='x')
    if NIGHT:area((0,-1.0,7.1),(0,-.3,4.6),3.8,.3,60,'#ffe8cf')
def b_s14():   # مكتبي: خرسانة محزّزة وشبكة سودة رفيعة
    c=plaster('w14','#c9c3b8',.6,.8,3);wall(plaster('w14d','#a8a298',.6,.9,3),[rect(-2.1,2.1,0,H)])
    for i in range(37):
        x=-X+.0826+i*.1652
        for z0,z1 in([(0,11)] if abs(x)>2.36 else [(7.0,11)]):cyl(c,.074,z0,z1,x,F+.01,seg=18,tag='w')
    plate(c,rect(-2.36,2.36,H+.02,6.98),F-.09,.1);box(c,-2.42,2.42,F-.22,F,H+.02,H+.17,.01,'w');glaze(cols=(-1.4,-.7,0,.7,1.4),top=False,mid=False)
    for z in(.72,1.44,2.16,2.88,3.45):box(steel(),-2.08,2.08,-.095,-.02,z-.014,z+.014,tag='x')
    wash(c='#fff0d8')
def b_s15():   # ركن الصالون: حراشف وردية وعقد مدوّر
    a=arch(0,0,4.1,H,kind='r');wall(plaster('w15','#d98f86',.2),[a]);r=R(15);S=[gloss('sc%d'%i,c,.2,.7) for i,c in enumerate(('#efb3a8','#e8a196','#f4c3b8','#df9488'))];q=.24
    for j in range(46):
        for i in range(28):
            x=-X+i*q*.96+(q*.48 if j%2 else 0);z=9.6-j*.205
            if abs(x)<2.3 and 4.16<z<6.86 or z<.05 or abs(x)>X-.14:continue
            if z<2.02 and abs(x)<2.18 or z>=1.9 and math.hypot(x,z-(H-2.05))<2.2 :continue
            o=cyl(S[r.randrange(4)],q*.5,0,.02,0,0,seg=26,tag='w');o.matrix_world=T((x,F-.012,z))@Matrix.Rotation(D(90+4.5),4,'X')
    for sx in(-1,1):box(plaster('w15','#d98f86',.2),*sorted((sx*2.93,sx*X)),F-.05,F+.02,0,11,.004,'w')
    t=gloss('p15','#fbece5',.3,.3);plate(t,rr(-2.28,2.28,4.26,6.86,1.29),F-.10,.12);b=brass();plate(b,rr(-2.34,2.34,4.20,6.92,1.35),F-.07,.08,[rr(-2.27,2.27,4.27,6.85,1.28)]);plate(b,arch(0,0,4.32,H+.11,kind='r'),F-.09,.13,[a]);glaze(shape=a,m=b,cols=(-1.0,1.0));wash(m=b,c='#ffe3d3')
def b_s16():   # عين الأمان: طابوق أسود وخطوط ضوء
    wall(mat('br16',tex='brick_wall_10_d',nor='brick_wall_10_n',ns=1,rough=.6,size=2.2,tint='#9a9aa2'),[rect(-2.1,2.1,0,H)]);e=mat('led','#dfeeff',emit=lamp(34) if NIGHT else 5);s=mat('p16','#121316',rough=.35,metal=.3)
    plate(s,rect(-2.36,2.36,4.14,6.98),F-.10,.12);plate(e,rect(-2.27,2.27,4.23,6.89),F-.108,.01,[rect(-2.245,2.245,4.255,6.865)])
    for sx in(-1,1):box(s,*sorted((sx*2.56,sx*2.74)),F-.06,F,0,11,.004,'w');box(e,*sorted((sx*2.635,sx*2.665)),F-.068,F-.05,.15,8.9,tag='w')
    if NIGHT:
        for sx in(-1,1):area((sx*2.65,F-.5,4.4),(sx*2.65,F,4.4),.1,8,26,'#cfe4ff')
        area((0,F-1.0,5.5),(0,F,5.5),4,2,18,'#dcebff')
    P=lambda x:put('cctv',x,F-.05,z=7.35,tag='c%f'%x);P(-1.5);P(1.5);glaze()
def b_s17():   # شمس بغداد: البناية مغلّفة ألواح شمسية
    wall(mat('dk17','#1a1f27',rough=.7),[rect(-2.1,2.1,0,H)]);al=mat('al17','#dfe3e6',rough=.3,metal=.85);pv=fimg('pv',cellimg(),(.97,1.62));r=R(17)
    def pan(x,z,w,h):
        M=T((x,F-.13,z))@Matrix.Rotation(D(-7),4,'X');o=box(pv,-w/2+.012,w/2-.012,0,.03,-h/2+.012,h/2-.012,tag='w');uv=o.data.uv_layers.active
        for p in o.data.polygons:
            for l in p.loop_indices:v=o.data.vertices[o.data.loops[l].vertex_index].co;uv.data[l].uv=((v.x+w/2)*.97/w,(v.z+h/2)*1.62/h*round(h/1.62*1) if h>1.2 else (v.z+h/2)*1.62/1.62)
        o.matrix_world=M
        for a,b,c,d in((-w/2,w/2,-h/2,-h/2+.026),(-w/2,w/2,h/2-.026,h/2),(-w/2,-w/2+.026,-h/2,h/2),(w/2-.026,w/2,-h/2,h/2)):q=box(al,a+.002,b-.002,-.012,.035,c+.002,d-.002,tag='w');q.matrix_world=M
    for sx in(-1,1):
        for j in range(4):pan(sx*2.60,.86+j*1.72,.86,1.62)
    for i in range(6):pan(-2.53+i*1.012,7.92,.97,1.62)
    plate(mat('p17','#f3f4f3',rough=.35),rr(-2.1,2.1,4.24,6.90,.06),F-.13,.15);glaze(m=al);wash(m=al)
def b_s18():   # بيت الأجهزة: البناية ثلاجة كبيرة
    e=gloss('en','#f3f0e8',.12,.9);ch=mat('ch18','#e6eaec',rough=.12,metal=1);wall(mat('dk18','#3a3b3d',rough=.6),[rr(-2.1,2.1,0,H,.4,low=False)])
    h=rr(-2.1,2.1,0,H,.4,low=False);plate(e,rr(-X+.02,X-.02,.02,7.06,.55),F-.26,.24,[rr(-2.1,2.1,.021,H,.4,low=False)]);plate(e,rr(-X+.02,X-.02,7.14,10.5,.55),F-.26,.24)
    for o in bpy.data.objects:
        if o.data and o.name.startswith('en'):b=o.modifiers.new('b','BEVEL');b.width=.07;b.segments=5;b.limit_method='ANGLE'
    for z0,z1 in((4.45,6.65),(7.45,8.6)):
        rod(ch,.055,(-2.66,F-.42,z0),(-2.66,F-.42,z1));[rod(ch,.045,(-2.66,F-.26,z),(-2.66,F-.42,z)) for z in(z0+.12,z1-.12)]
    plate(ch,rr(-2.2,2.2,0,H+.10,.5,low=False),F-.29,.1,[h]);glaze(shape=h,m=ch);box(ch,-X+.02,X-.02,F-.20,F,7.05,7.15,tag='w');wash(m=ch,y=-1.25,c='#fff0d8')
def b_s19():   # غرفة الصغار: مكعبات ونص دوائر
    a=arch(0,0,4.1,H,kind='r');wall(plaster('w19','#2b6cab',.25),[a]);C=['#f4c22b','#e4452f','#3a9a5b','#f2ede2','#f08a3c'];r=R(19);z=0;i=0
    for sx in(-1,1):
        z=0;i=0 if sx<0 else 2
        while z<9.2:
            h=(.62,.42,.62,.84)[i%4];o=box(gloss('kb%d'%(i%5),C[i%5],.4,.3),-.33,.33,-.33,.0,0,h-.012,.05,'w');o.matrix_world=T((sx*2.68+r.uniform(-.03,.03),F+.06,z))@Matrix.Rotation(D(r.uniform(-4,4)),4,'Z');z+=h;i+=1
    plate(gloss('ky','#f4c22b',.4,.3),arch(0,0,4.5,H+.2,kind='r'),F-.10,.12,[a])
    for x,c,rad in((-1.45,'#e4452f',.7),(0,'#f4c22b',.7),(1.45,'#3a9a5b',.7)):plate(gloss('hc'+c,c,.4,.3),[(x-rad,7.35)]+[(x-rad*math.cos(math.pi*q/30),7.35+rad*math.sin(math.pi*q/30)) for q in range(1,30)]+[(x+rad,7.35)],F-.16,.18);plate(gloss('hw','#f2ede2',.4,.3),[(x-rad*.45,7.35)]+[(x-rad*.45*math.cos(math.pi*q/20),7.35+rad*.45*math.sin(math.pi*q/20)) for q in range(1,20)]+[(x+rad*.45,7.35)],F-.20,.06)
    box(gloss('hw','#f2ede2'),-2.25,2.25,F-.22,F,7.20,7.35,.02,'w');glaze(shape=a,m=mat('f19','#f2ede2',rough=.35),cols=(-1.0,1.0));wash(m=mat('f19b','#f2ede2',rough=.35))
def b_s20():   # حديد للرياضة: صاج مموّج ولوحة صفرة
    wall(mat('dk20','#141517',rough=.7),[rect(-2.1,2.1,0,H)]);s=mat('cg','#3a3d42',rough=.38,metal=.7);y=mat('yl','#ffc400',rough=.4,coat=.2);o=[]
    for j in range(76):
        z=.06+j*.119
        for sx in(-1,1):
            if z<7.0:rod(s,.056,(sx*2.44,F-.01,z),(sx*X,F-.01,z),12)
        if z>=7.0:rod(s,.056,(-X,F-.01,z),(X,F-.01,z),12)
    plate(y,rect(-2.44,2.44,H+.06,6.98),F-.12,.14)
    for sx in(-1,1):box(y,*sorted((sx*2.12,sx*2.44)),F-.12,F,0,H+.06,.006,'w')
    b=mat('bt','#141517',rough=.5,metal=.6)
    for x in(-2.28,2.28):
        for z in(4.2,6.8,.3,1.6,2.9):o=cyl(b,.05,0,.03,0,0,seg=6);o.matrix_world=T((x,F-.12,z))@Matrix.Rotation(D(90),4,'X')
    glaze(m=mat('f20','#141517',rough=.45));wash()
SH={'s1':'palm','s2':'diag','s3':'none','s4':'diag','s5':'none','s6':'palm2','s7':'none','s8':'none','s9':'palm','s10':'none','s11':'diag2','s12':'palm2','s13':'none','s14':'diag','s15':'palm','s16':'none','s17':'none','s18':'diag2','s19':'none','s20':'diag2','new':'diag'}
def shade(k):
    d=Vector((.62,.80,-.62)).normalized();v=SH.get(k,'diag')
    if v in('diag','diag2'):
        a,off=(43,(-7.0,-8.3,11.75)) if v=='diag' else (-38,(-4.2,-8.3,16.6))
        q=box(mat('blk','#000000'),-24,24,-.05,.05,-30,0,tag='x');q.matrix_world=T(off)@Matrix.Rotation(D(a),4,'Y')@q.matrix_world if v=='diag' else T((-8.0,-8.3,15.4))@Matrix.Rotation(D(-28),4,'Y')@T((0,0,30))@q.matrix_world;q.visible_camera=False;q.visible_glossy=False
    elif v.startswith('palm'):
        P=Vector((1.5,F,7.6) if v=='palm' else (-1.7,F,7.9))-d*5.2;b=set(bpy.data.objects);palm(*P,seed=3 if v=='palm' else 8,n=12)
        for o in set(bpy.data.objects)-b:o.visible_camera=False;o.visible_glossy=False
def go2(k,w,h,spp,p,night):
    global NIGHT
    NIGHT=night;t0=time.time();reset();s=setup(w,h,spp);wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;b=next(n for n in wd.node_tree.nodes if n.type=='BACKGROUND');b.inputs[0].default_value=lin('#2b4a86' if night else '#e4ebf3');b.inputs[1].default_value=.34 if night else .36
    if k=='new':facade();wash(m=brass(),y=-1.1)
    else:base();globals()['b_'+k]()
    shop(k)
    if not night:sun((.62,.80,-.62),5.6,'#fff0d8',.9);shade(k)
    else:area((-5,-9,9),(0,0,4),6,6,150,'#6f93d8')
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);s.collection.objects.link(co);s.camera=co
    vw=6.2;dist=13.0;c.sensor_width=36;c.sensor_fit='HORIZONTAL';c.lens=36*dist/vw;vh=vw*h/w;co.location=(0,-.5-dist,1.75);co.rotation_euler=(D(90),0,0);c.shift_y=(-.36+vh/2-1.75)/vw
    s.view_settings.look='AgX - Medium High Contrast' if night else 'AgX - Punchy';s.view_settings.exposure=.42 if night else .60;s.render.filepath=p;bpy.ops.render.render(write_still=True);print('DONE',k,'n' if night else 'd',round(time.time()-t0),flush=True)
if __name__=='__main__':
    w,h,spp=map(int,sys.argv[1:4]);O=Z+'ziru/r/st/';os.makedirs(O,exist_ok=True)
    for k in sys.argv[5:]:
        for v in sys.argv[4].split(','):
            try:go2(k,w,h,spp,O+k+('-n' if v=='night' else '')+'.png',v=='night')
            except Exception:import traceback;traceback.print_exc();print('ERR',k,v,flush=True)
