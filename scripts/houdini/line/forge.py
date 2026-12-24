"""Bake closed letter cases, stepped recesses, diode seats and contact frames."""
from letters import sh, affinity, np, layout, ROOT
DEST=ROOT/'test/line'
def loops(surface):
    for poly in sh.get_parts(sh.orient_polygons(surface)):
        if poly.geom_type!='Polygon' or poly.is_empty:continue
        for side,ring in enumerate([poly.exterior,*poly.interiors]):
            yield side,ring
def bake(word,index):
    w=216*len(word)
    verts=[]; faces=[]; pins=[]; anchors=[]
    def add(xy,z,kind,value):
        p=np.column_stack((xy,np.broadcast_to(z,len(xy)),np.full(len(xy),kind),
                np.broadcast_to(value,len(xy)),np.full(len(xy),letter)))
        verts.append(p)
    # Manifold strips, common edges between adjacent profiles are welded at the end.
    def shell(outer,inner,z0,z1,kind0,kind1,value0=0.,value1=0.,back=False):
        surface=outer if inner is None else outer.difference(inner)
        a=sh.get_coordinates(sh.constrained_delaunay_triangles(surface)).reshape(-1,4,2)[:,:3]
        cross=np.linalg.det(a[:,1:]-a[:,:1])
        a[(cross<0)!=back]=a[(cross<0)!=back,::-1,:]
        xy=a.reshape(-1,2)
        isouter=sh.distance(sh.points(xy),outer.boundary)<.00001
        if inner is None:isouter[:]=True
        add(xy,np.where(isouter,z0,z1),np.where(isouter,kind0,kind1),np.where(isouter,value0,value1))
    for letter,shape in enumerate(layout(word)):
        glyph=affinity.affine_transform(shape,[1,0,0,-1,0,314])
        def edge(pad):
            return glyph.buffer(pad,quad_segs=3,join_style='round').simplify(.11)
        outside=edge(7.)
        shell(outside,None,-1.56,0.,4,4,back=True)
        levels=[(-.045,3,0),(-.085,3,0)]
        for band in range(6):
            levels.extend([(-.10-band*.24,2,band),(-.305-band*.24,2,band)])
        levels.append((-1.56,4,0))
        for side,ring in loops(outside):
            xy=sh.get_coordinates(ring)
            tri=np.stack([xy[:-1],xy[:-1],xy[1:],xy[:-1],xy[1:],xy[1:]],axis=1).reshape(-1,2)
            for top,bot in zip(levels,levels[1:]):
                def both(i):
                    return np.tile([top[i],bot[i],bot[i],top[i],bot[i],top[i]],len(xy)-1)
                add(tri,both(0),both(1),both(2))
            if index==3:
                u=np.linspace(0,ring.length,int(ring.length/2.5),endpoint=False)
                def samples(delta):
                    return sh.get_coordinates(sh.line_interpolate_point(ring,(u+delta)%ring.length))
                t=samples(2.)-samples(-2.)
                norm=np.stack([t[:,1],-t[:,0]],axis=-1)/np.maximum(.001,np.linalg.norm(t,axis=1)[:,None])
                anchors.append(np.column_stack([samples(0),norm,np.full(len(u),letter),np.full(len(u),side)]))
        border=edge(3.)
        top=edge(0)
        shell(outside,border,-.045,.001,3,1)
        shell(border,top,.001,.027,1,0)
        if index!=3:
            shell(top,None,.027,0.,0,0)
            continue
        current=top
        z=.027
        previous=0
        kind=0
        for i in range(8):
            shift=1.-.08*i
            pad=1.9 if i==0 else previous+5.9*shift
            front=edge(-pad)
            height=-.006-pad*.0087
            shell(current,front,z,height,kind,5,max(0,i-1),i)
            inner=edge(-pad-1.22*shift)
            shell(front,inner,height,height-.006,5,6,i,i)
            current=inner
            z=height-.006
            kind=6
            previous=pad+1.22*shift
            for hole,ring in loops(front):
                count=max(4,int(ring.length/(10.8-.57*i)))
                xy=sh.get_coordinates(sh.line_interpolate_point(ring,np.linspace(0.,ring.length,count,endpoint=False)))
                pins.append(np.column_stack([xy,np.full(count,height+.015),np.full(count,i),
                              np.full(count,letter),np.arange(count)]))
        floor=edge(-previous-2.7)
        shell(current,floor,z,z-.026,6,7,7.,8.)
        shell(floor,None,z-.026,0.,7,7,8.,8.)
    array=np.concatenate(verts)
    p,first,idx=np.unique(array[:,:3].round(5),axis=0,return_inverse=True,return_index=True)
    tri=idx.reshape(-1,3)
    tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,2]!=tri[:,0])]
    pairs=np.vstack([tri[:,[j,(j+1)%3]] for j in range(3)])
    nodes,counts=np.unique(np.sort(pairs,axis=1),axis=0,return_counts=True)
    print(word,len(first),len(tri),'open edges',sum(counts!=2),flush=True)
    assert np.all(counts==2)
    assert len(np.unique(pairs,axis=0))==len(pairs)
    a={'pts':array[first],'tri':tri}
    if pins:
        a.update(pins=np.concatenate(pins),anchors=np.concatenate(anchors))
        print(len(a['pins']),'light studs')
    np.savez(DEST/(word+'_shell.npz'),**a)
if __name__=='__main__':
    for i,title in enumerate(['IN','THE','RAINBOW','FACTORY']):bake(title,i)
