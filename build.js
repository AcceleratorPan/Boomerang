import {build} from 'esbuild'

// Inline the worker so the game still opens directly from file://.
const opts={bundle:true,minify:true}
const worker=await build({...opts,entryPoints:['src/island.worker.js'],write:false})
await build({...opts,entryPoints:['src/main.js'],outfile:'assets/game.js',
  define:{ISLAND_WORKER:JSON.stringify(worker.outputFiles[0].text)}})
