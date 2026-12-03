import assert from 'node:assert/strict';
import {decodeTopology,classify,countBand,neighborhoodLabel} from '../src/modules/geografia/territory.ts';
const topology={type:'Topology',transform:{scale:[1,1],translate:[-91,13]},arcs:[[[0,0],[2,0],[0,2],[-2,0],[0,-2]],[[0.5,0.5],[0.5,0],[0,0.5],[-0.5,0],[0,-0.5]]],objects:{municipios:{type:'GeometryCollection',geometries:[{type:'Polygon',properties:{Departamento:'El Progreso',Municipio:'Prueba ficticia'},arcs:[[0],[1]]}]}}};
const regions=decodeTopology(topology);
assert.equal(regions.length,1);
assert.deepEqual(classify(regions,14.5,-90.5),{department:'El Progreso',municipality:'Prueba ficticia'});
assert.equal(classify(regions,13.75,-90.25),null); // hueco interior
assert.equal(classify(regions,10,-90),null);
assert.equal(classify(regions,NaN,-90),null);
assert.equal(countBand(9),null);
assert.deepEqual(countBand(10),{lower:10,band:'10–19'});
assert.deepEqual(countBand(24),{lower:20,band:'20–29'});
assert.equal(neighborhoodLabel('Barrio Minerva'),'Minerva');
assert.equal(neighborhoodLabel('Calle 8'),null);
console.log('10 pruebas de cartografía sintética, agrupación y normalización correctas.');
