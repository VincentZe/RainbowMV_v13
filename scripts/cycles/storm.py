"""Double-click entry points. A cache bake can never start a render on completion."""
from pathlib import Path
import argparse
import datetime
import json
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'out/cycles'
OUT = BASE / 'storm'
sys.path.insert(0, str(ROOT / 'scripts'))
from local_paths import tool_path
BLENDER = tool_path('RF_CYCLES_BLENDER', 'blender')
HYTHON = tool_path('RF_HYTHON', 'hython')
COMMANDS = {'00_Check': 'check all', '01_Render_Storm': 'render storm',
            '02_Render_Revisions': 'render revisions', '03_Render_All': 'render all',
            '04_Render_Discharge': 'render discharge', 'Cache_Only': 'bake'}
def install():
    OUT.mkdir(exist_ok=True,parents=True)
    for name,action in COMMANDS.items():
        cmd = f'''@echo off
setlocal
pushd "%~dp0..\\..\\.." || exit /b 1
"{sys.executable}" -B -u scripts\\cycles\\storm.py {action}
set "result=%errorlevel%"
popd
if not "%result%"=="0" echo Stopped. See the log for details.
if not defined RF_NO_PAUSE pause
exit /b %result%
'''
        (OUT/(name+'.cmd')).write_text(cmd, encoding='ascii')

def main():
    p = argparse.ArgumentParser()
    p.add_argument('action',choices=['check','render','install','bake'])
    p.add_argument('shot',nargs='?',default='storm')
    args = p.parse_args()
    if args.action=='install':
        install()
        return
    env=dict(os.environ,PYTHONNOUSERSITE='1',PYTHONDONTWRITEBYTECODE='1',PYTHONUTF8='1')
    if args.action=='bake':
        tmp = BASE/'houdini/temp'
        env['HOUDINI_TEMP_DIR']=str(tmp)
        command = [HYTHON,ROOT/'scripts/houdini/storm_sequence.py']
    else:
        state = BASE/'state'
        tmp=state/'tmp'
        env.update(BLENDER_USER_RESOURCES=str(state), BLENDER_USER_CONFIG=str(state/'config'),
                   BLENDER_USER_SCRIPTS=str(state/'scripts'))
        if args.shot in ('all','storm'):
            index=OUT/'bake.json'
            frames=json.loads(index.read_text())['frames'] if index.exists() else {}
            count=sum(str(f) in frames for f in range(4058,4269))
            print(f'Axiom cache   {count} / 211')
            if count<211:
                print('Cache incomplete. Wait for the active bake. If interrupted, use Cache_Only.cmd.')
                return 2
        command=[BLENDER,'-b','--factory-startup','--disable-autoexec','--python-exit-code','1',
                 '-P',ROOT/'scripts/cycles/storm_queue.py','--','--'+args.action,args.shot]
    tmp.mkdir(parents=True,exist_ok=True)
    env.update(TMP=str(tmp),TEMP=str(tmp))
    logs = OUT/'logs'
    logs.mkdir(parents=True,exist_ok=True)
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    log=logs/(stamp+'-'+args.action+'.log')
    print('Log',log,flush=True)
    with log.open('w',encoding='utf-8') as fd:
        with subprocess.Popen(command,cwd=ROOT,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT,encoding='utf-8',errors='replace') as proc:
            for line in proc.stdout:
                fd.write(line)
                if ' | ' not in line or 'Error' in line:
                    fd.flush()
                    print(line.rstrip(),flush=True)
            return proc.wait()

if __name__=='__main__':
    sys.exit(main())
