// Packs the stored piles (made with sand.js in Node, see NOTES) into data.js, 2 bits a square.
// node build_data.js id256.bin id523.bin heap1m.bin   (each a byte per square, heights 0..3)
const fs=require('fs');
function pack(buf){const out=Buffer.alloc(Math.ceil(buf.length/4));for(let i=0;i<buf.length;i++)out[i>>2]|=(buf[i]&3)<<((i&3)*2);return out.toString('base64');}
const [a,b,c]=process.argv.slice(2).map(f=>fs.readFileSync(f));
const side=x=>Math.round(Math.sqrt(x.length));
const js=`// Stored piles, 2 bits per square (low bits first), row by row. Made by build_data.js.
window.SandData={
 id256:{n:${side(a)},d:"${pack(a)}"},
 id523:{n:${side(b)},d:"${pack(b)}"},
 heap1m:{grains:1000000,m:${side(c)},d:"${pack(c)}"}
};
`;
fs.writeFileSync(__dirname+'/data.js',js);console.log(js.length);
