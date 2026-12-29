# حنفية كروم مجسمة للمغسلة بدل المقصوصة من الصورة. نفس حدود الموديل القديم
import bpy,bmesh,math,sys
from mathutils import Matrix as X,Vector as V
SRC,OUT=sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC)
o=bpy.data.objects['vanity'];me=o.data;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index==1],context='FACES');bm.to_mesh(me);bm.free();me.materials.pop(index=1)
ch=bpy.data.materials.new('chrome');ch.use_nodes=True;p=ch.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(.56,.57,.60,1);p.inputs['Metallic'].default_value=1;p.inputs['Roughness'].default_value=.10
P=[]
def tube(prof,m,n=28):
    """يلف مقطع (نصف قطر، ارتفاع) حوالين المحور"""
    b=bmesh.new();R=[[b.verts.new(m@V((r*math.cos(a),r*math.sin(a),z))) for a in [2*math.pi*i/n for i in range(n)]] for r,z in prof]
    for q,w in zip(R,R[1:]):
        for i in range(n):b.faces.new((q[i],q[(i+1)%n],w[(i+1)%n],w[i]))
    b.faces.new(R[-1]);b.faces.new(R[0][::-1]);add(b)
def add(b):
    bmesh.ops.recalc_face_normals(b,faces=b.faces);d=bpy.data.meshes.new('t');b.to_mesh(d);b.free();d.materials.append(ch);d.uv_layers.new(name=me.uv_layers[0].name);q=bpy.data.objects.new('t',d);bpy.context.collection.objects.link(q);P.append(q)
def bev(r,z0,z1,e=.0016):return [(r-e,z0),(r-.3*e,z0+.3*e),(r,z0+e),(r,z1-e),(r-.3*e,z1-.3*e),(r-e,z1)]
T=X.Translation;R=lambda d,a:X.Rotation(math.radians(d),4,a);B=T((.03,.145,.5655))
tube(bev(.0265,0,.006),B);tube(bev(.0225,.005,.108),B);tube(bev(.0205,.107,.111,.0004),B);tube(bev(.0228,.110,.147,.004),B)
S=B@T((0,-.008,.074))@R(82,'X');tube(bev(.0138,0,.118,.0026),S);tube(bev(.0112,0,.021,.0012),S@T((0,0,.1035))@R(98,'X')@T((0,0,.002)))
b=bmesh.new();bmesh.ops.create_cube(b,size=1);bmesh.ops.transform(b,matrix=B@T((0,-.012,.1475))@R(-24,'X')@T((0,-.034,.006))@X.Diagonal((.0185,.088,.0085,1)),verts=b.verts);bmesh.ops.bevel(b,geom=b.edges[:],offset=.0036,segments=4,profile=.5,affect='EDGES');add(b)
# ظل الفتحة بين المغسلة والكاونتر بدل ما يبين اللي ورا
dk=bpy.data.materials.new('gap');dk.use_nodes=True;k=dk.node_tree.nodes['Principled BSDF'];k.inputs['Base Color'].default_value=(.10,.055,.028,1);k.inputs['Roughness'].default_value=.8
b=bmesh.new();bmesh.ops.create_cube(b,size=1);bmesh.ops.transform(b,matrix=T((0,-.005,.504))@X.Diagonal((.775,.445,.014,1)),verts=b.verts);add(b);P[-1].data.materials[0]=dk
bpy.context.view_layer.update()
top=max(v.co.z for q in P for v in q.data.vertices);print('TOP',round(top,4),'FRONT',round(min(v.co.y for q in P for v in q.data.vertices),4))
for q in P:
    for v in q.data.vertices:
        if v.co.z>.6755:v.co.z=.6755+(v.co.z-.6755)*(.755-.6755)/(top-.6755)
for q in P:
    q.select_set(True);bpy.context.view_layer.objects.active=q
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
IM=o.matrix_world.inverted()
for q in P:q.data.transform(IM)
for q in P:q.parent=o.parent;q.matrix_world=o.matrix_world
o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
vs=[o.matrix_world@v.co for v in o.data.vertices];print('BOX',[round(min(v[i] for v in vs),3) for i in range(3)],[round(max(v[i] for v in vs),3) for i in range(3)],len(o.data.polygons),[m.name for m in o.data.materials])
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_image_format='WEBP',export_yup=True,export_apply=True,export_animations=False,export_extras=False)
