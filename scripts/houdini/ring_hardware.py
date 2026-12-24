"""Radial outlet cross sections. Shared by the Houdini collision mesh and Cycles."""
from math import sin, cos, tau

PORT_R, PORT_Y = 9.99, 3.025

# r, y. Outlets below the lowest moving shoe. Upper gap for the white vapour.
PROFILES = [
    ("Nickel",[(9.42,3.38),(9.53,3.32),(10.37,3.32),(10.73,3.41),
               (10.73,3.60),(9.54,3.60),(9.42,3.54)]),
    ("Liner",[(9.56,2.49),(9.77,2.69),(10.34,2.69),(10.34,3.33),
              (10.62,3.33),(10.62,-1.35),(9.86,-1.35),(9.86,1.91)]),
    ("Steel",[(9.65,5.06),(9.76,4.99),(10.73,4.99),(10.73,5.21),
              (9.79,5.21),(9.65,5.16)]),
    ("Steel",[(9.91,5.73),(10.17,5.61),(10.72,5.61),(10.72,5.87),
              (10.05,5.87),(9.91,5.82)]),
]
def lathe(path, count=288, start=0, end=tau, shear=0):
    ring=end-start>=tau-1e-7
    # Orient consistently for closed SDFs.
    if sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(path,path[1:]+path[:1]))<0:
        path=path[::-1]
    pts=[]
    for j in range(count+int(not ring)):
        for r,y in path:
            t=start+(end-start)*j/count+shear*(r-10)
            pts.append((r*sin(t),y,r*cos(t)))
    faces=[]
    m=len(path)
    for j in range(count):
        l=j*m
        h=(l+m)%len(pts)
        for k in range(m):
            nk=(k+1)%m
            faces.append((l+k,l+nk,h+nk,h+k))
    if not ring:
        faces.extend((tuple(reversed(range(m))),tuple(range(len(pts)-m,len(pts)))))
    return pts,faces

def shell(full=False):
    for mat,path in PROFILES:
        yield mat,lathe(path)
    # Flow straighteners. The tiny break between sectors remains open.
    for i in range(72):
        a=i*tau/72
        yield "Steel",lathe([(9.65,2.66),(10.365,2.66),(10.365,3.35),(9.65,3.35)],
                            2,a-.0058,a+.0058,.062)
    if not full:return
    def trim(mat,r0,r1,y,h,n=1,ratio=.95,phase=0):
        for i in range(n):
            a=(i+phase)*tau/n
            yield mat,lathe([(r0,y),(r1,y),(r1,y+h),(r0,y+h)],max(2,288//n),
                            a,a+(tau if n==1 else tau*ratio/n))
    yield from trim("Copper",9.415,9.45,3.425,.038)
    yield from trim("Steel",9.512,10.67,3.60,.041,72,.958,.02)
    yield from trim("Nickel",9.618,9.67,5.078,.063,144,.91)
    yield from trim("Nickel",9.75,10.68,5.211,.038,96,.94)
    yield from trim("Carbon",9.78,9.94,5.251,.018,96,.93)
    yield from trim("Copper",9.89,9.95,5.764,.033,48,.94)
    yield from trim("Liner",9.85,10.31,3.641,.02,72,.74,.135)
    yield from trim("Nickel",9.69,9.84,3.64,.047,72,.13,.45)
    yield from trim("Copper",9.54,9.64,2.48,.068,72,.87)
    for i in range(3):
        yield from trim("Steel",9.72,9.91,1.61-i*.56,.115)
        yield from trim("Nickel",9.64,9.74,1.62-i*.56,.053,72,.95)
    yield from trim("Steel",9.45,9.89,-1.29,3.31,72,.056)
    yield from trim("Copper",9.41,9.49,-.89,2.63,24,.05)
    yield from trim("Steel",9.47,9.87,-1.30,.31)
