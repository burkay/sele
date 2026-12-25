# Sele (depo adı: sele)

- Oyunun görünen adı "Sele" (kullanıcı kararı, 2026-12-25): sekme başlığı, başlangıç kartı, `manifest.webmanifest`, ana ekran adı. "Kedi Oyunu" yazma.

3. şahıs kedi keşif oyunu (Stray türünden ilham alıyor ama özgün). Oyuncu Sele: kullanıcının kendi kedisi, ince yapılı dişi siyah kedi (amber gözler, dikey yarık göz bebeği, büyük kulaklar, göğüste küçük beyaz tutam);
bir apartman dairesinde ve bina koridorunda geçiyor. Hedef: PC tarayıcı + iOS/Android tarayıcı.

## Teknoloji
- Babylon.js (CDN, `https://cdn.babylonjs.com/babylon.js`, test edilen sürüm 9.38) + düz JavaScript.
- Derleme adımı yok. ES modül değil, klasik `<script>` dosyaları; hepsi `window.KG` ad alanını paylaşır.
- Görseller ve sesler prosedürel: dokular canvas ile (`js/textures.js`), sesler Web Audio ile (`js/audio.js`). Resim/ses dosyası yok.
- Fizik kendi kodumuz (`js/physics.js`): mobilyalar eksen hizalı kutular, duvarlar 2B çizgi parçaları. Havok kullanılmıyor.

