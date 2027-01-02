const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {groups,spans}=require("../Simulator/renderer/LayerPass");
const {distribution,difference}=require("../Simulator/renderer/LayerProfile");

test("channel groups preserve drawing order and partial tails",()=>{
    const rows=Array.from({length:9},(_,i)=>i);
    for (const [mode,lengths] of [["single",[9]],["rgba",[4,4,1]],["individual",rows.map(()=>1)]]) {
        assert.deepEqual(groups(mode,rows).map(x=>x.length),lengths);
        assert.deepEqual(groups(mode,rows).flat(),rows);
        assert.deepEqual(groups(mode,[]),[]);
    }
    assert.throws(()=>groups("unknown",rows));
});
test("no-glow channels may join either side of a kernel boundary",()=>{
    const runs=values=>spans(values.map(r=>({style:{gain:r?1:0,radius:r||9}})));
    assert.deepEqual(runs([0,8,0,8]),[{first:0,last:4,radius:8}]);
    assert.deepEqual(runs([8,0,5,8]),[{first:0,last:2,radius:8},
        {first:2,last:3,radius:5},{first:3,last:4,radius:8}]);
    assert.deepEqual(runs([0,0]),[{first:0,last:2,radius:0}]);
});
test("profiling reports nearest-rank p95 and RGB error, ignoring alpha",()=>{
    assert.deepEqual(distribution([4,1,2,3]),{median:2.5,p95:4});
    assert.deepEqual(difference([0,2,3,255],[4,1,2,0]),{peak:4,mean:2,over3:1});
});

const development=process.env.GITHUB_EVENT_NAME==="push" && process.env.GITHUB_REF==="refs/heads/development";
const enabled=process.env.CARTESGRAPH_LAYERS==="1" || (development &&
    JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,"utf8")).head_commit?.message?.includes("[layers]"));
test("compare three WebGL paths on matched layers and cameras",{
    skip:enabled?false:"Opt in with CARTESGRAPH_LAYERS=1",timeout:280000
},require("../benchmarks/run").layers);
