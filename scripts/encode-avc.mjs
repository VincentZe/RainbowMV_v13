import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { open, rename, rm } from 'node:fs/promises';
import path from 'node:path';

// Encode the rendered canvas directly, avoiding an intermediate JPEG for each frame.
export async function encodeMaster(page, { from, to, fps, out, audio }) {
  if (!(Number.isFinite(from) && Number.isFinite(to) && to > from && from >= 0
    && Number.isInteger(fps) && fps > 0)) throw new Error('Invalid export range');
  const stem = path.join(path.dirname(out), '.weather-train-' + randomUUID());
  const streamPath = stem + '.h264';
  const muxedPath = stem + '.mp4';
  const stream = await open(streamPath, 'wx');
  try {
    const frameCount = Math.round((to - from) * fps);
    let written = 0;
    await page.exposeFunction('writeAccessUnits', async (payload, count) => {
      await stream.writeFile(Buffer.from(payload, 'base64'));
      written += count;
      if (written % (fps * 12) === 0 || written === frameCount) {
        console.log('Encoded ' + written + ' / ' + frameCount + ' frames');
      }
    });
    await page.evaluate(async ({ from, fps, frameCount }) => {
      const canvas = document.querySelector('#c');
      const config = {
        codec: 'avc1.64002a', width: canvas.width, height: canvas.height,
        bitrate: 17_000_000, framerate: fps, latencyMode: 'realtime',
        avc: { format: 'annexb' },
      };
      if (!window.VideoEncoder || !(await VideoEncoder.isConfigSupported(config)).supported) {
        throw new Error('H.264 WebCodecs encoder unavailable. Use the video export mode.');
      }
      const accessUnits = [];
      let failure;
      const encoder = new VideoEncoder({
        output(chunk) {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data); accessUnits.push(data);
        },
        error(err) { failure = err; },
      });
      encoder.configure(config);
      try {
        for (let first = 0; first < frameCount; first += fps) {
          const count = Math.min(fps, frameCount - first);
          for (let local = 0; local < count; local++) {
            const i = first + local;
            await window.__mv.draw(from+i/fps);
            const frame = new VideoFrame(canvas, {timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
            try { encoder.encode(frame, {keyFrame:local === 0}); } finally { frame.close(); }
            if (encoder.encodeQueueSize > 7) {
              await new Promise(resolve => encoder.addEventListener('dequeue', resolve, {once:true}));
            }
            if (failure) throw failure;
          }
          await encoder.flush();
          if (failure) throw failure;
          if (accessUnits.length !== count) throw new Error('Missing encoded frames');
          const strings = [];
          for (const unit of accessUnits) {
            for(let k=0;k<unit.length;k+=16384) strings.push(String.fromCharCode(...unit.subarray(k,k+16384)));
          }
          accessUnits.length=0;
          await window.writeAccessUnits(btoa(strings.join('')), count);
        }
      } finally {if (encoder.state !== 'closed') encoder.close();}
    }, {from, fps, frameCount});
    await stream.close();
    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', ['-nostdin','-v','error','-fflags','+genpts','-r',String(fps),
        '-f','h264','-i',streamPath,'-ss',String(from),'-t',String(to-from),'-i',audio,
        '-map','0:v:0','-map','1:a:0','-af',`apad=whole_dur=${frameCount/fps}`,'-c:v','copy','-c:a','aac','-b:a','256k',
        '-metadata','title=Rainbow Factory - Rush','-movflags','+faststart',muxedPath],{stdio:'inherit'});
      ff.once('error',reject);ff.once('close',code=>code===0?resolve():reject(new Error('FFmpeg exited with '+code)));
    });
    await rename(muxedPath,out);
  } finally {
    await stream.close();
    await Promise.all([rm(streamPath,{force:true}),rm(muxedPath,{force:true})]);
  }
}
