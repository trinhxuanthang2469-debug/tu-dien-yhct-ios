// Hạ nhóm huyệt gáy xuống dưới xương chẩm, nắn đường kinh theo, chiếu lại lên mặt da.  node scripts/sua_huyet_gay.js www/index.html [ghi]
const fs=require('fs');const {mesh}=require('./doc_mesh.js');const F=process.argv[2];let s=fs.readFileSync(F,'utf8');
const skin=mesh(s,'MESH3D'),P=skin.P,I=skin.I;
const K='var MODEL_GEO = ';const i=s.indexOf(K)+K.length;let e=s.indexOf('\n',i);const raw=s.slice(i,e),semi=raw.trimEnd().endsWith(';');const geo=JSON.parse(raw.trim().replace(/;$/,''));
if(geo.points.GB20.R.p[1]<1.585){console.log('đã sửa rồi');process.exit()}
// tam giác vùng đầu cổ
const T=[];for(let t=0;t<I.length;t+=3){const ys=[P[I[t]*3+1],P[I[t+1]*3+1],P[I[t+2]*3+1]];if(Math.max(...ys)>1.48&&Math.min(...ys)<1.68)T.push([I[t],I[t+1],I[t+2]])}
const v=k=>[P[k*3],P[k*3+1],P[k*3+2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const ZC=-0.02;
function ray(y,dx,dz,x0=0){const o=[x0,y,ZC],d=[dx,0,dz];let best=0,n=null;for(const [a,b,c] of T){const A=v(a),e1=sub(v(b),A),e2=sub(v(c),A),h=cr(d,e2),q=dt(e1,h);if(Math.abs(q)<1e-12)continue;const f=1/q,ss=sub(o,A),u=f*dt(ss,h);if(u<-1e-6||u>1+1e-6)continue;const w=cr(ss,e1),vv=f*dt(d,w);if(vv<-1e-6||u+vv>1+1e-6)continue;const t=f*dt(e2,w);if(t>best){best=t;const m=cr(e1,e2),L=Math.hypot(...m);n=m.map(x=>x/L)}}if(n&&(n[0]*dx+n[2]*dz)<0)n=n.map(x=>-x);return best?{t:best,n}:null}
const M=[[1.46,1.46],[1.5725,1.536],[1.5965,1.552],[1.6195,1.599],[1.66,1.66]];
const f=y=>{if(y<=M[0][0]||y>=M[4][0])return y;for(let k=1;k<M.length;k++)if(y<=M[k][0]){const [a,b]=M[k-1],[c,d]=M[k];return b+(y-a)/(c-a)*(d-b)}};
const w=(x,z)=>Math.max(0,Math.min(1,(-0.035-z)/0.025));
function move(p){const [x,y,z]=p,k=w(x,z);if(!k)return null;const y2=y+(f(y)-y)*k;if(Math.abs(y2-y)<1e-5)return null;const a=ray(y,0,-1,x),b=ray(y2,0,-1,x);if(!a||!b||b.t<.012)return null;const t=b.t+Math.max(-.002,Math.min(.004,(ZC-z)-a.t)*1);const R=q=>Math.round(q*1e5)/1e5;return{p:[R(x),R(y2),R(ZC-t)],n:b.n.map(q=>Math.round(q*1e4)/1e4)}}
const doi=[];for(const [c,o] of Object.entries(geo.points))for(const [sd,g] of Object.entries(o)){if(!g||!g.p)continue;const m=move(g.p);if(m){doi.push([c,sd,g.p.join(' '),m.p.join(' ')]);g.p=m.p;if(g.n)g.n=m.n}}
let nv=0;for(const arr of Object.values(geo.paths))for(const q of arr)for(let k=0;k<q.pts.length;k+=3){const m=move(q.pts.slice(k,k+3));if(m){q.pts[k]=m.p[0];q.pts[k+1]=m.p[1];q.pts[k+2]=m.p[2];nv++}}
// làm mượt đoạn đường kinh vùng gáy, giữ nguyên các đỉnh trùng huyệt
const H=[];for(const o of Object.values(geo.points))for(const g of Object.values(o))if(g&&g.p)H.push(g.p);
const gan=p=>H.some(h=>Math.hypot(h[0]-p[0],h[1]-p[1],h[2]-p[2])<.0045);
for(const arr of Object.values(geo.paths))for(const q of arr){const n=q.pts.length/3,V=[];for(let k=0;k<n;k++)V.push(q.pts.slice(k*3,k*3+3));
 const vung=p=>p[1]>1.47&&p[1]<1.665&&p[2]<-.025&&Math.abs(p[0])<.066,tu=V.map((p,k)=>k>0&&k<n-1&&vung(p)&&!gan(p));if(!tu.some(Boolean))continue;
 for(let it=0;it<60;it++){const W=V.map(p=>p.slice());for(let k=1;k<n-1;k++)if(tu[k])for(let c=0;c<3;c++)V[k][c]=(W[k-1][c]+W[k+1][c])/2*.6+W[k][c]*.4}
 for(let k=0;k<n;k++)if(tu[k]){const [x,y,z]=V[k],r=Math.hypot(x,z-ZC),a=ray(y,x/r,(z-ZC)/r);if(a){const t=a.t+.003;V[k]=[x/r*t,y,ZC+(z-ZC)/r*t]}for(let c=0;c<3;c++)q.pts[k*3+c]=Math.round(V[k][c]*1e5)/1e5}}
console.log(doi.map(r=>r.join('  ')).join('\n'),'\nđỉnh đường kinh:',nv);
if(process.argv[3]){fs.writeFileSync(F,s.slice(0,i)+JSON.stringify(geo)+(semi?';':'')+s.slice(e));console.log('đã ghi')}
