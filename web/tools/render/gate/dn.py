# تنظيف حبيبات الضوه المخبوز: الصورة تنعرض على لوح مضيء وتنصوّر بمنظّف Cycles نفسه
import bpy,sys,numpy as np,glob,os
d=sys.argv[1]
for f in (sys.argv[2:] or [os.path.basename(x)[:-4] for x in sorted(glob.glob(d+'/*.npy')) if not x.endswith('_d.npy')]):
    a=np.load(f'{d}/{f}.npy').astype(np.float32);H,W=a.shape[:2]
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.resolution_x=W;s.render.resolution_y=H;s.render.engine='CYCLES';c=s.cycles;c.samples=1;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB';c.pixel_filter_type='BOX';c.filter_width=.01
    im=bpy.data.images.new('A',W,H,float_buffer=True,alpha=False);im.colorspace_settings.name='Linear Rec.709';b=np.ones((H,W,4),np.float32);b[...,:3]=a[::-1];im.pixels.foreach_set(b.ravel());im.update();im.pack()
    bpy.ops.mesh.primitive_plane_add(size=1);o=bpy.context.object;o.scale=(W/H if W<H else 1,1 if W<H else H/W,1);m=bpy.data.materials.new('e');m.use_nodes=True;N=m.node_tree.nodes;N.clear();t=N.new('ShaderNodeTexImage');t.image=im;t.interpolation='Closest';e=N.new('ShaderNodeEmission');u=N.new('ShaderNodeOutputMaterial');L=m.node_tree.links;L.new(t.outputs[0],e.inputs[0]);L.new(e.outputs[0],u.inputs[0]);o.data.materials.append(m)
    k=bpy.data.cameras.new('c');k.type='ORTHO';k.ortho_scale=1;q=bpy.data.objects.new('c',k);s.collection.objects.link(q);s.camera=q;q.location=(0,0,2)
    s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='32';p=os.path.abspath(f'_dn_{os.getpid()}.exr');s.render.filepath=p;bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(p);x=np.empty(W*H*4,np.float32);r.pixels.foreach_get(x);x=x.reshape(H,W,4)[::-1,:,:3];np.save(f'{d}/{f}_d.npy',x.astype(np.float16));os.remove(p);print('DN',f,round(float(x.mean()),4),round(float(a.mean()),4),flush=True)
