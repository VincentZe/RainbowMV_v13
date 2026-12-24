import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from local_paths import tool_path

import bpy


def enable_match():
    # Wavefront follows the installed Match runtime defaults.
    os.environ.setdefault('MATCH_SHADER_CACHE_DIR', str(tool_path('MATCH_SHADER_CACHE_DIR', Path(__file__).resolve().parents[1] / 'out/match/cache')))
    bpy.ops.preferences.addon_enable(module='blender_match')


def configure(scene, samples=32, bounces=8):
    from blender_match.match_utils import active_backend_settings

    scene.render.engine = 'MATCH_RENDER'
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 18
    scene.render.filepath = '//frames/frame_'
    scene.match_render.render_backend = 'RT'
    backend = active_backend_settings(scene.match_render)
    backend.sampling.final_samples = samples
    backend.sampling.final_max_samples = samples
    backend.sampling.adaptive_enabled = False
    backend.denoise.final_enabled = True
    backend.denoise.viewport_enabled = False
    backend.rt.denoise = False
    backend.rt.restir_mode = 'OFF'
    backend.rt.max_bounces = bounces
    paths = backend.light_paths
    paths.max_bounces = paths.glossy_bounces = paths.transmission_bounces = bounces
    paths.diffuse_bounces = paths.transparent_bounces = bounces
    paths.volume_bounces = 0
    paths.clamp_direct = 0
    paths.clamp_indirect = 10
