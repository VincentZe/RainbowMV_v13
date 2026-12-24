"""Use the host's OIDN on the Match linear Combined pass, before compositing.
This standalone host does not denoise through CompositorNodeDenoise.
"""
import ctypes as ct
from pathlib import Path
from array import array
import bpy
import numpy as np


def denoiser():
    dll = ct.CDLL(str(Path(bpy.app.binary_path).parent/'blender.shared'/'OpenImageDenoise.dll'))
    ptr, text, size = ct.c_void_p, ct.c_char_p, ct.c_size_t
    def bind(name, result, *args):
        f = getattr(dll,'oidn'+name)
        f.argtypes, f.restype = args, result
        return f
    device = bind('NewDevice',ptr,ct.c_int)(1)  # CPU, shared host buffers
    if not device:
        raise RuntimeError('OIDN CPU device unavailable')
    error = bind('GetDeviceError',ct.c_int,ptr,ct.POINTER(text))
    def check():
        msg = text()
        if error(device,ct.byref(msg)):
            raise RuntimeError(msg.value)
    bind('CommitDevice',None,ptr)(device)
    check()
    create = bind('NewFilter',ptr,ptr,text)
    image = bind('SetSharedFilterImage',None,ptr,text,ptr,ct.c_int,size,size,size,size,size)
    flag = bind('SetFilterBool',None,ptr,text,ct.c_bool)
    commit = bind('CommitFilter',None,ptr)
    execute = bind('ExecuteFilter',None,ptr)
    release = bind('ReleaseFilter',None,ptr)
    def clean(flat,w,h):
        rgba = np.asarray(flat,np.float32).reshape(h,w,4).copy()
        src = np.ascontiguousarray(rgba[:,:,:3])
        dst = np.empty_like(src)
        filt = create(device,b'RT')
        check()
        try:
            for key,data in [(b'color',src),(b'output',dst)]:
                image(filt,key,data.ctypes.data,3,w,h,0,0,0)
            flag(filt,b'hdr',True)
            commit(filt)
            check()
            execute(filt)
            check()
        finally:
            release(filt)
        if not np.isfinite(dst).all():
            raise ValueError('Invalid OIDN pass')
        rgba[:,:,:3] = dst
        print(f'REACTOR_OIDN {w}x{h} hdr=1',flush=True)
        result = array('f')
        result.frombytes(rgba.tobytes())
        return result
    return clean,lambda:bind('ReleaseDevice',None,ptr)(device)


def install(scene):
    from blender_match.addon import render_engine_final_render as match
    original = match._write_render_pass_rect
    clean, release = denoiser()
    w,h = scene.render.resolution_x,scene.render.resolution_y
    def write(target,frame,check):
        if getattr(target,'name','Combined')=='Combined' and check['expected_len']==w*h:
            flat = match._build_render_pass_flat_rect(frame,check,4)
            frame = dict(frame,rgba_pixels=clean(flat,w,h))
        return original(target,frame,check)
    match._write_render_pass_rect = write
    def close():
        match._write_render_pass_rect = original
        release()
    return close
