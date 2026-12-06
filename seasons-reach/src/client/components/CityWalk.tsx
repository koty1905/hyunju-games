import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { CHARACTER_IDS, type CharacterId } from "../../shared/schema";
import { CHARACTERS } from "../../data/characters";
import { illustrationUrl } from "../lib/assets";
import { LANDMARKS, STREET_PROPS, groundAt, nearestCell, project, route, walkable, type Point, type Landmark } from "../lib/cityWalk";
import { CityGround } from "./CityGround";
import { useReducedMotion } from "./SceneDepth";

type Party = Record<CharacterId, Point>;
const initial: Party = { seoyeon: LANDMARKS[0].door, jiwoo: LANDMARKS[1].door, harin: LANDMARKS[4].door, doyoon: LANDMARKS[2].door };
const directions = {
  ArrowLeft: [-0.5, 0.5], ArrowUp: [-0.5, -0.5], ArrowDown: [0.5, 0.5], ArrowRight: [0.5, -0.5],
} as const;
const directionLabels = { ArrowLeft: "왼쪽", ArrowUp: "위", ArrowDown: "아래", ArrowRight: "오른쪽" };
type Direction = keyof typeof directions;

function nearbyDoor(pos: Point) {
  return LANDMARKS.find(l => Math.hypot(l.door.x - pos.x, l.door.z - pos.z) < 0.8);
}

