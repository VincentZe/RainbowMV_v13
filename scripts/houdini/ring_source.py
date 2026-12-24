"""Same continuous annulus for both velocity solves."""
def apply_ring(net):
    net.node('Six_vents').parm('snippet').set(r"""
float t=@Frame/30.;
float gate=smooth(135.39,135.97,t)*(1.-smooth(139.05,140.02,t));
vector q=normalize(@P);
float ripple=clamp(3.2*(noise(6.*q+set(0,t*1.23,0))-.5),-1.,1.);
float emit=.49*gate*(1.+.15*ripple)*(1.+.57*exp(-pow((t-137.17)*4.5,2.)));
@P.y=chf("../CTRL/source_y");
f@pscale=.258;
f@density=emit*chf("../CTRL/feed");
f@temperature=emit;
""")
