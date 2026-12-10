import {spawn,spawnSync} from 'node:child_process';
import {key} from './keys.mjs';
const web = process.argv[2]==='web';
const options={cwd:web?'/app/frontend':'/app/backend',stdio:'inherit',env:{...process.env,
  SUPABASE_SERVICE_ROLE_KEY:key('service_role'),NEXT_PUBLIC_SUPABASE_URL:'http://gateway:8000',
  NEXT_PUBLIC_SUPABASE_ANON_KEY:key('anon'),NEXT_PUBLIC_SOCKET_URL:'http://backend:4000',
  NEXT_FONT_GOOGLE_MOCKED_RESPONSES:'/app/qa/fonts.cjs',NEXT_PUBLIC_GA_MEASUREMENT_ID:'G-QAFIXTURE00'}};
if(web){const build=spawnSync('node',['node_modules/next/dist/bin/next','build','--webpack'],options);if(build.status!==0)process.exit(build.status??1);}
const child=spawn('node',web?['node_modules/next/dist/bin/next','start','-H','0.0.0.0','-p','3000']:['dist/socketServer.js'],options);
process.on('SIGTERM',()=>child.kill('SIGTERM'));
child.on('exit',code=>process.exit(code??1));
