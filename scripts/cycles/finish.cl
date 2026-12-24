// Grading follows the display transform on the source plates. Work in
// floating point up to the 16-bit encoder input. BGR vectors throughout.
float sat(float x) { return clamp(x,0.f,1.f); }
float luma(float3 p) { return dot(p,(float3)(.0722f,.7152f,.2126f)); }
float square(float x) { return x*x; }
float3 pixel(global const uchar *src, int x, int y) {
    return convert_float3(vload3(clamp(y,0,1079)*1920+clamp(x,0,1919),src));
}

// Extract the native-resolution highlights before downsampling, so small
// reflections and the secondary strokes of the six arcs survive.
kernel void extract(global const uchar *src, constant float *lights, global float4 *out) {
    int x=get_global_id(0)*4,y=get_global_id(1)*4;
    float4 sum=0.f;
    for (int j=0;j<4;j++) for (int i=0;i<4;i++) {
        uchar3 p=vload3((y+j)*1920+x+i,src);
        sum+=(float4)(lights[p.x],lights[p.y],lights[p.z],luma(convert_float3(p)));
    }
    out[y/4*480+x/4]=sum/16.f;
}

// Horizontal and vertical separable diffusion. Keep the blurred luminance
// for mid-scale detail. The two light radii carry the hue of the emitter.
kernel void scatter(global const float4 *src, global float4 *dest, constant float *weights, int step) {
    int i=get_global_id(0), pos=step==1?i%480:i/480, end=step==1?479:269;
    float4 sum=0.f;
    for(int k=-30;k<=30;k++) {
        float4 p=src[i+clamp(k,-pos,end-pos)*step];
        float2 w=vload2(k+30,weights);
        sum+=p*w.xxxy;
    }
    dest[i]=sum;
}
float4 sample_light(global const float4 *a, int x, int y) {
    float u=clamp((x-1.5f)*.25f,0.f,479.f),v=clamp((y-1.5f)*.25f,0.f,269.f);
    int r=(int)v*480,s=min(r+480,269*480),i=(int)u,j=min(i+1,479);
    return mix(mix(a[r+i],a[r+j],u-i),mix(a[s+i],a[s+j],u-i),v-(int)v);
}

kernel void develop(global const uchar *src, global const float4 *near_glow, global const float4 *wide_glow,
                    global const float *noise, global const float *paper, constant float *ctrl,
                    int frame, global ushort *out) {
    int x=get_global_id(0),y=get_global_id(1),i=y*1920+x;
    float3 p=pixel(src,x,y);
    float l=luma(p);
    int idx=clamp((int)l,0,254);
    float value=mix(ctrl[idx],ctrl[idx+1],l-idx);
    float4 inner=sample_light(near_glow,x,y);
    float3 bloom=mix(inner.xyz,sample_light(wide_glow,x,y).xyz,.34f);
    float chroma=(max(p.x,max(p.y,p.z))-min(p.x,min(p.y,p.z)))/255.f;
    constant float *look=ctrl+256;
    // Bound the local contrast boost at hard edges and at the black floor.
    float3 low=0.f;
    for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++)
        low+=pixel(src,x+k,y+j)*((j==0?2:1)*(k==0?2:1)/16.f);
    float micro=l-luma(low),mid=l-inner.w;
    float contrast=micro/(1.f+fabs(micro)*.03f)+.87f*mid/(1.f+fabs(mid)*.028f);
    value+=look[4]*contrast*sat(l/22.f)*sat((255.f-l)/19.f);
    float radius=.53f*square((x-959.5f)/960.f)+.47f*square((y-539.5f)/540.f);
    value*=1.f-look[5]*square(radius)*(1.f-.75f*pown(value/255.f,3));
    // Gentle opposing tints to separate steel, orange hardware and cream
    // paper. Taper to zero at the white point and on dense spectral hues.
    float shadow=sat(l/25.f)*square(1.f-sat(l/151.f))*look[1];
    float light=sat((l-85.f)/115.f)*sat((255.f-l)/32.f)*look[2];
    float3 split=(float3)(8.6f*fabs(shadow)-5.3f*light,1.15f*shadow+1.1f*light,-4.8f*shadow+6.f*light);
    float gain=(look[0]-1.f)*(1.f-.87f*square(chroma));
    float shift=(value-l)*(1.f-.88f*square(chroma));
    float3 v=p+(p-l)*gain+shift+split*square(1.f-chroma);
    // Gamut compress along the chroma vector, not channel by channel.
    float hi=max(v.x,max(v.y,v.z)),lo=min(v.x,min(v.y,v.z));
    float s=1.f;
    if (hi>255.f) s=min(s,(255.f-value)/max(.01f,hi-value));
    if (lo<0.f) s=min(s,value/max(.01f,value-lo));
    v=mix((float3)(value),v,sat(s));
    v+=look[3]*pow(sat(1.f-l/255.f),1.75f)*bloom*(1.f-v/255.f);
    int ox=(frame*941+frame*frame*13)&2047,oy=(frame*565+frame*frame*17)&2047;
    float n=noise[((y+oy)&2047)*2048+((x+ox)&2047)];
    float envelope=sat(l/38.f)*sat((255.f-l)/48.f);
    float tooth=look[7]*paper[i]*sat((255.f-l)/24.f)*sat(l/41.f);
    v+=tooth+n*look[6]*(.19f+.91f*envelope);
    vstore3(convert_ushort3_sat_rte(v*257.f),i,out);
}
