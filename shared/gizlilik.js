// Gizlilik politikası metni (/gizlilik). Hem sitenin sayfası (client/src/pages/Privacy.jsx) hem de
// sunucunun arama motorları için ürettiği HTML (server/lib/seo.js) bunu kullanır.
// Metni değiştirirseniz "updated" satırını da güncelleyin.

export const PRIVACY = {
  ind: {
    title: 'Kebijakan privasi',
    updated: 'Terakhir diperbarui: 27 Desember 2026',
    intro: 'Kebijakan ini berlaku untuk situs ini. Singkatnya: kami tidak mengumpulkan data pribadi Anda.',
    sections: [
      {
        h: 'Yang disimpan di perangkat Anda',
        p: 'Pengaturan seperti tema, bahasa, ukuran huruf, dan halaman terakhir yang dibaca, serta penanda, sorotan, dan catatan Anda hanya disimpan di peramban Anda dan tidak dikirimkan kepada kami. Hanya Anda sendiri yang dapat mengirimkannya kepada orang lain dengan tombol “Bagikan”. Jika Anda menghapus data peramban, semua itu ikut terhapus.',
      },
      {
        h: 'Situs',
        p: 'Situs ini tidak memiliki akun pembaca, iklan, ataupun kuki pelacak. Kuki hanya digunakan untuk masuknya pengelola situs. Demi keamanan dan kelancaran, server dapat menyimpan catatan teknis biasa (alamat IP, waktu, halaman yang dibuka) untuk jangka pendek. Informasi ini tidak dibagikan kepada siapa pun dan tidak dijual.',
      },
      { h: 'Anak-anak', p: 'Kami tidak mengumpulkan data pribadi dari siapa pun, termasuk anak-anak.' },
      { h: 'Perubahan', p: 'Jika kebijakan ini berubah, versi barunya akan diterbitkan di halaman ini.' },
    ],
  },
  tr: {
    title: 'Gizlilik politikası',
    updated: 'Son değişiklik: 27 Aralık 2026',
    intro: 'Bu politika bu site içindir. Kısaca: kişisel verilerinizi toplamıyoruz.',
    sections: [
      {
        h: 'Cihazınızda saklananlar',
        p: 'Tema, dil, yazı boyutu ve en son okuduğunuz sayfa gibi ayarlar ile yer imleriniz, işaretledikleriniz ve notlarınız yalnızca tarayıcınızda saklanır ve bize gönderilmez. Bunları yalnızca siz «Paylaş» düğmesiyle başkasına gönderebilirsiniz. Tarayıcı verilerini silerseniz bunlar da silinir.',
      },
      {
        h: 'Site',
        p: 'Sitede okuyucular için hesap, reklam ve izleme çerezi yoktur. Çerez yalnızca site yöneticilerinin girişi için kullanılır. Sunucu, güvenlik ve düzgün çalışma için olağan teknik kayıtları (IP adresi, zaman, açılan sayfa) kısa süre saklayabilir. Bu bilgiler kimseyle paylaşılmaz ve satılmaz.',
      },
      { h: 'Çocuklar', p: 'Çocuklar dahil hiç kimseden kişisel veri toplamıyoruz.' },
      { h: 'Değişiklikler', p: 'Bu politika değişirse yeni hâli bu sayfada yayımlanır.' },
    ],
  },
};
