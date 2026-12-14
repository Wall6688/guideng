'use strict';
// Store each transparent atlas unchanged in a local script. This lets the
// browser-only game sample garment pixels even when launched via file://.
const fs=require('node:fs'),path=require('node:path');
const [,,...args]=process.argv;
if(!args.length||args.length%2)throw Error('Supply pairs: n sheet.png ne sheet.png …');
for(let i=0;i<args.length;i+=2){
 const k=args[i],data=fs.readFileSync(args[i+1]);
 if(!['n','ne','e','se','s','idle'].includes(k))throw Error(k);
 if(data.readUInt32BE(0)!==0x89504e47||data.readUInt32BE(16)!==1448||data.readUInt32BE(20)!==1086||data[25]!==6)throw Error('Expected RGBA 1448x1086 '+k);
 const name='dir-'+k;
 const dest=path.join(__dirname,'../app/art/actors-'+name+'.js');
 fs.writeFileSync(dest,'window.__guidengSprite("'+name+'","data:image/png;base64,'+data.toString('base64')+'");\n',{flag:'wx'});
 console.log(name,data.length)
}
