// Solo descarga cartografía pública; nunca envía coordenadas del participante.
type Point = [number, number];
type Polygon = Point[][];
type Territory = { department: string; municipality: string };
type Region = Territory & { polygons: Polygon[]; bbox: [number,number,number,number] };
const departments = ['Alta Verapaz','Baja Verapaz','Chimaltenango','Chiquimula','El Progreso','Escuintla','Guatemala','Huehuetenango','Izabal','Jalapa','Jutiapa','Petén','Quetzaltenango','Quiché','Retalhuleu','Sacatepéquez','San Marcos','Santa Rosa','Sololá','Suchitepéquez','Totonicapán','Zacapa'];
export const norm = (v:string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
type Geometry = { type: string; properties?: Record<string,unknown>; arcs?: number[][] | number[][][]; geometries?: Geometry[] };
type Topology = { type: string; transform?: {scale:Point;translate:Point}; arcs:Point[][]; objects:Record<string,Geometry> };
export function decodeTopology(t:Topology):Region[] {
  if(t.type !== 'Topology' || !Array.isArray(t.arcs) || !t.objects) throw Error('Cartografía no válida');
  const decoded = t.arcs.map(arc=>{let x=0,y=0;return arc.map(([a,b]):Point=>{if(!t.transform)return [a,b];x+=a;y+=b;return [x*t.transform.scale[0]+t.transform.translate[0],y*t.transform.scale[1]+t.transform.translate[1]];});});
  function ring(ids:number[]):Point[]{return ids.flatMap((id,i)=>{const a=decoded[id<0?~id:id]; if(!a)throw Error('Arco inválido');const p=id<0?[...a].reverse():a;return i?p.slice(1):p;});}
  const out:Region[]=[];
  function visit(g:Geometry){
    if(g.type==='GeometryCollection'){g.geometries?.forEach(visit);return;}
    const p=g.properties||{};
    const dep=String(p.Departamento??p.DEPARTAMENTO??p.departamento??'');
    const department=departments.find(d=>norm(d)===norm(dep));
    const municipality=String(p.Municipio??p.MUNICIPIO??p.municipio??'').trim();
    if(!department||!municipality||!g.arcs||!['Polygon','MultiPolygon'].includes(g.type))return;
    const polygons=(g.type==='Polygon'?[g.arcs as number[][]]:g.arcs as number[][][]).map(poly=>poly.map(ring));
    let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity;
    for(const poly of polygons)for(const r of poly)for(const [x,y] of r){minx=Math.min(x,minx);miny=Math.min(y,miny);maxx=Math.max(x,maxx);maxy=Math.max(y,maxy);}
    if(Number.isFinite(minx))out.push({department,municipality,polygons,bbox:[minx,miny,maxx,maxy]});
  }
  Object.values(t.objects).forEach(visit);return out;
}
function inside(x:number,y:number,r:Point[]):boolean{let result=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)result=!result;}return result;}
export function classify(regions:Region[], latitude:number, longitude:number):Territory|null {
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return null;
  const matches=regions.filter(r=>longitude>=r.bbox[0]&&longitude<=r.bbox[2]&&latitude>=r.bbox[1]&&latitude<=r.bbox[3]&&r.polygons.some(p=>p.length>0&&inside(longitude,latitude,p[0])&&!p.slice(1).some(h=>inside(longitude,latitude,h))));
  if(matches.length!==1)return null;const {department,municipality}=matches[0];return {department,municipality};
}
const urls=['https://raw.githubusercontent.com/minfin-bi/Mapas-TopoJSON-Guatemala/main/munis.json','https://cdn.jsdelivr.net/gh/minfin-bi/Mapas-TopoJSON-Guatemala@main/munis.json'];
let cached:Promise<Region[]>|undefined;
export function loadRegions():Promise<Region[]>{
  if(!cached)cached=(async()=>{for(const url of urls){try{const r=await fetch(url,{signal:AbortSignal.timeout(5000)});if(!r.ok)continue;const regions=decodeTopology(await r.json() as Topology);if(new Set(regions.map(x=>x.department)).size!==22||new Set(regions.map(x=>`${x.department}/${x.municipality}`)).size<340)continue;return regions;}catch{/* probar fuente alternativa */}}throw Error('Cartografía municipal no disponible');})().catch(e=>{cached=undefined;throw e;});
  return cached;
}
export async function locateTerritory(latitude:number,longitude:number){return classify(await loadRegions(),latitude,longitude);}
export const MIN_COUNT=1;
// Conservamos las claves del reporte para clientes anteriores.
export function countBand(n:number):{band:string;lower:number}|null {
  return Number.isSafeInteger(n) && n >= MIN_COUNT ? {lower:n, band:String(n)} : null;
}
// Barrio declarado, no dirección. Evita etiquetas numéricas, calles y texto libre con datos de vivienda.
export function neighborhoodLabel(value:string):string|null{
  const v=norm(value).replace(/^(barrio|colonia)\s+/,'');
  if(!/^[\p{L}\s-]{2,55}$/u.test(v)||/\b(calle|avenida|casa|lote|telefono|direccion|km|apartamento)\b/.test(v))return null;
  return v.replace(/(^|[\s-])\p{L}/gu,s=>s.toUpperCase());
}

// Nombres administrados de sectores compartidos: admite números y nombres como Calle 8.
// No usar para domicilios individuales ni texto libre de participantes.
export function catalogNeighborhoodName(value:string):boolean {
  const v=norm(value);
  return v.length>=2 && v.length<=55 && /^[\p{L}\p{N}\s-]+$/u.test(v)
    && /\p{L}/u.test(v)
    && !/\b(casa|lote|telefono|direccion|km|apartamento|domicilio)\b/.test(v)
    && !/\d+\s*-\s*\d+/.test(v)
    && v!=='sin barrio registrado';
}
