"""One reusable flat cutting pattern per word. Houdini makes all Z copies."""
from letters import sh, affinity, np, layout, ROOT
from forge import loops

def plate(word):
    rims,backs,lights,contacts,lines=[],[],[],[],[]
    for letter,shape in enumerate(layout(word)):
        g=affinity.affine_transform(shape,[1,0,0,-1,0,314])
        def cut(r):
            return g.buffer(r,quad_segs=3).simplify(.11)
        outer,inner=cut(7.),cut(.5 if word=='FACTORY' else -4.)
        strip=outer.difference(inner)
        def triangles(shape):
            pts=sh.get_coordinates(sh.constrained_delaunay_triangles(shape)).reshape(-1,4,2)[:,:3].copy()
            clockwise=np.linalg.det(pts[:,1:]-pts[:,:1])<0
            pts[clockwise]=pts[clockwise,::-1]
            return pts.reshape(-1,2)
        def vertices(points,z,part):
            return np.column_stack([points,np.broadcast_to(z,len(points)),np.full(len(points),part),np.full(len(points),letter)])
        face=triangles(strip)
        rims.append(vertices(face,0.,0))
        rims.append(vertices(face[::-1],-.022,1))
        for _,ring in loops(strip):
            a=sh.get_coordinates(ring)
            xy=np.stack([a[:-1],a[:-1],a[1:],a[:-1],a[1:],a[1:]],axis=1).reshape(-1,2)
            rims.append(vertices(xy,np.tile([0.,-.022,-.022,0.,-.022,0.],len(a)-1),0))
        backs.append(vertices(triangles(inner),-.011,2))
        if word!='FACTORY':continue
        # The same centre curve seats the bulbs and the continuous filament.
        # Short spans let the visibility test follow the cutouts closely.
        wire=sh.segmentize(cut(4.50).difference(cut(3.00)),1.75)
        lines.append(vertices(triangles(wire),.003,4))
        for side,ring in loops(outer):
            u=np.linspace(0,ring.length,int(ring.length/2.5),endpoint=False)
            def sample(d):
                return sh.get_coordinates(sh.line_interpolate_point(ring,(u+d)%ring.length))
            t=sample(2.)-sample(-2.)
            normals=np.stack([t[:,1],-t[:,0]],axis=1)/np.maximum(.001,np.linalg.norm(t,axis=1)[:,None])
            contacts.append(np.column_stack([sample(0),normals,np.full(len(u),letter),np.full(len(u),side)]))
        for _,ring in loops(cut(3.75)):
            count=max(4,int(ring.length/10.6))
            xy=sh.get_coordinates(sh.line_interpolate_point(ring,np.linspace(0.,ring.length,count,endpoint=False)))
            lights.append(np.column_stack([vertices(xy,.006,3),np.arange(count)]))
    data={}
    for name,batch in [('rim',rims),('cap',backs)]:
        a=np.concatenate(batch)
        _,first,index=np.unique(a[:,:3].round(5),axis=0,return_index=True,return_inverse=True)
        tri=index.reshape(-1,3)
        data[name]=a[first]
        data[name+'_tri']=tri
        if name=='rim':
            pairs=np.vstack([tri[:,[i,(i+1)%3]] for i in range(3)])
            _,counts=np.unique(np.sort(pairs,axis=1),axis=0,return_counts=True)
            assert np.all(counts==2) and len(np.unique(pairs,axis=0))==len(pairs)
    if lights:
        line=np.concatenate(lines)
        _,first,idx=np.unique(line[:,:3].round(5),axis=0,return_index=True,return_inverse=True)
        data.update(wire=line[first],wire_tri=idx.reshape(-1,3))
        data.update(pins=np.concatenate(lights),anchors=np.concatenate(contacts))
    print(word,len(data['rim']),len(data['cap']),len(data.get('pins',[])))
    np.savez(ROOT/'test/line'/(word+'_plate.npz'),**data)

if __name__=='__main__':
    for name in ['IN','THE','RAINBOW','FACTORY']:plate(name)