export function CityWalk({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [actor, setActor] = useState<CharacterId>("seoyeon");
  const [party, setParty] = useState<Party>(initial);
  const [trip, setTrip] = useState<{ actor: CharacterId; steps: Point[]; destination?: Landmark } | null>(null);
  const [arrival, setArrival] = useState("");
  const [zoom, setZoom] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const positions = useRef(party);
  const stride = useRef({ distance: 0, flip: false, back: false });
  const reduced = useReducedMotion();

  function travel(to: Point, destination?: Landmark) {
    if (destination) onSelect(destination.id);
    const others = CHARACTER_IDS.filter(id => id !== actor).map(id => positions.current[id]);
    const steps = route(positions.current[actor], nearestCell(to, others));
    if (!steps.length) return;
    setArrival("");
    setTrip({ actor, steps, destination });
  }

  useEffect(() => {
    if (!trip) return;
    const { actor: moving, steps, destination } = trip;
    let pos = positions.current[moving];
    let index = 0;
    let prev: number | null = null;
    let frame = 0;
    const update = () => {
      const next = { ...positions.current, [moving]: pos };
      positions.current = next;
      setParty(next);
    };
    function tick(now: number) {
      const last = pos;
      // Use RAF's own clock. Its first timestamp can precede the effect setup.
      let allowance = prev === null ? 0 : Math.min(Math.max(now - prev, 0) / 1000, 0.08) * 4.2;
      prev = now;
      if (reduced) {
        pos = steps[steps.length - 1];
        index = steps.length;
      }
      while (index < steps.length) {
        const goal = steps[index], dx = goal.x - pos.x, dz = goal.z - pos.z;
        const distance = Math.hypot(dx, dz);
        if (distance > allowance) {
          pos = { x: pos.x + dx / distance * allowance, z: pos.z + dz / distance * allowance };
          break;
        }
        pos = goal;
        allowance -= distance;
        index++;
      }
      const dx = pos.x - last.x, dz = pos.z - last.z;
      if (dx || dz) {
        stride.current = { distance: stride.current.distance + Math.hypot(dx,dz), flip: dx-dz < 0, back: dx+dz < 0 };
      }
      update();
      if (index < steps.length) frame = requestAnimationFrame(tick);
      else {
        const place = destination ?? nearbyDoor(pos);
        if (place) onSelect(place.id);
        setArrival(CHARACTERS[moving].name.slice(1) + (place ? " · " + place.label + " 도착" : " · 산책길 도착"));
        setTrip(null);
      }
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [trip, reduced, onSelect]);

  function clickFloor(e: MouseEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const tile = groundAt(p.x, p.y);
    if (tile.x < 0 || tile.x > 13 || tile.z < 0 || tile.z > 9 || !walkable(nearestHalf(tile))) return;
    svg.current?.focus({ preventScroll: true });
    travel(tile);
  }
  function nudge(key: Direction) {
    const p = nearestCell(positions.current[actor]);
    const [dx,dz] = directions[key];
    const to = { x: p.x + dx, z: p.z + dz };
    if (walkable(to) && (walkable({ x: to.x, z: p.z }) || walkable({ x: p.x, z: to.z }))) travel(to);
  }
  function arrow(e: KeyboardEvent) {
    if (!Object.hasOwn(directions, e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat && trip) return;
    nudge(e.key as Direction);
  }
  const destination = trip?.steps.at(-1);
  const mark = destination && project(destination);
  const objects = [
    ...STREET_PROPS.map((prop,i) => {
      const p = project(prop);
      return { key: "prop-"+i, depth: prop.x+prop.z, node:
        <image href={illustrationUrl("map-"+prop.kind)} x={p.x-prop.height*.85} y={p.y-prop.height}
          width={prop.height*1.7} height={prop.height} preserveAspectRatio="xMidYMax meet" pointerEvents="none" aria-hidden="true" /> };
    }),
    ...LANDMARKS.map((l) => {
      const p = project(l);
      return { key: l.id, depth: l.x + l.z + 0.9, node:
        <image href={illustrationUrl("map-" + l.id)} x={p.x-l.width/2} y={p.y+24-l.height} width={l.width} height={l.height}
          preserveAspectRatio="xMidYMax meet" onClick={(e) => { e.stopPropagation(); travel(l.door, l); }} className="city-building" aria-hidden="true" /> };
    }),
    ...CHARACTER_IDS.map((id) => {
      const p = project(party[id]);
      const active = actor === id;
      const walking = trip?.actor === id;
      const gait = stride.current;
      const column = [0,1,2,1][Math.floor(gait.distance / 0.55) % 4];
      return { key: id, depth: party[id].x + party[id].z, node:
        <g transform={`translate(${p.x} ${p.y})`} data-walker={id} data-walking={walking} pointerEvents="none">
          <ellipse rx={active ? 12 : 8} ry={active ? 5 : 3.5} fill={active ? "#ffe8bd" : "#413b43"} opacity={active ? .92 : .28} stroke={active ? "#b86956" : "none"} strokeWidth="1.5" />
          {walking && !reduced ? <g transform={gait.flip ? "scale(-1 1)" : undefined}>
            <svg x="-17" y="-51" width="34" height="51" viewBox={`${column*96} ${gait.back ? 144 : 0} 96 144`} overflow="hidden">
              <image href={illustrationUrl("stride-" + id)} width="288" height="288" />
            </svg>
          </g> : <image href={illustrationUrl("walk-" + id)} x="-20" y="-50" width="40" height="50" preserveAspectRatio="xMidYMax meet" />}
        </g> };
    }),
  ].sort((a,b) => a.depth-b.depth);
  return <section className="city-explore" aria-label="윤서시 산책 지도" onKeyDown={arrow}>
    <div className="city-map-scroll">
      <div className={"city-board" + (zoom ? " city-zoomed" : "")}>
        <svg ref={svg} viewBox="0 0 800 510" role="group" aria-label="윤서시 지도. 길을 누르거나 방향키로 걸어 보세요." tabIndex={0}
          data-testid="walk-map" onClick={clickFloor}>
          <CityGround />
          {mark && <g aria-hidden="true" fill="none" stroke="#9e5648" pointerEvents="none">
            <polyline points={trip!.steps.map((step) => { const q = project(step); return q.x + "," + q.y; }).join(" ")} strokeWidth="2.5" strokeDasharray="1 6" strokeLinecap="round"/>
            <ellipse cx={mark.x} cy={mark.y} rx="9" ry="4" strokeWidth="2" />
          </g>}
          {objects.map((obj) => <g key={obj.key}>{obj.node}</g>)}
        </svg>
        {LANDMARKS.map((l) => {
          const p = project(l);
          return <button key={l.id} type="button" data-testid={"pin-"+l.id} aria-pressed={selected === l.id}
            className="city-pin" style={{left: p.x/8 + "%", top: (p.y+24-l.height)/5.1+"%"}} onClick={() => travel(l.door, l)}>{l.label}</button>;
        })}
      </div>
    </div>
    <div className="city-controls">
      <div className="city-walkers" role="group" aria-label="산책할 인물">
        {CHARACTER_IDS.map((id) => <button type="button" key={id} aria-pressed={actor === id} data-testid={"walker-"+id}
          onClick={() => {
            setTrip(null);
            setActor(id);
            setArrival("");
            const place = nearbyDoor(positions.current[id]);
            if (place) onSelect(place.id);
          }}>
          <img src={illustrationUrl(id+"-default")} alt="" /><span>{CHARACTERS[id].name.slice(1)}</span>
        </button>)}
      </div>
      <div className="city-arrows" role="group" aria-label="산책 방향">
        {(Object.keys(directions) as Direction[]).map((k,i) => <button type="button" key={k} aria-label={directionLabels[k]+"으로 걷기"} onClick={() => nudge(k)}>{["←","↑","↓","→"][i]}</button>)}
        <button type="button" className="city-zoom" aria-pressed={zoom} aria-label="지도 확대" onClick={() => setZoom(!zoom)}>{zoom ? "−" : "＋"}</button>
      </div>
    </div>
    <p className="city-help" aria-live="polite">{arrival || (trip ? CHARACTERS[actor].name.slice(1)+" · 걷는 중" : "인물을 고른 뒤 길이나 장소를 눌러 걸어 보세요.")}</p>
  </section>;
}

function nearestHalf(p: Point) {
  return { x: Math.round(p.x*2)/2, z: Math.round(p.z*2)/2 };
}
