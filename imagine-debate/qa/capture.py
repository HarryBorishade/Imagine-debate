"""Usage: python qa/capture.py RUN_DIR LOG_NAME compose arguments...
Run from imagine-debate. Refuses to overwrite previous observations."""
import datetime as dt, json, os, pathlib, re, subprocess, sys
folder=pathlib.Path(sys.argv[1]); folder.mkdir(exist_ok=True,parents=True)
path=folder/(sys.argv[2]+'.log')
cmd=['docker','compose','-f','qa/compose.yml',*sys.argv[3:]]
def now():return dt.datetime.now(dt.timezone.utc).isoformat()
with path.open('x',encoding='utf-8') as stream:
    def record(s):
        stream.write(s+'\n');stream.flush()
    record(json.dumps({'start':now(),'command':cmd}))
    proc=subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding='utf-8',errors='replace')
    for line in proc.stdout:
        line=re.sub(r'eyJ[A-Za-z0-9_-]+\.[\w-]+\.[\w-]+','[redacted JWT]',line.rstrip())
        record(line)
        print(line,flush=True)
    rc=proc.wait();record(json.dumps({'end':now(),'exit_code':rc}))
sys.exit(rc)
