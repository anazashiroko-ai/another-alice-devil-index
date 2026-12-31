'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
function build(){
 const catalog=JSON.parse(read('../dist/devils.json')),registry=JSON.parse(read('../dist/engine-status.json'));
 const E=require('../battle-engine/src/kei_unified_engine_v0_4_8.js');
 const create=require('./src/planner.js');
 const planner=create(E,catalog,registry);
 if(planner.rows.some(r=>r.reason==='図鑑とモデルの差異'))throw Error('図鑑と戦闘モデルのID・能力・属性・DPを再確認してください');
 const json=v=>JSON.stringify(v).replace(/</g,'\\u003c');
 const parts=[
  ...['kei_battle_engine_v0_2','kei_batch_rules_0048','kei_unified_engine_v0_4_8'].map(f=>read('../battle-engine/src/'+f+'.js')),
  'const builderCatalog='+json(catalog)+';\nconst builderRegistry='+json(registry)+';\nconst builderRevision="提案版 2.3.3";',
  read('src/planner.js'),read('src/status.js'),read('src/status-image.js'),read('src/status-ui.js'),read('src/ui.js')
 ];
 if(parts.some(s=>/<\/script/i.test(s)))throw Error('Unsafe script boundary');
 return read('src/template.html').replace('<!-- INLINE -->',()=>parts.map(s=>'<script>'+s+'</script>').join('\n'));
}
module.exports=build;
if(require.main===module){
 const result=build();
 if(process.argv.includes('--check')){
  if(read('index.html')!==result)throw Error('Run node table-builder/build.cjs to refresh the standalone tool');
 }else fs.writeFileSync(path.join(__dirname,'index.html'),result);
 console.log('Table builder OK:',Buffer.byteLength(result),'bytes');
}
