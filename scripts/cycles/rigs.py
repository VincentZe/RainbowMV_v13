"""Independent, low-fill lighting rigs. Distances in source coordinates."""
import bpy,math
import build_reactor as br
from reactor_materials import keys
from mathutils import Vector

def illuminate(s,data,folder):
    shot=data['shot']
    axis=br.AXIS
    ice=(.77,.87,1.)
    heat=(1.,.32,.125)
    blue=(.13,.56,1.)
    def area(name,pos,target,watts,w,h,rgb=ice):
        lamp=bpy.data.lights.new(name,'AREA')
        obj=bpy.data.objects.new(name,lamp)
        folder.objects.link(obj)
        obj.location=axis @ Vector(pos)
        obj.rotation_euler=(axis @ Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
        lamp.shape='RECTANGLE'
        lamp.size,lamp.size_y=w,h
        lamp.color,lamp.energy=rgb,watts
        return obj
    def time_keys(owner,path,pairs):
        keys(owner,path,((t*30-data['first']+1,v) for t,v in pairs))
    def travel(obj,point):
        keys(obj,'location',((f['frame'],axis @ Vector(point(*f['position']))) for f in data['frames']))
    def aisle():
        a=area('Gate | overhead track',(-4.5,16,4),(0,11,-2),1020,6,3.2)
        b=area('Gate | copper trim',(3.9,8,-2),(0,11,0),135,4,.35,heat)
        travel(a,lambda x,y,z:(-4.5,16,max(z-2,6)))
        travel(b,lambda x,y,z:(3.9,8,max(z-9,3)))
        return a,b
    s.view_settings.exposure=-.29
    if shot=='title':
        s.view_settings.exposure=.08
        area('Key | crown',(-480,620,810),(0,-163,0),26200000,1450,550)
        area('Fill | letter faces',(510,110,1140),(200,-163,0),7400000,1340,890,(.95,.97,1.))
        area('Rim | return',(675,-530,470),(0,-163,0),6100000,540,310,(1,.54,.27))
        area('Edge | skylight',(-680,-480,-120),(0,-150,0),2200000,630,90,blue)
    elif shot=='forge':
        a=area('Key | die press',(38,5.7,9.5),(42,.55,1),1790,8,3.3)
        b=area('Edge | anvil',(47,-2.4,4.8),(42,1,1),240,5,.66,heat)
        c=area('Edge | punch',(42,-4,1.9),(42,.1,1),83,8,.41,blue)
        travel(a,lambda x,y,z:(min(42,x)-4,5.7,9.5))
        travel(b,lambda x,y,z:(min(42,x)+5,-2.4,4.8))
        travel(c,lambda x,y,z:(min(42,x),-4,1.9))
    elif shot in ('hall','reactor'):
        a,b=aisle()
        if shot=='hall':
            a.visible_glossy=False
            side=area('Gate | service slot',(-3.7,11.6,0),(0,11,-4),98,1.1,6)
            travel(side,lambda x,y,z:(-3.7,11.6,max(z-3,4)))
            area('Gate | loading bridge',(3,20,7),(1,6,0),2030,7,4)
            for z,begin,end in [(53.12,89.08,89.9),(35.45,89.87,91.03)]:
                strip=area('Gate | letter return',(2.7,14.8,z+5.4),(0,11,z),0,6.7,1.45,(1.,.81,.59))
                time_keys(strip.data,'energy',[(begin-.14,0),(begin+.08,208),(end-.2,208),(end,0)])
        if shot=='reactor':
            br.roof(folder)
            br.lighting(folder,data['frames'])
            powers={'Bay | cold well':1.15,'Pit | rake':1.05,'Bay | skylight slot':.18,
                    'Bay | furnace rim':.135,'Bay | aperture':.27,'Pit | edge':.14,
                    'Pit | sidelight':.12,'Pit | reverse':.065,'Bay | dispatch':.32}
            for o in folder.objects:
                if o.type!='LIGHT' or o in (a,b):continue
                if o.name=='Heart | arc strike':
                    o.data.animation_data_clear()
                    keys(o.data,'energy',((f['frame'],100+1550*math.exp(-((f['time']-132.345)*7)**2)) for f in data['frames']))
                else:o.data.energy*=powers.get(o.name,.018 if 'Bank' in o.name else .05)
            for o in (a,b):time_keys(o.data,'energy',[(126.7,o.data.energy),(127.7,0)])
            o=area('Bay | crane flag',(-4,18,10),(0,13,0),430,7,1.4)
            time_keys(o.data,'energy',[(127.0,430),(128.8,430),(129.7,0)])
            o=area('Pit | exit grate',(-13.1,4.66,9.65),(-8.3,2.5,4.67),0,2.8,.66)
            time_keys(o.data,'energy',[(133.32,0),(133.7,156),(133.93,245),(134.13,132),(134.38,0)])
            s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.17
            # Let the service deck go dark as the vessel opens, then read
            # the moving steel sides of the pixels with a grazing strip.
            well=bpy.data.lights['Bay | cold well']
            time_keys(well,'energy',[(134.4,well.energy),(135.1,5150),(140.44,5150),(142,1600),(149.25,1250)])
            slot=area('Return | drive rail',(5,17,122),(0,11,114),0,7,2.1)
            travel(slot,lambda x,y,z:(x+4.1,y+4.7,z-2.7))
            time_keys(slot.data,'energy',[(122,1020),(124.21,1170),(124.9,0)])
            side=area('Core | step highlight',(4,1.75,-3.6),(0,-3.6,0),0,6,1.4)
            time_keys(side.data,'energy',[(140.8,0),(142.12,256),(147.28,210),(148.72,39)])
            time_keys(s.view_settings,'exposure',[(141,-.29),(142.26,-.43),(146.98,-.43),(148.79,-.32)])
    elif shot=='compute':
        key=area('Key | inspection',(-5.4,-7.4,11.8),(0,0,0),3600,9,3.1)
        area('Edge | backplane',(5.8,5,5.7),(-1,1,0),310,8,.7,(.29,.58,1))
        area('Edge | copper',(-6,-2.5,3),(-1,1,0),84,3,.33,heat)
        def shift(owner,path,points):
            keys(owner,path,((f+8,v) for f,v in points))
        shift(key,'location',[(1,key.location.copy()),(106,(-5.4,-7.4,11.8)),(180,(-4,-5,10)),
            (205,(-4,-6,10)),(237,(-4,-19,15)),(270,(-4,-55,16)),(314,(-4,-145,16))])
        shift(key.data,'energy',[(1,3600),(120,3600),(190,4900),(223,10300),(264,18900),(314,21200),(342,0)])
        shift(key.data,'size',[(1,9),(194,9),(240,19)])
        shift(key.data,'size_y',[(1,3.1),(194,3.1),(261,19)])
        a=area('Key | sky',(-58,-261,75),(0,-169,-15),0,93,55)
        time_keys(a.data,'energy',[(214.85,0),(215.56,202000)])
        side=area('Service | rail reflection',(5.4,-13.6,5.3),(-1,-4,.54),0,4.1,1.25,(.52,.78,1.))
        time_keys(side.data,'energy',[(206.9,0),(207.54,447),(209.26,544),(211.29,340),(212.34,0)])
        # Rake across the end covers so the side aisles read before the door.
        for sign in (-1,1):
            wash=area('Aisle | transverse wash',(sign*46,-85,14),(sign*41,-58,-7),0,32,4,(.42,.66,1))
            time_keys(wash.data,'energy',[(214.3,0),(214.85,11200),(215.33,16800),(216.1,18500),(216.8,7600),(217.42,0)])
        # Edge of the aperture as the camera passes out of the server room.
        threshold=area('Exit | architrave',(4.5,-149,9),(0,-135,-2),0,13,3,(.72,.86,1.))
        time_keys(threshold.data,'energy',[(215.31,0),(216.22,8500),(217.05,0)])
        time_keys(s.view_settings,'exposure',[(206.84,-.29),(207.64,.06),(211.75,.06),(212.45,-.26),(215.43,-.26),(216.18,.12),(218.4,-.05)])
    elif shot in ('feed','inspection'):
        a=area('Key | strip',(-4,8,6),(0,0,1),1470,8,3.5)
        b=area('Rim | rail',(4,3,-6),(0,0,0),270,6,.84,heat)
        travel(a,lambda x,y,z:(x-4,9,min(z,5)+3))
        travel(b,lambda x,y,z:(x+4,3,min(z,5)-7))
    elif shot=='city':
        area('Key | sun',(-540,860,650),(0,-150,0),14600000,1450,540)
    elif shot=='tower':
        a=area('Key | rotor',(-5,7,6),(0,0,0),2200,9,4)
        travel(a,lambda x,y,z:(min(x,-.5)-1,7,6))
        area('Edge | bath',(5,-5,4),(0,0,0),440,6,1.2,heat)
        c=area('Key | iris',(3.95,4.2,8.2),(0,.2,0),0,5,2.7)
        time_keys(c.data,'energy',[(57.62,0),(58.61,765),(62.8,670),(64.3,145)])
        a=area('Edge | gallery',(-8,9.5,-2),(0,0,-9),760,11,1.47,(.31,.65,1.))
    elif shot=='optics':
        import spectrum_lights
        spectrum_lights.relay(data,folder)
        s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.152
        roof=area('Fill | mirror array',(-4,9,7),(2,0,-2),990,13,4.5)
        time_keys(roof.data,'energy',[(186.44,990),(193.58,850),(201.5,850),(202.67,2940)])
        area('Edge | stack',(12,-5,-5),(0,0,-1),224,8,1.3,blue)
        # One tracking work light for the 420-unit run-up, clipped within the
        # housing. The camera freezes on impact and the reflections continue.
        key=area('Key | entrance',(17.8,8.9,2.5),(13.75,7.6,0),610,3.4,1.05)
        travel(key,lambda x,y,z:(max(x+.87,17.8),8.9,2.5))
        time_keys(key.data,'energy',[(186.44,214),(187.72,266),(187.87,272),(188.46,193),(189.02,0)])
        # Hold the roof shadow. Use slots within each mirror bay so the
        # optical stacks catch several differently sized specular streaks.
        key=area('Key | inner gallery',(6.8,6.4,3.78),(5.44,3.63,0),0,9.6,1.4,(.72,.84,1))
        time_keys(key.data,'energy',[(188.18,0),(188.61,237),(189.65,352),(192.81,372),(194.23,84)])
        slot=area('Edge | outer shell',(.68,2.81,3.97),(3.15,6.49,0),0,5.34,.6,(.98,.63,.41))
        time_keys(slot.data,'energy',[(188.2,0),(189.45,93),(192.58,103),(193.64,0)])
        head=area('Stage | slider',(-2.52,-1.5,3.83),(0,-4.7,0),0,5.5,1.19,(.59,.78,1.))
        time_keys(head.data,'energy',[(192.17,0),(193.68,129),(194.75,88),(201.5,88),(202.78,95)])
    elif shot=='arena':
        area('Key | colosseum',(-8,18,7),(0,0,0),5350,14,5)
        area('Rim | pit',(10,-7,-8),(0,0,0),850,8,1.2,heat)
        area('Windings | long reflection',(11,9,4),(4,0,0),750,11,.82,(.77,.88,1.))
        area('Windings | service strip',(-7,7,-9),(-3,0,-5),540,7.5,.73,(1.,.7,.44))
        time_keys(s.view_settings,'exposure',[(152.24,-.53),(153.5,-.83),(156.71,-.83),(157.97,-.38),(165.44,-.38),(166.28,-.13),(168.8,-.32),(171.59,-.6),(175.53,-.48)])
