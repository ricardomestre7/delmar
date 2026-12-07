import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {activationStore} from './activation-store.mjs';
test('detects distinct concurrent identities and persists across restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'license-test-'));
 try{const file=join(dir,'registry.json'),license={licenseId:randomUUID()},a='a'.repeat(64),b='b'.repeat(64);
 const record=activationStore(file,{windowMs:1000});
 assert.equal((await record(license,a,1000)).duplicate,false);
 assert.equal((await record(license,a,1100)).duplicate,false);
 assert.equal((await activationStore(file,{windowMs:1000})(license,b,1200)).duplicate,true);
 assert.equal((await record(license,b,3000)).duplicate,false);
 await assert.rejects(record(license,'invalid'));
 }finally{await rm(dir,{recursive:true,force:true});}
});
