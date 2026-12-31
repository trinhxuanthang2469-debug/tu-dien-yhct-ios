exports.mesh=(s,name)=>{let i=s.indexOf('var '+name+' = ');i+=('var '+name+' = ').length;let e=s.indexOf('\n',i);if(e<0)e=s.length;const j=JSON.parse(s.slice(i,e).trim().replace(/;$/,''));
const buf=t=>{const b=Buffer.from(t,'base64');return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};const q=new Int16Array(buf(j.v)),P=new Float32Array(q.length);
for(let k=0;k<q.length;k++)P[k]=j.lo[k%3]+(q[k]+32768)/65535*(j.hi[k%3]-j.lo[k%3]);const I=j.i32?new Uint32Array(buf(j.f)):new Uint16Array(buf(j.f));return{P,I,j}};
