import {createHmac} from 'node:crypto';
export function key(role) {
  const part = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const header = part({alg:'HS256',typ:'JWT'});
  const body = part({role,iss:'supabase',iat:1700000000,exp:2200000000});
  return [header,body,createHmac('sha256',process.env.QA_SIGNING_SECRET).update(header+'.'+body).digest('base64url')].join('.');
}
