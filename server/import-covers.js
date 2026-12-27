// risale_kutuphanesi/kapaklar/ (Türkçe) ve kapaklar_ind/ (Endonezyaca) klasörlerindeki resimleri
// kitapların kapağı yapar.
//
//   npm run kapak-aktar                       -> yalnızca o kapağı olmayan kitaplar
//   npm run kapak-aktar -- --ustune-yaz       -> var olan kapakların yerine de klasördekini koyar
//   npm run kapak-aktar -- sozler ramazan     -> yalnızca seçilen kitaplar
//   npm run kapak-aktar -- --ind               -> yalnızca Endonezyaca kapaklar (--tr: yalnızca Türkçe)
import './env.js';
import { importCoverFolder, summarizeCovers } from './lib/cover-import.js';

const args = process.argv.slice(2);
const overwrite = args.includes('--ustune-yaz');
const only = args.filter((a) => !a.startsWith('--'));
const langs = args.includes('--ind') ? ['ind'] : args.includes('--tr') ? ['tr'] : ['tr', 'ind'];

console.log(`Kapaklar aktarılıyor${overwrite ? ' (üzerine yazarak)' : ''}…`);
const results = [];
for (const lang of langs) results.push(await importCoverFolder({ overwrite, only, lang }));
console.log(summarizeCovers(results).join('\n'));
if (!overwrite && results.some((r) => r.kept.length)) {
  console.log('\nVar olan kapakların yerine klasördekini koymak için:  npm run kapak-aktar -- --ustune-yaz');
}
