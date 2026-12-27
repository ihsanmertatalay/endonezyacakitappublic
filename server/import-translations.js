// endonezyaca_ceviri/ klasöründeki çevirileri veritabanına aktarır.
//
//   npm run ceviri-aktar                    -> yalnızca boş (çevirisiz) sayfaları doldurur
//   npm run ceviri-aktar -- --ustune-yaz    -> dosyadaki metin veritabanındakinden farklıysa üzerine yazar
//   npm run ceviri-aktar -- sozler mektubat -> yalnızca seçilen kitaplar
//   npm run ceviri-aktar -- --ustune-yaz --ilk-yukleneni-de ramazan
//       -> kilitli "İlk yüklenen" nüshayı da dosyadaki metinle yeniler (ilk yüklemenin kendisi hatalıysa)
import './env.js';
import { importTranslationFolder, summarize } from './lib/folder-import.js';
import { fillIndonesianTitles, summarizeTitles } from './lib/titles.js';

const args = process.argv.slice(2);
const overwrite = args.includes('--ustune-yaz');
const resetOriginal = args.includes('--ilk-yukleneni-de');
const only = args.filter((a) => !a.startsWith('--'));

console.log(`Çeviriler aktarılıyor${overwrite ? ' (üzerine yazarak)' : ''}…`);
const result = importTranslationFolder({ overwrite, only, resetOriginal });
console.log(summarize(result).join('\n'));
// Kitap adlarının ve fihrist başlıklarının Endonezyacası (yalnızca boş olanlar doldurulur)
console.log(`Adlar ve fihrist: ${summarizeTitles(fillIndonesianTitles())}`);
if (!overwrite && result.books.some((b) => b.differs)) {
  console.log('\nFarklı olan sayfalara dosyadaki hâlini yazmak için:  npm run ceviri-aktar -- --ustune-yaz');
}
