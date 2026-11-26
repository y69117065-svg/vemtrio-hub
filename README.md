# VEMTRIO Hub

VEMTRIO'nun Windows masaüstü oyun kütüphanesi: Gladyatör Ludus, KÖYÜMÜZ, SHARDS ve topluluk oyunları tek pencerede.

İndir: https://vemtriotr.vercel.app/hub

- Arayüz sitedeki `/launcher` sayfasıdır; oyunlar ve haberler her açılışta güncel gelir.
- Geliştirme: `npm install`, `npm start` (yerel site için `VHUB_URL=http://localhost:3000/launcher npm start`).
- Sürüm: `package.json` sürümünü artır, `npm run dist`, sonra `gh release create vX.Y.Z dist/*.exe`.
