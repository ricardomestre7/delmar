import 'server-only';
import {createPublicKey,verify} from 'node:crypto';
export type License={version:1;licenseId:string;installationId:string;domain:string;product:'minha-rede';edition:'managed'|'standalone';issuedAt:number;expiresAt:number|null};
export function verifyLicense(token:string,publicKey:string,installationId:string,domain:string,now=Date.now()):License|null{
 try{
 if(token.length>8192)return null;
 const parts=token.split('.');if(parts.length!==2||parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p)))return null;
 const payload=Buffer.from(parts[0],'base64url'),signature=Buffer.from(parts[1],'base64url');
 const key=createPublicKey(publicKey);if(key.asymmetricKeyType!=='ed25519'||signature.length!==64||!verify(null,payload,key,signature))return null;
 const d=JSON.parse(payload.toString('utf8')) as License;
 if(d.version!==1||d.product!=='minha-rede'||!['managed','standalone'].includes(d.edition)||typeof d.licenseId!=='string'||!d.licenseId||!installationId||d.installationId!==installationId||!domain||d.domain!==domain.toLowerCase()||!Number.isSafeInteger(d.issuedAt)||d.issuedAt>now)return null;
 if(d.expiresAt===null){if(d.edition!=='standalone')return null;}else if(!Number.isSafeInteger(d.expiresAt)||d.expiresAt<=now||d.expiresAt<=d.issuedAt)return null;
 return d;
 }catch{return null;}
}
