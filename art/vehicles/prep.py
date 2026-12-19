"""Blender 5.2, run with -b --factory-startup --disable-autoexec --python art/vehicles/prep.py"""
from pathlib import Path
import bpy, bmesh
from mathutils import Vector
from collections import defaultdict

root=Path(__file__).resolve().parents[2]
models=root / "apps/web/public/models"
models.mkdir(parents=True,exist_ok=True)

def prepare(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root/"tmp/vehicles"/(name+".glb")))
    parts=defaultdict(list)
    car=name=="compact"
    # Apply nested GLTF node transforms, remove hidden interior detail and repair pivots.
    for obj in list(bpy.context.scene.objects):
        if obj.type!="MESH":continue
        material=obj.data.materials[0].name
        if car and not obj.name.startswith("wheel-"): continue
        if not car and not obj.name.startswith("wheel") and material in ("paintB","trim","interior","lightRed","lightAmber"):continue
        part=obj.name.split('/')[0] if obj.name.startswith("wheel-") else "shell"
        part=part+"_"+material if part!="shell" else material
        if material.startswith("paint"):part="enamel"
        mesh=obj.data.copy()
        mesh.transform(obj.matrix_world)
        if not car and material=="steel":
            # Fold the side stand against the scooter frame for the moving shot.
            for v in mesh.vertices:
                if v.co.z < .12 and v.co.x>0:
                    v.co=Vector((v.co.x+.084,v.co.y+.24,v.co.z+.218))
        parts[part].append(mesh)
    for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)

    def trim(part,pos,size,r):
        bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
        obj=bpy.context.object
        obj.dimensions=size
        bpy.context.view_layer.update()
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        mod=obj.modifiers.new("rolled edges","BEVEL")
        mod.width=r
        mod.segments=3 if r>.026 else 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
        parts[part].append(obj.data.copy())
        bpy.data.objects.remove(obj,do_unlink=True)


    from math import sin,cos,pi
    def loft(mat,rings):
        k=len(rings[0])
        faces=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for i in range(k) for j in range(len(rings)-1)]
        faces += [tuple(range(k)),tuple(range(k*(len(rings)-1),k*len(rings)))]
        m=bpy.data.meshes.new(mat)
        m.from_pydata(sum(rings,[]),[],faces)
        bm=bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(m)
        parts[mat].append(m)
    def canopy(mat,profiles):
        rings=[]
        for h,w,a,b,r in profiles:
            arc=[(w-r+r*cos(i*pi/16),r*sin(i*pi/16)) for i in range(9)]
            half=[(x,a+r-y,h) for x,y in arc[::-1]]+[(x,b-r+y,h) for x,y in arc]
            rings.append(half+[(-x,y,h) for x,y,h in half[::-1]])
        loft(mat,rings)
    if car:
        # Mill tapered nose, rockers and shallow bonnet crown around both wheel arches.
        rows=[]
        def panel(y,w,base,top):
            edge=[(w-.08,y,base),(w-.035,y,base+.012),(w-.014,y,base+.03),
                (w-.004,y,base+.055),(w,y,top-.11),(w-.005,y,top-.078),
                (w-.018,y,top-.052),(w-.038,y,top-.032),(w-.065,y,top-.018),
                (w-.116,y,top-.01),(w*.75,y,top-.005),(w*.45,y,top-.001)]
            rows.append(edge+[(-x,y,z) for x,y,z in edge[::-1]])
        for y,w,z,h in [(-1.99,.694,.23,.683),(-1.975,.757,.19,.711),(-1.94,.803,.175,.731),(-1.88,.85,.168,.751),(-1.8,.882,.16,.775),(-1.66,.895,.16,.795)]:
            panel(y,w,z,h)
        for yc in (-1.26,1.26):
            panel(yc-.37,.9,.16,.846+.039*yc)
            for i in range(29):
                y=yc-.35*cos(i*pi/28)
                panel(y,.902,.31+.35*sin(i*pi/28),.846+.039*y)
            panel(yc+.37,.9,.16,.85+.039*yc)
            if yc<0:
                for y in [-.82,-.66,-.1,.2,.66,.82]: panel(y,.9,.16,.846+.039*y)
        for y,w,z,h in [(1.71,.889,.16,.915),(1.81,.87,.16,.918),(1.9,.84,.177,.91),(1.96,.797,.19,.896),(1.987,.73,.215,.87),(1.994,.69,.244,.83)]:
            panel(y,w,z,h)
        loft("enamel",rows)
        trim("trim",(0,0,.19),(1.29,3.69,.12),.05)
        canopy("glass",[(.801,.81,-.822,1.77,.125),(.849,.821,-.804,1.76,.144),(.9,.824,-.764,1.743,.16),(1.339,.709,-.25,1.521,.15),(1.408,.684,-.168,1.46,.15),(1.45,.65,-.093,1.4,.144)])
        canopy("enamel",[(1.376,.68,-.182,1.505,.162),(1.409,.691,-.179,1.53,.172),(1.435,.681,-.158,1.532,.18),(1.466,.628,-.109,1.49,.19),(1.482,.535,-.05,1.4,.19),(1.491,.381,.023,1.29,.19)])
        for s in [-1,1]:
            # Extruded fender welt.
            for yc in [-1.26,1.26]:
                contour=[(-.35,-.17)]+[(-.35*cos(i*pi/30),.35*sin(i*pi/30)) for i in range(31)]+[(.35,-.17)]
                loft("trim",[[(s*(.898+.02*cos(a)),yc+y*(1+.064*sin(a)),.31+(z*(1+.064*sin(a)) if z>0 else z)) for a in [i*pi/8 for i in range(16)]] for y,z in contour])
                # Matt black inner arch liner over the exposed paint return.
                loft("trim",[[(s*x,yc+r*y,.31+r*z) for x,r in [(.53,.971),(.899,.971),(.899,1.019),(.53,1.019)]] for y,z in contour])
            # Cutlines, pillars and mirrors.
            for y in [-.678,.477]:
                trim("trim",(s*.898,y,.497),(.014,.013,.548),.005)
            trim("trim",(s*.882,0,.189),(.053,1.74,.072),.023)
            trim("alloy",(s*.903,.297,.737),(.041,.155,.038),.017)
            for x,y,z,x2,y2,z2,w in [(.818,.473,.84,.69,.47,1.401,.098),(.826,-.634,.811,.674,-.048,1.415,.071),(.792,1.57,.888,.669,1.341,1.402,.103)]:
                loft("trim" if y>0 and y<1 else "enamel",[[(s*(a+.04*cos(t)),b+w*sin(t),c) for t in [i*pi/10 for i in range(20)]] for a,b,c in [(x,y,z),(x2,y2,z2)]])
            trim("trim",(s*.877,-.547,.892),(.18,.056,.053),.021)
            trim("trim",(s*.964,-.526,.934),(.19,.128,.128),.053)
            trim("enamel",(s*.964,-.536,.951),(.203,.128,.099),.045)
            trim("alloy",(s*.966,-.465,.935),(.152,.018,.08),.008)
            trim("lightAmber",(s*.962,-.6,.945),(.132,.009,.021),.004)
        for y in (-1.975,1.976):
            trim("trim",(0,y,.247),(1.49,.071,.092),.035)
            trim("trim",(0,y,.361),(1.15,.06,.226),.029)
            trim("trim",(0,y,.614),(1.51,.094,.227),.046)
        for z in [.562,.606,.649]:
            trim("steel",(0,-2.025,z),(.597,.017,.017),.008)
        for x in [-.57,.57]:
            trim("lightRed",(x,2.022,.625),(.331,.039,.142),.019)
            trim("lightAmber",(x,2.042,.601),(.254,.015,.021),.007)
            trim("lightWhite",(x,-2.012,.31),(.122,.024,.048),.011)
        trim("trim",(0,.34,1.517),(.79,.285,.075),.03)
        trim("ivory",(0,.34,1.658),(.73,.215,.253),.046)
        for y in (-2.006,2.003):
            trim("trim",(0,y,.37),(.555,.047,.156),.019)
            trim("ivory",(0,y*1.012,.37),(.523,.016,.126),.007)
        
        for x in (-.51,.51):
            trim("alloy",(x,-2.012,.616),(.401,.041,.161),.019)
            trim("trim",(x,-2.028,.616),(.379,.027,.142),.013)
            trim("lamp",(x,-2.039,.63),(.335,.025,.071),.012)
            trim("lamp",(x,-2.039,.564),(.25,.021,.016),.007)

    else:
        # Step-through leg shield, slim floor pad, frame cover and stitched pillion.
        canopy("enamel",[(.257,.156,-.465,.38,.09),(.278,.19,-.495,.39,.098),(.325,.19,-.51,.397,.09),(.337,.16,-.469,.392,.09)])
        canopy("enamel",[(.273,.177,-.505,-.243,.111),(.386,.201,-.557,-.321,.113),(.626,.238,-.59,-.4,.087),(.83,.234,-.56,-.373,.09),(.898,.221,-.531,-.352,.086),(.919,.192,-.512,-.348,.08)])
        canopy("enamel",[(.284,.137,.097,.42,.113),(.369,.182,.071,.464,.14),(.497,.21,.065,.513,.159),(.556,.216,.072,.709,.166),(.603,.208,.089,.766,.176),(.689,.193,.097,.757,.17),(.738,.168,.117,.684,.147)])
        canopy("interior",[(.714,.165,.102,.665,.144),(.738,.19,.076,.723,.159),(.786,.195,.065,.73,.159),(.818,.178,.079,.71,.153),(.834,.146,.123,.686,.14),(.839,.091,.19,.629,.09)])
        canopy("enamel",[(.796,.107,-.54,-.357,.086),(.921,.115,-.545,-.316,.093),(1.012,.168,-.515,-.307,.089),(1.094,.176,-.472,-.315,.073),(1.128,.115,-.439,-.339,.047)])
        # Wheel apron and supporting ribs.
        loft("enamel",[[(x,-.625-r*cos(t),.243+r*sin(t)) for x,r in [(-.084,.267),(-.084,.28),(-.057,.298),(0,.31),(.057,.298),(.084,.28),(.084,.267)]] for t in [.53+i*.117 for i in range(21)]])
        trim("trim",(0,-.096,.342),(.31,.341,.02),.009)
        trim("trim",(0,.711,.52),(.057,.045,.172),.017)
        trim("lightRed",(0,.751,.648),(.142,.045,.069),.018)
        trim("trim",(0,-.541,.895),(.235,.112,.194),.043)
        for d in [-1,1]:
            trim("trim",(d*.245,-.388,1.079),(.139,.088,.074),.035)
            trim("lightAmber",(d*.24,-.438,1.078),(.079,.032,.032),.009)
            trim("lightAmber",(d*.15,.704,.634),(.053,.026,.045),.012)
            trim("steel",(d*.13,.585,.854),(.025,.036,.07),.007)
            loft("steel",[[(x*d+.011*cos(t),y+.011*sin(t),z) for t in [i*pi/6 for i in range(12)]] for x,y,z in [(.137,-.39,1.09),(.207,-.44,1.226),(.274,-.447,1.236)]])
            trim("trim",(d*.279,-.452,1.241),(.12,.051,.087),.025)
            trim("alloy",(d*.279,-.426,1.241),(.095,.01,.065),.005)

    for key,meshes in parts.items():
        bm=bmesh.new()
        for m in meshes: bm.from_mesh(m)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00005)
        # Smooth curved panels without blending sharp seams into neighbouring surfaces.
        for face in bm.faces:face.smooth=True
        for edge in bm.edges:edge.smooth=edge.calc_face_angle(3.14)<.68
        pivot=Vector((0,0,0))
        if key.startswith("wheel"):
            pivot=Vector(((.724 if "right" in key else -.724) if car else 0,(-1 if 'front' in key else 1)*(1.26 if car else .625),.31 if car else .243))
            bmesh.ops.translate(bm,verts=list(bm.verts),vec=-pivot)
        mesh=bpy.data.meshes.new(key)
        bm.to_mesh(mesh)
        bm.free()
        obj=bpy.data.objects.new(key,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=pivot
    bpy.ops.export_scene.gltf(filepath=str(models/(name+".glb")),export_format='GLB',export_materials='NONE',export_texcoords=False,export_animations=False,export_normals=True)

prepare("compact")
prepare("scooter")

