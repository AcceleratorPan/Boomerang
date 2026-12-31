import {islandGeometry} from './island.js'
import {floorImage} from './floor.js'

self.onmessage=({data:i})=>{
  const geometry=islandGeometry(i)
  geometry.computeBoundingSphere()
  const {index,attributes,boundingSphere}=geometry
  const arrays={index:index.array}
  for(const [name,attr] of Object.entries(attributes)) arrays[name]=attr.array
  const floor=floorImage(i)
  postMessage({i,arrays,floor,boundingSphere},[floor,...Object.values(arrays).map(a=>a.buffer)])
}
