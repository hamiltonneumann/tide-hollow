/* The building-plot outline (a dark frame with corner ticks) used to show where things go. */
import * as THREE from 'three';
import { scene } from './scene';

/* placing your house: a see-through preview that faces the camera, an outline on the ground, then a confirm */
export function makePlot(W: number,D: number,N=14){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x111111});
 for(const[x,z,w,d]of[[0,-D/2,W+.08,.08],[0,D/2,W+.08,.08],[-W/2,0,.08,D],[W/2,0,.08,D]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,.03,d),m);b.position.set(x,0,z);g.add(b)}
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.1,depthWrite:false}));fill.rotation.x=-Math.PI/2;g.add(fill);g.userData.fill=fill;
 const pts=[];for(let i=-N/2;i<=N/2;i++){pts.push(i,0,-N/2,i,0,N/2,-N/2,0,i,N/2,0,i)}const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
 const grid=new THREE.LineSegments(gg,new THREE.LineBasicMaterial({color:0x3a2342,transparent:true,opacity:.22,depthWrite:false}));grid.position.y=-.01;g.add(grid);
 g.visible=false;scene.add(g);return g}
