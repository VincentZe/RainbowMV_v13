from pathlib import Path
import numpy as np, subprocess,json,cv2
root = Path(__file__).resolve().parents[2]
d = root / 'out/match/w19'
sheet=np.zeros((3*292,3*480,3),np.uint8)
for i,(shot,count,times) in enumerate([('forge',156,[108.433,109.1,111.4667]),('reactor',240,[128.45,130.68,132.34]),('compute',270,[206.56,209.52,214.6])]):
    m=json.loads((d/shot/'settings.json').read_text())
    for suffix in ['clean','fx']:
        p = d / f"{shot}_{m['start']}_{m['end']}_{suffix}.mp4"
        report=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',str(p)]))
        video,audio=report['streams']
        actual=(video['width'],video['height'],video['avg_frame_rate'],int(video['nb_read_frames']),float(video['start_time']),float(video['duration']),int(audio['sample_rate']),float(audio['start_time']),float(audio['duration']))
        print(p.name,actual,flush=True)
        assert actual==(1920,1080,'30/1',count,0,count/30,48000,0,count/30)
        def audio_samples(*args):
            raw=subprocess.check_output(['ffmpeg','-loglevel','error',*args,'-vn','-ar','8000','-ac','1','-f','s16le','-'])
            return np.frombuffer(raw,np.int16)
        a=audio_samples('-i',str(p))
        b=audio_samples('-ss',str(m['start']),'-t',str(count/30),'-i',str(root / 'assets/audio/rainbow.mp3'))
        corr=np.corrcoef(a[:len(b)],b)[0,1]
        print('music correlation',corr,flush=True)
        assert corr>.975
    cap=cv2.VideoCapture(str(p))
    for j,t in enumerate(times):
        frame=round((t-m['start'])*30)
        cap.set(cv2.CAP_PROP_POS_FRAMES,frame)
        ok,img=cap.read()
        assert ok
        y,x=i*292,j*480
        sheet[y:y+270,x:x+480]=cv2.resize(img,(480,270),interpolation=cv2.INTER_AREA)
        cv2.putText(sheet,shot.upper()+'    %.2fs'%(m['start']+frame/30),(x+9,y+286),cv2.FONT_HERSHEY_SIMPLEX,.42,(214,218,226),1,cv2.LINE_AA)
    cap.release()
cv2.imwrite(str(d/'overview.jpg'),sheet,[cv2.IMWRITE_JPEG_QUALITY,96])
