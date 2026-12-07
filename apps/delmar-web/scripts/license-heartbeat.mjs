import {randomBytes} from 'node:crypto';
import {hostname} from 'node:os';
import {createHash} from 'node:crypto';
const {MINHA_REDE_ACTIVATION_URL:url,MINHA_REDE_LICENSE:token,MINHA_REDE_INSTALLATION_ID:installationId,MINHA_REDE_DOMAIN:domain}=process.env;
if(!url||!token||!installationId||!domain)throw Error('Missing activation configuration');
const endpoint=new URL('/v1/heartbeat',url);
if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password)throw Error('HTTPS required');
const instanceId=createHash('sha256').update(hostname()+':'+randomBytes(32).toString('hex')).digest('hex');
async function heartbeat(){
 try{const res=await fetch(endpoint,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({installationId,domain:domain.toLowerCase(),instanceId}),signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();console.log(JSON.stringify({event:'license-heartbeat',duplicate:data.duplicate===true,at:new Date().toISOString()}));}
 catch{console.warn(JSON.stringify({event:'license-heartbeat-unavailable',at:new Date().toISOString()}));}
}
for(;;){await heartbeat();await new Promise(resolve=>setTimeout(resolve,300000));}
