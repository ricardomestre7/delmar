import {createServer} from 'node:http';
import {createPublicKey,verify} from 'node:crypto';
import {activationStore} from './activation-store.mjs';
const key=createPublicKey(process.env.LICENSE_PUBLIC_KEY||'');
if(key.asymmetricKeyType!=='ed25519')throw Error('Ed25519 required');
const record=activationStore(process.env.ACTIVATION_FILE||'./data/activations.json');
function authenticate(token){
 if(typeof token!=='string'||token.length>8192)return null;
 try{const p=token.split('.');if(p.length!==2)return null;const payload=Buffer.from(p[0],'base64url');if(!verify(null,payload,key,Buffer.from(p[1],'base64url')))return null;
 const d=JSON.parse(payload);const now=Date.now();
 if(d.version!==1||d.product!=='minha-rede'||!['managed','standalone'].includes(d.edition)||!Number.isSafeInteger(d.issuedAt)||d.issuedAt>now||typeof d.installationId!=='string'||typeof d.domain!=='string'||!/^[a-f0-9-]{36}$/.test(d.licenseId))return null;
 if(d.expiresAt===null?d.edition!=='standalone':!Number.isSafeInteger(d.expiresAt)||d.expiresAt<=now||d.expiresAt<=d.issuedAt)return null;
 return d;}catch{return null;}
}
const server=createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 if(req.method==='GET'&&req.url==='/health')return send(200,{ok:true});
 if(req.method!=='POST'||req.url!=='/v1/heartbeat')return send(404,{error:'Not found'});
 const license=authenticate(req.headers.authorization?.replace(/^Bearer /,''));
 if(!license)return send(401,{error:'Invalid license'});
 try{let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>4096){send(413,{error:'Too large'});return;}}
 const d=JSON.parse(raw);if(d.installationId!==license.installationId||d.domain!==license.domain||typeof d.instanceId!=='string'||!/^[a-f0-9]{64}$/.test(d.instanceId))return send(400,{error:'Invalid identity'});
 return send(200,await record(license,d.instanceId));
 }catch{return send(503,{error:'Heartbeat unavailable'});}
});
server.requestTimeout=10000;server.headersTimeout=5000;
server.listen(Number(process.env.PORT||8080),'0.0.0.0');
