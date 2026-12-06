import { memo } from "react";
import { project } from "../lib/cityWalk";

function groundRect(x: number, z: number, endX: number, endZ: number) {
  return [[x,z],[endX,z],[endX,endZ],[x,endZ]].map(([x,z]) => {
    const p = project({ x, z });
    return p.x + "," + p.y;
  }).join(" ");
}

function patch(x: number, z: number, endX: number, endZ: number, fill: string) {
  return <polygon points={groundRect(x,z,endX,endZ)} fill={fill} />;
}

const paving = Array.from({ length: 13 * 9 }, (_, i) => {
  const x = i % 13, z = Math.floor(i / 13);
  return <polygon key={i} points={groundRect(x,z,x+1,z+1)} fill={(i * 37 % 13) < 3 ? "#e7c99f" : "#dec097"} fillOpacity={(i % 3) * 0.09} stroke="#775f65" strokeOpacity=".17" strokeWidth=".7" />;
});

export const CityGround = memo(function CityGround() {
  const railStart = project({ x: 9, z: 3.95 });
  const railEnd = project({ x: 11.1, z: 3.95 });
  return <g aria-hidden="true" pointerEvents="none">
    <defs>
      <linearGradient id="town-paving" x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#d7b898" /><stop offset="1" stopColor="#a19891" />
      </linearGradient>
      <linearGradient id="town-river" x1="0" y1="1" x2="1" y2="0">
        <stop stopColor="#4c888d" /><stop offset=".62" stopColor="#719a9b" /><stop offset="1" stopColor="#a2b6b3" />
      </linearGradient>
      <pattern id="town-water" width="45" height="23" patternUnits="userSpaceOnUse">
        <path d="M2 10q5 2 13 0m10 9q5 1 9-1" stroke="#e3d8c3" opacity=".49" strokeWidth="1.3" fill="none" />
      </pattern>
    </defs>
    <polygon points={groundRect(0,0,13,9)} fill="#5b525d" transform="translate(0 11)" />
    <polygon points={groundRect(0,0,13,9)} fill="url(#town-paving)" stroke="#dfc6a8" strokeWidth="2" />
    {paving}
    {patch(.25,.3,8.9,2.6,"#b1ad89")}
    {patch(.25,6.45,5.85,8.7,"#c2a592")}
    {patch(7,5.3,9,8.8,"#a1ac87")}
    {patch(11.3,.2,12.8,3,"#acb492")}
    {patch(.25,3.5,12.8,5.4,"#dac4aa")}
    {patch(3,0.2,4.05,8.8,"#d7c0a5")}
    {patch(9.05,0,11,9,"#8c8179")}
    {patch(9.18,0,10.88,9,"url(#town-river)")}
    {patch(9.18,0,10.88,9,"url(#town-water)")}
    {patch(9,3.95,11.13,5.05,"#846862")}
    {Array.from({ length: 11 }, (_, i) => <polygon key={i} points={groundRect(9+i*0.19,3.95,9.16+i*0.19,5.05)} fill={i%2 ? "#cbab88" : "#b99b7f"}/>)}
    {[9,9.7,10.4,11.1].map((x) => {
      const p = project({ x, z: 3.95 });
      return <path key={x} d={`M${p.x},${p.y}v-8`} stroke="#66565b" strokeWidth="2.8"/>;
    })}
    <line x1={railStart.x} y1={railStart.y - 8} x2={railEnd.x} y2={railEnd.y - 8} stroke="#786663" strokeWidth="2" />
  </g>;
});
