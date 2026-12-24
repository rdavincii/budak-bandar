/** What everybody says. Written in advance, so talking costs nothing. */
export type Hal = 'mangga' | 'ketuk' | 'bola' | 'cermin' | 'ayam' | 'kain' | 'selipar' | 'lewat';
/** For each bit of mischief: what the witness shouts, what she types, and how it reads on the report card. */
export const HAL: Record<Hal, { eh: string[]; chat: string[]; deed: string }> = {
  mangga: { eh: ['MANGGA PAK ABU TU!', 'AMBOI, SEDAPNYA!'], chat: ['Mak Nah, anak awak panjat pokok mangga Pak Abu 🥭', 'Patutlah mangga Pak Abu tinggal daun je'], deed: 'curi mangga' },
  ketuk: { eh: ['SIAPA KETUK PINTU?!', 'KETUK LEPAS TU LARI!'], chat: ['Siapa ketuk pintu lepas tu lari?? Baju kuning!!', 'Saya tengah masak, dia ketuk pintu. Buka, takde orang 😤'], deed: 'ketuk pintu lari' },
  bola: { eh: ['ADOI! BOLA SIAPA NI?!', 'KENA KEPALA MAKCIK!'], chat: ['Bola dia kena kepala saya. Nasib tudung tebal', 'Kepala saya benjol sebab bola anak Mak Nah'], deed: 'bola kena makcik' },
  cermin: { eh: ['PECAH TINGKAP AKU!', 'BUNYI APA TU?!'], chat: ['Tingkap siapa pulak pecah petang ni?? 🪟', 'Bunyi PRANGG. Lepas tu nampak baju kuning lari'], deed: 'tendang kena tingkap' },
  ayam: { eh: ['AYAM AKU LARI!', 'KESIAN AYAM TU!'], chat: ['Ayam saya tak bertelur seminggu lah macam ni 🐔', 'Dia kejar ayam pulak. Ayam pun stress'], deed: 'kejar ayam' },
  kain: { eh: ['EH, KAIN BATIK AKU!', 'KAIN SIAPA TU?'], chat: ['Kain batik saya kat ampaian mana pergi??', 'Ada budak pakai kain batik saya. Comel tapi PULANGKAN'], deed: 'pinjam kain batik' },
  selipar: { eh: ['DIA CURI SELIPAR MAK DIA!', 'BERANINYA!'], chat: ['Dia curi selipar Mak dia sendiri. BERANI betul 😳'], deed: 'curi selipar Mak' },
  lewat: { eh: ['DAH NAK MAGHRIB NI!'], chat: ['Mak Nah, lampu dah pasang ni. Anak awak mana?', 'Budak tu tak balik lagi?? Dah nak Maghrib ni', 'Baju kuning tu anak siapa? Dah gelap ni'], deed: 'balik lambat' },
};
export const SAPA = ['Adik, nak pergi mana tu?', 'Mak sihat?', 'Eh dah besar dah dia…', 'Dah makan ke belum?', 'Jangan lari, jatuh nanti!', 'Kirim salam kat Mak ye.', 'Sekolah nombor berapa?', 'Panasnya petang ni.'];
export const DENGAR = ['IYE KE?!', 'YA ALLAH BUDAK NI!', 'AKU DAH AGAK DAH!', 'HISH HISH HISH…', 'NANTI AKU GROUP!'];
export const PUJUK = ['Alahai, baiknya. Makcik tak nampak apa-apa.', 'Kuih lapis! Ok lah, rahsia kita.', 'Pandai dia pujuk… ye lah, ye lah.'];
export const SALAM = ['Sopannya budak ni!', 'Macam ni lah anak baik.', 'Alhamdulillah, pandai salam.'];
export const TUDIA = ['TU DIA!', 'MAK NAH! SINI!', 'BAJU KUNING!', 'DIA LARI SANA!'];
export const MAK = { risau: ['Ada sesiapa nampak anak saya? Suruh beli santan je…', 'Santan dari Australia ke apa, lama sangat ni', 'Tadi kata kejap je. Kejap apa macam ni'], keluar: 'ADIKKK!! BALIK!!!', nampak: ['HAA! TU PUN!', 'NAK LARI MANA?!', 'KAU TUNGGU!'], baling: ['NAH!', 'AMIK NI!', 'SELIPAR SAMPAI DULU!'], kaki: ['PANAS! PANAS!', 'SELIPAR AKU MANA?!'], cari: ['Mana budak ni…', 'Mak tahu kau kat sini.', 'Keluar elok-elok.'], letih: ['Balik nanti kau.', 'Mak tunggu kat rumah.'] };
export const KAWAN = ['Passss!', 'Sini sini!', 'Wei, jom main!', 'Mak kau cari!', 'Tendang lah!'];