## Çalıştırma
- Yerel sunucu gerekir (file:// ile açınca önizleme statik kalıyor):
  `python -m http.server 8766 --bind 127.0.0.1 --directory <proje klasörü>`
- Claude önizlemesi: `C:\.claude\launch.json` içindeki `kedi-oyunu` yapılandırması (port 8766).
- Test alanı (kullanıcı kararı, 2026-12-25): hiçbir değişiklik doğrudan canlıya çıkmaz. Oyunun tam kopyası `test/` içinde, adresi https://burkay.github.io/sele/test/. Değişikliği `test/` içindeki dosyalarda yap (kökteki oyun dosyalarına dokunma), `test/index.html` içindeki `?v=N` sayılarını artır, `main`'e birleştir; kullanıcı orada dener.
  - Kullanıcı "canlıya al" deyince `python3 tools/test.py yayinla` `test/` içindekini köke kopyalar (`js/offline.js` de yenilenir). `hazirla` tersini yapar: test alanını canlıyla eşitler, bekleyen değişiklikleri siler.
  - Test sayfasında "TEST vN" etiketi var ve kayıt anahtarları `test.` ile başlar; canlıdaki ilerlemeye karışmaz.
  - `tools/` ışık araçları `tex/` köküne yazar: sonucu `test/tex/` içine taşı, köktekini geri al.
- Canlı sürüm: GitHub Pages, `main` dalının kökünden yayınlanır (`.nojekyll` var). `git push` sonrası ~1 dk içinde güncellenir.
- Dosya değiştirince `index.html` içindeki tüm `?v=N` sürüm numaralarını bir artır; yoksa telefon/tarayıcı eski dosyayı önbellekten açar. `tex/` ve `audio/` dosyaları da aynı numarayla istenir (`KG.url`, `js/baked.js`).
- Telefonda test canlı sürümle yapılır; `localhost` yalnızca bu bilgisayarda açılır.
- Hata ayıklama: konsolda `KG.game` (cat, world, scene, apt, rig, setQuality).

## Dosyalar
- `index.html`: HUD, başlangıç ekranı, dokunmatik butonlar, script sırası (sıra önemli).
- `css/style.css`: arayüz; `body.touch` dokunmatik cihazda eklenir.
- `js/textures.js`: `KG.rng`, `KG.canvasTex`, `KG.draw.*` (parke, kumaş, manzara, tablolar, `furBlack` = Sele'nin kürkü; `tabby` artık kullanılmıyor).
- `js/physics.js`: `KG.World`, `KG.CatController`, akıllı zıplama (`KG.findJumpTarget`), devrilen eşyalar.
- `js/room.js`: `KG.buildApartment`: daire geometrisi, çarpışma kutuları, eşyalar; sonunda statik parçaları malzemeye göre birleştirir.
  - Yerleşim (oyun haritası): ölçüler ve sıra `js/room.js` içindeki bölüm başlıklarında yazılı.
  - Bina koridoru: giriş kapısının dışında x 2.0..3.6, z -17.2..-4.2, solda asansör alanı, tavan 2.5. Bütün parçaları `m_x*` malzemeli ve `cast: false`: güneş ışığından çıkarılır (`main.js`, `sunOff`; Sele dışarıdayken o da), gölge haritasını büyütmez. Işığını tavan panelleri verir (`tools/bake.py` `EMIT`; güç 2.0, 14 bembeyaz yakıyordu). Görevler: `out`, `corridorEnd`. Kapı önündeki ayakkabılar görev sayılmayan eşya.
  - Duvar çarpışma çizgileri tek yönlüdür (içerisi solda). Bir duvarın iki yanında da gezilebiliyorsa (giriş kapısının duvarı) öbür yüz ve kapı yanakları için ayrıca çizgi gerekir; yoksa kedi duvarın kalınlığına girer.
  - `pushable(ad, tür, x, y0, z, { r, h, clink, task, msg }, build)`: `task` görev listesindeki yazı (varsayılan "Yere düşür: ad"), `msg` tamamlanınca çıkan mesaj. Yerdeki eşyalar (y0 = 0) "Devir: …".
  - Ayna (`apt.mirror`): yüksek kalitede `MirrorTexture` (main.js `setupMirror`), yalnızca kedi 4.5 m yakındayken güncellenir.
- `js/meshkit.js`: `KG.MeshKit` pürüzsüz mesh kurucu: `loft` (yol boyunca elips kesitler, `sub` ile ara kesit), `blob` (yontulmuş küre; `axis:'z'` kutupları öne/arkaya alır), `sheet`, `cap`; kemik ağırlıkları; `KG.ik2` iki kemikli IK. Yüz yönünü kendisi düzeltir, dikişlerde normalleri birleştirir.
- `js/cat.js`: `KG.createCat(scene)`: Sele. Tek parça kemikli gövde (omurga, boyun, eklemli bacaklar, 8 kemikli kuyruk) + ayrı kafa parçaları (gözler ve göz kapakları, kulaklar, burun, çene, bıyıklar).
  - Her kemik aynı addaki bir TransformNode'a bağlı (`linkTransformNode`); poz düğümlere yazılır (`catVis.J.<ad>.node`).
  - Pozlar (ayakta/yürüme/tırıs/dörtnal/oturma/somun/hava/pati/su içme) parametre karışımı; patiler `KG.ik2` ile hedefe basar. Otururken omurga kısalır, ön bacaklar %12 uzar (sırt dikleşsin diye).
  - Tüy katmanları (`opts.shells`, PC 10 / telefon 6, yalnızca Yüksek kalitede: `catVis.setFur`): `MeshKit.shell` ile gövde ve kafanın kaydırılmış kopyaları + `furAlpha` tel dokusu, alfa testli. Tüy boyu bölgeye göre (`furLen`): kuyruk/karın uzun, pati ve göz/burun çevresi kısa. Gölge ve aynaya yalnızca taban mesh girer.
  - Göz bebeği 5 hazır şekil (yarık..yuvarlak), heyecana göre seçilir. `st.look` verilirse kafa o noktaya döner (main.js: yakın eşya ya da Başak). Otururken 4.5-8 sn arası pati yalar; nefes `sp1` düğümünün x ölçeği.
  - Bekleme döngüsü (`st.idle`): 2.2 sn otur, 4.5-8 pati yala, 9 somun, 13'ten sonra 18 sn'lik döngü: gerin (`strW`) -> sırtüstü yuvarlan (`stepRoll`/`poseRoll`: omuz ve kalça ayrı yaylarla döner, `f`/`h` açıları; gövde, baş, kuyruk ve bacaklar her karede zemine oturtulur; yanında düz boş yer yoksa devrilmez) -> somun. Başak sevince `st.happy` ile hemen sırtüstü döner.
  - Yan oturuş (`KG.LOUNGE`, `roll.mode = 'side'`; ref/sele-yan-yatis.webp): sırtüstü yuvarlanmanın düzeneğini kullanır; omuz az, kalça tam yana döner, göğüs yerden kalkık (`chest`), baş dik (`pn`), ön patiler ileride yerde (`up/fore/paw`). 8.5-12.6 sn arası ve tek numaralı döngülerde; çift döngülerde sırtüstü. Açıları oyunda `KG.LOUNGE` üzerinden canlı değiştirip deneyebilirsin.
  - Kürk: `furCoat`/`furHead` + tel normal haritası + fresnel kenar parıltısı + yalnızca Sele'yi aydınlatan `seleSheen` ışığı (malzemelerde `maxSimultaneousLights = 5`).
- `js/human.js`: `KG.createBasak`: Başak (kanepedeki karakter). Kanepenin solunda yastığa yaslanmış, meshkit ile pürüzsüz model.
  - Gövde tek loft; atlet ve şort `basakTorso` dokusuyla boyanır (u = 0.5 ön orta, v omurga boyunca). Yüz `basakFace` dokusu (kaş, dudak, allık, çil).
  - Görünüş: koyu kahve, uzun dalgalı, ortadan ayrık saç; oval yüz; açık sarı yarı saydam kedi gözü gözlük; şeftali ince askılı V yaka atlet; iki ince altın kolye (biri denizyıldızı uçlu); inci bileklik.
  - Kafa düğümü 1.14 ölçekli. Saç üç parça: taban kep (`basakHair`), kafayla dönen tutamlar (`lock(...)`, tek mesh'e birleşir), gövdeye sabit uzun uçlar (`basakHairLong`: omuzdan göğse lüleler + yastığa yayılan saç). Uzun saçı kafaya bağlama: kafa ±70° dönünce gövdeye girer.
  - Tutamlar göz hizasında önden en az ~58° (az ≥ 1.0 rad) açıda durmalı, yoksa gözleri ve gözlüğü kapatır. Alna düşen teller kalın olursa "pençe" gibi görünür (genişlik ≤ 0.004).
  - Hazır ışıklı odada (2026-12-25): ten kendinden ışıklı olmaz (emissive çok düşük), rengi malzemenin `diffuseColor` tonuyla sıcak tutulur, ışığı `basakAmb` verir (`main.js`: ışık almayan taraf 0.55, parıltı 0.35). Gözlük ince, yarı saydam pembe-bej, yuvarlak. Baş yastığı yok: sırt yastığı kanepenin koluna dayalı. Omuzdaki saç tutamları ince olmalı (genişlik ≤ 0.011), kalını ip gibi durur.
  - Gözler Sele'deki yöntemle: göz küresi + badem ten rengi maske + kirpik tüpü + kırpma kapakları.
  - Kolyeler düz halka (torus) olmaz, havada durur: `necklace(...)` zinciri `chestF(s, z)` ile göğüs yüzeyine yatırır.
  - Yakın çekim için konsolda `basakHead` düğümünün dünya matrisinden kamera kur (yerel +z yüzün yönü).
  - Hareketsiz parçalar malzemeye göre birleştirilir (FPS); kafa (Sele'ye döner, göz kırpar) ve ön kollar (sevme, kadeh) ayrı düğümlerde. Kucak: x 0.36..1.24, y 0.55..0.72.
  - Sevme (`petArm`/`poseArm`): sol kol omuzdan avuca tek parça kemikli mesh (`basakArmL`; düz uzanmış kurulur, bükülü kurulursa dirsekte katlanır), parmaklar ayrı düğümlerde. Omuz + dirsek IK bileği Sele'nin omurgasına (`catSpine`, main.js) götürür; Sele'nin sırtı öbür taraftaysa böğrünü okşar, Sele yerdeyse el kucağın üstünden uzanır. Dinlenme duruşu `w = 0`.
  - Sevme eli içeri girmez: `skinDist` Sele'nin gövdesini omurga borusu + kafa + kalça + but/omuz kapsülleriyle yaklaşık hesaplar; avuç ona göre yükselir, her parmak yüzeye değene kadar kapanır (`fingerAngle`). Sele'nin gövde ölçüsü ya da pozları değişirse `RB`, `RH`, `LIMB` yarıçaplarını yeniden ölç. Dirsek `ELBOW_Y` ile yandaki minderin üstünden geçer.
  - Nereyi seveceğini plan seçer (`plan`, `contactCost`): gövde boyunca 10 nokta için sırt/böğür (`tilt`) ve el yönü (`yaw`) denenir; kolun yetişmesi, bilek açısı, kolun Sele'den ve kulaklardan geçmemesi puanlanır. El yalnızca yetiştiği aralıkta baştan kuyruğa okşar; hiçbir yer doğal değilse (dizlerin ucu) kucakta dinlenir. Eli havada asılı bırakan sabit bir yol yazma.
  - El yönü: elin sırtına, parmaklar ileri bakarken başparmak sol elde +x, sağ elde -x tarafında (Babylon sol elli koordinat; iki el de bir ara ters kurulmuştu). Sağ elde kadehin sapı parmaklarla başparmağın arasından geçer, ayağı elin altında kalır.
  - Omuzlar gövdenin içinden başlayıp kola kıvrılır (`lTo` kemiği); uzağa uzanınca omuz en çok `SHIFT` kadar öne gelir. Kol ve bacak rengi `#f1b896` = yüz/gövde dokusunun rengi x tonu: birini değiştirirsen ötekini de.
  - Tepki: `basak.startle(nokta, başSalla)`: irkilir, şaşkın yüz dokusuna geçer (`basakFaceWow`), eşyaya, sonra Sele'ye bakar. Ne zaman ve ne söyleyeceği `main.js` `basakReact` içinde (40 sn'de 3 düşme: baş sallar).
  - Stilize kalsın: fotoğraf gerçekliğine yaklaştırma, karikatürleştirme; görünüş değişikliklerini kullanıcıya sor.
- `js/city.js`: pencere manzarası (`D.view`, `D.viewFloor`), tamamen uydurma şehir. Metreyle kurulur, silindire ve alttaki diske izdüşürülür (`KG.SKY`). Doku çevrede iki kez döner, şehir merkeze göre simetriktir. Tuvalin ortası salon penceresi (+z: göl, orman, bantlı bloklar), kenarları karşı uçtaki pencere (-x: ağaçlar arasında ince beyaz kuleler, göl yok). Gerçek yapılara benzetme.
- Bina koridoru planı `js/baked.js` `KG.CORR` (kullanıcı tarif etti, 2026-12-25). Kapıdan çıkınca solda (+x) elektrik odası, yangın alarmı, gömülü yangın merdiveni kapısı (z -6); 3.6 m sonra solda asansör alanı (x 3.6..8.2, z -12.5..-10.1: solunda 3, sağında 1 asansör); 3 m sonra sağda komşu kapısı (z -15.95); sonda düz duvar (z -17.2). Asansör alanının öbür ucu ikinci koridora açılır (x 8.2..9.8, z -17.5..-5.1): iki uçta birer, onların biraz yanında birer daire kapısı (komşu kapısının kopyaları, `corrShell` içinde).
  - `corrShell` (`baked.js`): zemin, tavan, duvar ve süpürgelik yeniden kurulur, ışığını eski 10 m'lik koridorun aynı görünen yerinden alır (lambalar 2.4 m arayla). Işık yeniden hesaplanırsa `corrShell`, `DROP`, `NDOOR` ve `ambientAt` içindeki kaydırmalar gözden geçirilmeli.
  - `js/corridor.js`: kendinden ışıklı parçalar (kapılar, alarm, tabelalar, tavan şeridi, üç kapalı asansör). Açılan asansör sağdaki tek asansördür (`js/story.js`; yerel noktayı dünyaya `KG.liftAt` çevirir).
- `js/controls.js`: klavye/fare + yüzen joystick ve butonlar.
- `js/camera.js`: takip kamerası; `metadata.camBlock` olan parçalara çarpınca yaklaşır.
- `js/main.js`: motor, ışıklar, gölgeler, kalite, oyun döngüsü, görevler.
- `js/story.js`: keşif görevleri (`STORY_TASKS`), televizyon (`createTV`, kumandaya pati atınca açılır), asansör (`createLift`), ara sahneler (`play([[süre, başta, kamera]])`) ve bölüm sonu kartı (`#end`).
  - Bütün görevler bitince `finale()`: Başak konuşur, asansör açılır, listeye `lift` görevi eklenir; Sele kabine girince `ride()` ve kart. Tamamlanan görev sayısı değişirse final kendiliğinden ona uyar.
  - Yangın kapısının yeri duvardan gölgelendiricide kesilir (`baked.js` `KGHOLE`, yalnızca `m_xwall/white/steel/skirt`), asansörünki `corrShell` boşluğudur; kapalıyken yolu `world.liftGate` çizgisi keser.
  - `tidy()`: Sele koridorda ilerideyken Başak düşen eşyaları (4+) yerine koyar; seri görevi kilitlenmesin diye.
  - Sahne oynarken `story.active` doğrudur: girdi kapalı, kamera sahnenindir. Eklenti kodu (`LightPlugin`) malzemeden malzemeye değişecekse `prepareDefines` içinde ayrı bir tanım gerekir; yoksa ilk derlenen gölgelendirici hepsine uygulanır.
  - Görevler `tasks` dizisinde (her eşya + "tree", "drink"); `completeTask(key, mesaj)` ile tamamlanır. Görev hapına basınca kalan/tamamlanan listesi (`#tasks`) açılır. Yeni oda eklerken görevlerini de buraya ekle.

## Koordinatlar ve kurallar
- Metre cinsinden. x sağ (sağ duvar +x = 3.4: dolap, koridor, TV), z ileri (cumba penceresi +z; arka duvar z = -4: giriş kapısı ve mutfak), y yukarı, tavan 2.7.
- Mobilya eklerken: `box(ad, x0,y0,z0, x1,y1,z1, malzeme, { collide, jump, cam, cast })` veya görsel + ayrı `col(...)`.
  - `collide:true` çarpışma kutusu ekler; `jump:false` akıllı zıplama hedefi olmasın.
  - `cam:true` kamerayı durdurur (duvarlar ve büyük mobilyalar).
- Kedi ölçüleri: yarıçap 0.15, boy 0.3, adım 0.12. Kedinin altından geçebileceği şeyler en az 0.3 yüksekte olmalı.
- Akıllı zıplama yalnızca en az 0.16 m genişliğindeki ve üstünde 0.3 m boşluk olan yüzeylere hedef verir.
- Eşya fiziği (`KG.updatePushables`): dik / havada (takla) / yatık durumları. Yatık silindirler, rulo ve toplar (`kind: 'ball'`) yuvarlanır; eşyalar birbirine çarpar; yere düşünce seker (`bounce`); hızlı itilen dik silindir devrilir; `mass` ağır eşyayı yavaşlatır. Dönüşler quaternion ile (`orient`), `node.rotation` kullanma. `noTask: true` eşya görev listesine girmez (oyun topu).
- `KG.Pendulum`: kedi ağacındaki ipli top (`apt.toy`), Sele değince ya da pati atınca sallanır.
- Pati (`KG.catSwat`): itme yolu duvar/eşya ile kapalıysa yakın açıları dener; hepsi kapalıysa eşyayı kediye doğru çeker (`pullT` süresince `catPush` onu geri itmez). Eşyalar dar boşluklara (ör. kahve makinesi ile duvar arası) sıkışıp görevi kilitlemesin diye.
- Eşyalar duvar çizgisini tek karede geçemez (`updatePushables` içinde `lineBlocked` kontrolü). Yeni eşya koyarken duvara ~5 cm'den yakın koyma.
- Sele'nin kürkü tam siyah değil (#1a1615 + teller), hafif parlak ve kenarlarda fresnel parıltılı: tam siyah koyu zeminde düz siluete döner.
- Farklı malzemeli iki yüzeyi aynı düzlemde üst üste bindirme: kamera dönünce titrer (z-fighting). Duvar eklerken uçları başka duvarın yüzüyle çakıştırma; kutular için konsolda `KG.game.apt.boxes` ile taranabilir.
- Gölge düşüren parçalar arasında kılcal aralık bırakma (tavan/duvar birleşimi, kapı üstü): güneş sızar, duvarda ince beyaz çizgi olur. Çatı levhası (`roof`) bunun için var.
- Karakterleri ayrı kürelerden kurma ("balon hayvan" görünümü, kullanıcı beğenmedi); meshkit ile tek parça kur.
- Tarayıcı paneli gizliyken kare hızı 3-4 fps ölçülür (arka plan kısıtlaması); bu oyunun hızı değildir.
- Kürke çizgili/desenli doku verirsen kürelerin kutuplarında "hedef tahtası" deseni çıkar.

## Hareket (js/physics.js, `KG.MOVE`)
- Sele'nin ağırlığı var: hızlanma, fren, yanal ivme sınırlı dönüş (yarıçap = hız² / side), yana kayma; halı ve kumaşta tutunma 1.6 kat. Hissi değiştirmek için `KG.MOVE` sayılarıyla oyna.
- Fizik kare içinde en çok 1/120 sn'lik adımlara bölünür. Yeni kodda `*= 0.8` gibi kare hızına bağlı çarpan kullanma, `damp(hız, h)` kullan.
- Zıplama: çömelme (`prep`) -> gerçek atış yayı (`makeJump`) -> iniş (`_landOn`, hız korunur). Hedef 0.95 m'den yüksekse `makeClimb`: kenara tutunup çeker.
- Pati başına zemin: `world.pawAt`; halılar `world.addRug` ile. Basamakta gövde `stepOff` ile yumuşak yükselir.
- Gerçekçi görünüm (Blender ışığı, `js/baked.js`): bkz. `tools/README.md`.
- Sele hazır ışıklı odada (`main.js`, `catAmb`): ortam ışığı her yönden neredeyse eşit geldiği için siyah kürkte hacim kayboluyordu. Çözüm: ışık almayan taraf 0.4 ile koyulaştırılır, ışığın geldiği yönden parıltı (`specular` = ortam rengi x 1.1) verilir; kürk malzemesi geniş parıltılı (güç 8). Parıltıyı artırırsan bacaklar plastik gibi görünür.
- Kürk parıltısı `specularTexture` ile tel tel verilir (`D.furGloss`; `cat.js` `gloss(...)`, ortalama 0.28 taban, 0.20 tüy katmanı). Düz `specularColor` kürkü plastik gösteriyordu. StandardMaterial'da doku varsa `specularColor` yok sayılır: gücü dokunun içinde ayarla.
- Pencere önü yanmasın: `KG.LOOK` (`js/baked.js`) `knee`/`press` hazır ışığın parlak ucunu bastırır, `patch` güneş lekesinin gücüdür.
- Güneş sızması: duvar dibinde ince beyaz çizgi görürsen gölge haritasının kenar payındandır; duvarın dışına `sunStop` kutusu ekle (`main.js`), ışığı yeniden hesaplamak gerekmez.
- Açık renk kumaşlar güneşte bembeyaz yanmasın: `DEF` içinde malzeme başına `sun` (güneş gücü çarpanı).
- Kuyruk ve kalça kanepe yastıklarına girmez: `KG.Pillow` (`physics.js`) yastık biçimini bilir; `cat.js` `tailClear` kuyruğu boş yana kıvırır, `main.js` `pillowPush` Sele'yi öne kaydırır. Yastığı taşırsan `room.js` `pillows` ve `tools/bake.py` birlikte değişir.
- Oda renkleri: parke daha az turuncu (`DEF.m_floor.k`), duvar nötr beyaz, TV ünitesi kapakları beton grisi. Renk ve pürüz için ışığı yeniden hesaplamak gerekmez; geometri için gerekir.
- Işık hesaplama araçları bu bilgisayarda `bake/.venv` içinde kurulu (uv ile Python 3.13 + bpy 5.3; kullanıcı onayıyla, 2026-12-25). Çalıştırma: `bake/.venv/Scripts/python.exe tools/...`, önce `export PYTHONIOENCODING=utf-8` (yoksa Türkçe çıktıda hata verir). Babylon dosyası `bake/babylon.js`. `geo` 6 sn; 16 çekirdekte `bake 256` birkaç dakika. Sıra: `tools/README.md`.
- Yerleşim: referanstan hangi duvar olduğunu tahmin etme; emin değilsen üstten plan çizip kullanıcıya sor.
- Mutfak parçalarının ölçüleri `room.js` içinde eski yerleşimden (sol duvar boyunca) kaldı; `kbox/kcyl/kell/kcol` yardımcıları onları 90° çevirip arka duvara oturtur (`KO.cx`, `KO.cz`). Oda sınırı `tools/bake.py` içindeki `IN` çokgenlerinde de yazılı: duvar taşırsan orayı da güncelle.
- Kanepe ve Başak da aynı yöntemle taşındı: `sbox/scyl/sell/scol` (`KG.SOFA`), `human.js` içinde `basakRoot` kök düğümü (dönüş -90°). Başak'ın kafası dünya açısıyla hesaplanır, kök düğümün dönüşü çıkarılır. `tools/bake.py` kanepe yastıklarını (`pillow*`, `backCush*`) kendisi kurar ve kanepenin +x'e baktığını varsayar: kanepe yine dönerse orası da değişmeli.
- Bıyıklar çizgi (`LinesMesh`) olmaz: her uzaklıkta 1 piksel kalır ve saydamlığı işlemez; uca doğru incelen tüp (`seleWhisk`).
- Tarayıcı paneli gizliyken oyunu ilerletmek için konsolda kare kare çalıştır: `e.beginFrame(); e._activeRenderLoops.forEach(f => f()); e.endFrame();` (tuşlar `KeyboardEvent` ile). Böylece hız, zıplama ve pozlar gerçek sürede sınanır.

## Görsellik
- Yansıma: `main.js` içinde odanın ortasından bir kez çekilen kutu izdüşümlü küp harita (`ReflectionProbe`); parke, mutfak, inox, TV, sehpa malzemelerine fresnel ile bağlanır. Malzeme başına şiddet ve bulanıklık (`roughness`) listede. Yeni oda eklenince prob konumu/kutu boyutu gözden geçirilmeli.
- Yüksek kalite, PC: köşe gölgesi (SSAO2, önce o sonra `DefaultRenderingPipeline`), yumuşayan güneş gölgesi (contact hardening), MSAA yalnızca SSAO yokken (SSAO ile görüntüyü değiştirmiyor, boşuna bellek yiyordu), en çok 5 milyon piksel. Telefon: bunlar yok, yalnızca gölge + bloom + FXAA.
- Yürüyüş (`cat.js`): adım sıklığı = hız / adım uzunluğu (pati kaymaz); sıra arka sol, ön sol, arka sağ, ön sağ; 1.35 m/sn üstü tırıs, 2 m/sn üstü dörtnal. Ön bacak kemikleri %15 uzun (`legLen`): ayakta dirsek bükük, adım yere yetişir. Kalça/omuz ters yönde döner, basan omuz yükselir. Yürüme hızı 1.25, koşu 3.1 (`physics.js`).
- Pati: enine süpürme (kullanıcı: Sele dikine değil enine vurur). `KG.swatSide` eşyanın yanına göre patiyi seçer; pati önce dışa açılır, 0.15 sn sonra değer (`swatWait`) ve eşya süpürme yönünde çapraz gider.
- Sele'yi fotoğraflarla karşılaştırma: `ref/debug.js` (yerel, git'e girmez) konsoldan yüklenir; `KG.dbg.adv(sn, durum)`, `KG.dbg.head(uzaklık, yan, yukarı)`, `KG.dbg.shot(kamera, hedef)` ile Sele'yi dondurup fotoğrafla aynı açıdan bak. Tarayıcı panelinde ekran görüntüsü için "desktop" görünümünü kullan (800x600 taklidinde görüntü kayıyor).
- Yüz için öğrenilenler: yuvarlak göz "madeni para" gibi durur; badem açıklık ayrı bir kapak mesh'iyle (`seleEyeMask`) verilir, kırpma için yarım küre kapaklar ayrıca durur. Kafa gövdeye göre 1.1 ölçekli. Kürk dokusunda açık renkli benek fazla olursa "karlı" görünür.
- `ref/` klasörü (git'e girmez): kullanıcının Sele videoları/ses kayıtları. ffmpeg kurulu: videodan kare çıkarıp hareketi incele, sesi kes. Kayıtlarda insan sesi olabilir: yalnızca kullanıcının verdiği miyav anlarını kes, gerisini yayınlama.
- Miyav: Sele'nin gerçek kayıtları `audio/meow_short.mp3`, `meow_chirp.mp3` (üçüncü "uzun" klip miyav değil düz bir tınıydı, kullanıcı kaldırttı: spektrogramda dümdüz, kaymayan çizgiler miyav değildir) (kullanıcının `ref/` videolarından ffmpeg ile kesildi: 900 Hz üstü + gürültü azaltma + tepe -3 dB). `KG.Audio.meow(type)` rastgele birini hafif hız farkıyla çalar; `'trill'` = `chirp` (Başak'ın yanında). Yüklenemezse `meowSynth` (kodla üretilen, kullanıcı yapay buldu).
- Kayıt kesme yöntemi: `showspectrumpic` ile spektrograma bak; kedi miyavı 500-1100 Hz temel + düzgün harmonikler, insan sesi 100-250 Hz temel ve sık çizgiler. İnsan sesi olan anları oyuna koyma. Sesi kulakla denetleyemiyorum: her ses değişikliğini kullanıcıya dinlet.
- Sele'nin zıplama pozu `st.vy`/`st.vh` ile (çıkış/iniş); kuyruk yay modeli (`tyS`, `tpS`).

## Mobil kuralları
- Varsayılan her cihazda "Yüksek" (kullanıcı isteği). Seçim `localStorage` `kg.quality` içinde saklanır.
  - Telefonda yüksek: gölge haritası 1024, bloom çekirdeği 24 (PC: 2048 / 48).
  - Dinamik çözünürlük (`main.js`): 2 sn ortalama < 27 fps ise render çözünürlüğü 0.25 adım düşer (en az 1×), > 52 ise geri çıkar. Efektleri kapatmak yerine bunu kullan.
- Işık sayısı en fazla 4 (StandardMaterial sınırı). Yeni ışık yerine mevcutları ayarla.
- iOS: ses yalnızca dokunmayla başlar ("Başla" butonu).
- Tam ekran: Android'de Fullscreen API (Başla'ya basınca + ⛶). iPhone'da API yok; `manifest.webmanifest` (display: fullscreen) + ana ekrana ekleme. iPhone Safari'de ⛶ butonu `#iosFull` rehberini açar.
- WebGL açılamazsa `main.js` iki hafif ayarla yeni tuvalde yeniden dener, olmazsa ne yapılacağını yazar (`e.webgl`). Sayfa kapanırken WebGL bağlamı bırakılır (`pagehide`).
- Uygulama simgeleri `icons/` (PIL ile çizildi: amber gözlü siyah kedi yüzü).
- Dikey ekranda "Telefonu yan çevir" uyarısı CSS ile gösterilir.
- iOS Safari `user-scalable=no`'yu yok sayar: yakınlaştırma `* { touch-action: none }` + `controls.js` içindeki gesture/çift dokunma engelleriyle kapatılır. Bunları kaldırma; hızlı Zıpla basışları sayfayı büyütüp butonları ekran dışına itiyordu.
- Kayıt: `localStorage` `kg.done` (tamamlanan görevler; eşya görevinin anahtarı `esya:` + eşya adı, adı değiştirirsen o görev sıfırlanır), `kg.mute` (ses). `#topbar` z-index ile `#joyZone` üstünde durur; yoksa görev listesi telefonda kaydırılamaz.
- Tuvalde iki parmak = oyun içi kamera yakınlaştırma; kamera yalnızca kedi ileri giderken arkasına döner.

## Yapma
- Depo herkese açık: gerçek mekânlar, kişiler, fotoğraflar ve kameralar hakkında ayrıntı yazma (kod açıklamaları ve commit mesajları dahil).
- Stray'in adını, karakterlerini, görsellerini ya da bölümlerini kopyalama; kendi kedimiz ve kendi hikâyemiz.
- Ağır efektleri (hacimsel ışık, splat) telefonda varsayılan açma.
