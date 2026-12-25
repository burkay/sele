# Işık ve malzemeleri yeniden üretme

Oyun, dairenin görünen parçalarını `tex/` içindeki hazır dosyalardan yükler. `js/room.js` içinde mobilya
ekler ya da taşırsan çarpışma kutusu hemen değişir, ama **görüntü bu adımlar çalışana kadar değişmez**.

Gerekenler: Python 3.13, `pip install bpy pyoidn playwright opencv-python-headless matplotlib pillow`, `playwright install chromium`,
Babylon.js 9.38 (`babylon.js` dosyası).

1. `python -m http.server 8767` (proje klasöründe, ayrı pencerede)
2. `python tools/export.py . babylon.js` : parçaları oyundan `bake/scene.json` dosyasına alır
3. `python tools/bake.py geo` : kenarları yuvarlatır, minder ve perdeleri kurar, ışık dokusunun yerleşimini yapar
4. `python tools/bake.py bake 128` : ışığı hesaplar (2 çekirdekli makinede yaklaşık yarım saat; sayı büyüdükçe temizlenir)
5. `python tools/encode.py 1 0.6` : gürültüyü temizler, `tex/lm.webp` ve `tex/probe.bin` yazar
6. Büyük değişiklikte yansıma: `python tools/bake.py pano`, sonra `python tools/pano.py` (`bake/pano.hdr` -> `tex/pano.webp`)
7. `python tools/offline.py` : çift tıklayarak açma için gömülü kopyayı yeniler

`bake/` klasörü ara dosyadır, git'e koyma. Parlaklık ayarı: `js/baked.js` içindeki `KG.LOOK` (K: genel, sun: güneş lekeleri).
Malzeme rengi ve pürüzü aynı dosyadaki `DEF` tablosunda; bunlar için ışığı yeniden hesaplamak gerekmez.

`tools/textures.py`, taranmış kaynak dokulardan `tex/*_c/_n/_r.webp` dosyalarını üretir.
