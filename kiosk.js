/* Dikey kiosk menü. Eski TV tarayıcıları için ES5 yazıldı: let/const, ok
   işlevi, Promise, fetch kullanılmaz. Veri veri.js'ten (window.MENU) gelir. */
(function () {
  "use strict";

  var M = window.MENU;
  var TASARIM_G = 1080;
  var KART_H = 344, KART_ARA = 24, SUTUN = 2;
  var ESIK_KAYDIRMA = 60;

  var METIN = {
    tr: {
      saatler: "Çalışma saatleri", onceki: "Önceki", sonraki: "Sonraki", kapat: "Kapat",
      oncekiSayfa: "Önceki sayfa", sonrakiSayfa: "Sonraki sayfa", urun: "ürün",
      secenek: "seçenek", porsiyon: "Porsiyon ve fiyat", icerir: "Alerjen bilgisi",
      olasi: "Eser miktarda içerebilir", bilgi: "Besin bilgisi", onerilen: "Önerilen",
      vejetaryen: "Vejetaryen", vegan: "Vegan", kcal: "Enerji", gram: "Gramaj",
      alerjenYok: "Bildirilen alerjen yok",
      yasal: "Alerjen ve kalori bilgisi için personelimize danışabilirsiniz."
    },
    en: {
      saatler: "Opening hours", onceki: "Previous", sonraki: "Next", kapat: "Close",
      oncekiSayfa: "Previous page", sonrakiSayfa: "Next page", urun: "items",
      secenek: "options", porsiyon: "Sizes and prices", icerir: "Allergens",
      olasi: "May contain traces of", bilgi: "Nutrition", onerilen: "Featured",
      vejetaryen: "Vegetarian", vegan: "Vegan", kcal: "Energy", gram: "Weight",
      alerjenYok: "No declared allergens",
      yasal: "Please ask our staff for allergen and calorie details."
    }
  };

  /* ---------- Yardımcılar ---------- */
  function $(id) { return document.getElementById(id); }
  function kacir(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function sinifEkle(el, s) { if (el && el.className.split(" ").indexOf(s) < 0) el.className = (el.className + " " + s).replace(/^\s+/, ""); }
  function sinifSil(el, s) {
    if (!el) return;
    var p = el.className.split(" "), y = [], i;
    for (i = 0; i < p.length; i++) if (p[i] && p[i] !== s) y.push(p[i]);
    el.className = y.join(" ");
  }
  function sinifVar(el, s) { return !!el && (" " + el.className + " ").indexOf(" " + s + " ") >= 0; }
  function sinifDegis(el, s, ac) { if (ac) sinifEkle(el, s); else sinifSil(el, s); }
  function simdi() { return new Date().getTime(); }
  function sonra(fn, ms) { return window.setTimeout(fn, ms); }

  function fiyat(kurus) {
    if (kurus == null) return "";
    var tam = Math.floor(kurus / 100), kus = kurus % 100;
    var s = String(tam), b = "";
    while (s.length > 3) { b = "." + s.slice(-3) + b; s = s.slice(0, -3); }
    s = s + b;
    if (kus) s += "," + (kus < 10 ? "0" : "") + kus;
    return s + " ₺";
  }
  function t(anahtar) { return METIN[durum.dil][anahtar] || METIN.tr[anahtar] || ""; }
  function ad(o) { return durum.dil === "en" ? (o.adEn || o.ad) : o.ad; }
  function acik(o) { return durum.dil === "en" ? (o.acikEn || o.acik) : o.acik; }

  /* ---------- Ayarlar: URL parametresi > kayıtlı ayar > varsayılan ---------- */
  var AYAR_ANAHTAR = "kiosk-menu-ayar";
  var ayar = { dondur: "oto", bekleme: 60, hafif: 0 };
  (function ayarYukle() {
    try {
      var k = JSON.parse(window.localStorage.getItem(AYAR_ANAHTAR) || "{}");
      for (var a in k) if (k.hasOwnProperty(a)) ayar[a] = k[a];
    } catch (e) { /* depolama kapalı olabilir */ }
    var q = window.location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < q.length; i++) {
      var p = q[i].split("=");
      if (p[0] === "dondur") ayar.dondur = p[1];
      if (p[0] === "bekleme") ayar.bekleme = parseInt(p[1], 10) || 60;
      if (p[0] === "hafif") ayar.hafif = p[1] === "1" ? 1 : 0;
    }
  })();
  function ayarKaydet() {
    try { window.localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(ayar)); } catch (e) { /* yok say */ }
  }

  /* ---------- Durum ---------- */
  var durum = {
    dil: "tr",
    kat: 0,
    sayfa: 0,
    sayfaSayisi: 1,
    satir: 4,
    aci: 0,
    olcek: 1,
    detay: -1,
    vitrin: false,
    kayiyor: false,
    bolge: "izgara",
    secili: -1,
    yuklenme: simdi()
  };

  var sahne = $("sahne");
  var sayfalarEl = $("sayfalar");
  var sayfaKap = null, sayfaEller = [];

  /* ---------- Yerleşim: ölçek ve döndürme ---------- */
  function yerlesim() {
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var aci = 0;
    if (ayar.dondur === "oto") aci = vw > vh ? 90 : 0;
    else aci = parseInt(ayar.dondur, 10) || 0;
    var dik = aci === 90 || aci === 270;
    var w = dik ? vh : vw, h = dik ? vw : vh;
    var olcek = w / TASARIM_G;
    if (h / olcek < 1500) olcek = h / 1500;
    durum.aci = aci;
    durum.olcek = olcek;
    document.documentElement.style.fontSize = (100 * olcek) + "px";
    var sw = TASARIM_G * olcek;
    var sol = Math.round((w - sw) / 2);
    sahne.style.width = sw + "px";
    sahne.style.height = h + "px";
    var tr;
    if (aci === 90) tr = "translate(" + vw + "px,0) rotate(90deg) translate(" + sol + "px,0)";
    else if (aci === 270) tr = "translate(0," + vh + "px) rotate(-90deg) translate(" + sol + "px,0)";
    else if (aci === 180) tr = "translate(" + vw + "px," + vh + "px) rotate(180deg) translate(" + sol + "px,0)";
    else tr = "translate(" + sol + "px,0)";
    sahne.style.webkitTransform = tr;
    sahne.style.transform = tr;
    sinifDegis(document.documentElement, "hafif", !!ayar.hafif);
    sinifDegis($("vitrin"), "hareket", !ayar.hafif);

    var alanH = sayfalarEl.offsetHeight / olcek;
    var satir = Math.max(1, Math.floor((alanH - 8 + KART_ARA) / (KART_H + KART_ARA)));
    var degisti = satir !== durum.satir;
    durum.satir = satir;
    rayYerlesim();
    return degisti;
  }

  /* Ekrandaki hareket vektörünü içerik yönüne çevirir */
  function icerikYonu(dx, dy) {
    if (durum.aci === 90) return [dy, -dx];
    if (durum.aci === 270) return [-dy, dx];
    if (durum.aci === 180) return [-dx, -dy];
    return [dx, dy];
  }

  /* ---------- Kategori rayı ---------- */
  var rayOgeH = 136;
  function rayCiz() {
    var h = "", k, i;
    for (i = 0; i < M.kategoriler.length; i++) {
      k = M.kategoriler[i];
      h += '<button class="ray-oge" data-act="kat" data-i="' + i + '">' +
        '<span class="ray-ic">' +
        (k.gorsel ? '<img class="ray-gorsel" src="g/r/' + k.id + '.jpg" width="96" height="96" alt="">' : '<span class="ray-gorsel"></span>') +
        '<span class="ray-yazi"><span class="ray-ad">' + kacir(ad(k)) + '</span>' +
        '<span class="ray-say">' + k.urunler.length + " " + t("urun") + "</span></span></span></button>";
    }
    $("rayListe").innerHTML = h;
    rayYerlesim();
  }
  function rayYerlesim() {
    var liste = $("rayListe");
    if (!liste.firstChild) return;
    var rayH = $("ray").offsetHeight / durum.olcek - 32;
    var n = M.kategoriler.length;
    rayOgeH = Math.max(112, Math.min(136, Math.floor(rayH / n)));
    var ogeler = liste.childNodes, i;
    for (i = 0; i < ogeler.length; i++) {
      ogeler[i].style.height = (rayOgeH / 100) + "rem";
      sinifDegis(ogeler[i], "aktif", i === durum.kat);
    }
    var g = $("rayGosterge");
    g.style.height = ((rayOgeH - 32) / 100) + "rem";
    var kaydir = 0, toplam = n * rayOgeH;
    if (toplam > rayH) {
      kaydir = durum.kat * rayOgeH - (rayH - rayOgeH) / 2;
      kaydir = Math.max(0, Math.min(toplam - rayH, kaydir));
    }
    var y = (durum.kat * rayOgeH + 16 - kaydir) / 100;
    g.style.webkitTransform = g.style.transform = "translate3d(0," + y + "rem,0)";
    liste.style.webkitTransform = liste.style.transform = "translate3d(0," + (-kaydir / 100) + "rem,0)";
  }

  /* ---------- Ürün sayfaları ---------- */
  function kartHtml(u, i) {
    var gorsel = u.gorsel
      ? '<span class="kart-gorsel"><img data-src="g/k/' + u.id + '.jpg" width="356" height="200" alt=""></span>'
      : '<span class="kart-gorsel kart-yok"><img src="g/logo.png" alt=""></span>';
    var ek = u.porsiyon.length > 1 ? "<small>" + u.porsiyon.length + " " + t("secenek") + "</small>" : "";
    return '<button class="kart' + (i % SUTUN === 0 ? " sol" : "") + '" data-act="urun" data-i="' + i + '">' +
      gorsel +
      (u.one ? '<span class="kart-rozet">' + t("onerilen") + "</span>" : "") +
      '<span class="kart-metin"><span class="kart-ad">' + kacir(ad(u)) + "</span>" +
      '<span class="kart-fiyat">' + fiyat(u.fiyat) + ek + "</span></span></button>";
  }

  function katCiz(yon) {
    var k = M.kategoriler[durum.kat];
    var adet = durum.satir * SUTUN;
    durum.sayfaSayisi = Math.max(1, Math.ceil(k.urunler.length / adet));
    if (durum.sayfa >= durum.sayfaSayisi) durum.sayfa = durum.sayfaSayisi - 1;

    $("katAd").innerHTML = kacir(ad(k));
    $("katAcik").innerHTML = kacir(durum.dil === "en" ? "" : k.acik) || "&nbsp;";

    var yeni = document.createElement("div");
    yeni.className = "sayfa-kap" + (yon ? (yon < 0 ? " giris-sol" : " giris") : "");
    var h = "", s, i;
    for (s = 0; s < durum.sayfaSayisi; s++) {
      h += '<div class="sayfa' + (s === durum.sayfa ? " gorunur yerinde" : "") + '">';
      for (i = s * adet; i < Math.min(k.urunler.length, (s + 1) * adet); i++) h += kartHtml(k.urunler[i], i);
      h += "</div>";
    }
    yeni.innerHTML = h;
    var eski = sayfaKap;
    sayfalarEl.appendChild(yeni);
    sayfaKap = yeni;
    sayfaEller = [];
    for (i = 0; i < yeni.childNodes.length; i++) sayfaEller.push(yeni.childNodes[i]);
    gorselYukle(durum.sayfa);
    /* Komşu sayfanın görselleri geçiş bittikten sonra iner, ilk kare hafif kalsın */
    var kap = yeni, komsu = durum.sayfa + 1;
    sonra(function () { if (sayfaKap === kap) gorselYukle(komsu); }, 450);

    if (eski) {
      sinifEkle(eski, "cikis");
      sonra(function () { if (eski.parentNode) eski.parentNode.removeChild(eski); }, 200);
    }
    if (yon) {
      yeni.offsetWidth; /* geçiş başlasın diye yerleşimi zorla */
      sinifSil(yeni, "giris");
      sinifSil(yeni, "giris-sol");
    }
    rayYerlesim();
    altGuncelle();
    seciliYenile();
  }

  function gorselYukle(s) {
    var sayfa = sayfaEller[s];
    if (!sayfa) return;
    var resimler = sayfa.getElementsByTagName("img"), i, r;
    for (i = 0; i < resimler.length; i++) {
      r = resimler[i];
      if (r.getAttribute("data-src")) {
        r.onerror = gorselHatasi;
        r.setAttribute("decoding", "async");
        r.src = r.getAttribute("data-src");
        r.removeAttribute("data-src");
      }
    }
  }
  function gorselHatasi() {
    this.onerror = null;
    this.style.visibility = "hidden";
  }

  function sayfaGit(hedef) {
    if (durum.kayiyor) return false;
    if (hedef < 0 || hedef >= durum.sayfaSayisi || hedef === durum.sayfa) return false;
    var eski = sayfaEller[durum.sayfa], yeni = sayfaEller[hedef];
    var ileri = hedef > durum.sayfa;
    durum.kayiyor = true;
    gorselYukle(hedef);

    sinifSil(yeni, "yerinde");
    sinifSil(yeni, "yukarida");
    sinifSil(yeni, "asagida");
    sinifEkle(yeni, ileri ? "asagida" : "yukarida");
    sinifEkle(yeni, "gorunur");
    yeni.offsetWidth;
    sinifEkle(yeni, "kayiyor");
    sinifEkle(eski, "kayiyor");
    sinifSil(yeni, ileri ? "asagida" : "yukarida");
    sinifEkle(yeni, "yerinde");
    sinifSil(eski, "yerinde");
    sinifEkle(eski, ileri ? "yukarida" : "asagida");

    durum.sayfa = hedef;
    altGuncelle();
    var bitti = false;
    function bitir() {
      if (bitti) return;
      bitti = true;
      sinifSil(eski, "kayiyor");
      sinifSil(yeni, "kayiyor");
      sinifSil(eski, "gorunur");
      durum.kayiyor = false;
      gorselYukle(hedef + (ileri ? 1 : -1));
    }
    sonra(bitir, ayar.hafif ? 230 : 370);
    return true;
  }

  function katGit(i, yon) {
    if (i < 0 || i >= M.kategoriler.length) return;
    if (i === durum.kat && sayfaKap) return;
    var onceki = durum.kat;
    durum.kat = i;
    durum.sayfa = yon < 0 ? 999 : 0;
    durum.kayiyor = false;
    katCiz(yon || (i > onceki ? 1 : -1));
  }

  function ileri() {
    if (!sayfaGit(durum.sayfa + 1) && !durum.kayiyor && durum.sayfa === durum.sayfaSayisi - 1) {
      katGit(durum.kat + 1 < M.kategoriler.length ? durum.kat + 1 : 0, 1);
    }
  }
  function geri() {
    if (!sayfaGit(durum.sayfa - 1) && !durum.kayiyor && durum.sayfa === 0 && durum.kat > 0) {
      katGit(durum.kat - 1, -1);
    }
  }

  function altGuncelle() {
    var k = M.kategoriler, sonSayfa = durum.sayfa === durum.sayfaSayisi - 1;
    var sonrakiKat = k[durum.kat + 1 < k.length ? durum.kat + 1 : 0];
    var oncekiKat = k[durum.kat - 1];
    $("ileriYazi").innerHTML = kacir(sonSayfa ? t("sonraki") + ": " + ad(sonrakiKat) : t("sonrakiSayfa"));
    $("geriYazi").innerHTML = kacir(durum.sayfa === 0 ? (oncekiKat ? t("onceki") + ": " + ad(oncekiKat) : "") : t("oncekiSayfa"));
    sinifDegis($("geriDugme"), "pasif", durum.sayfa === 0 && !oncekiKat);
    $("sayac").innerHTML = durum.sayfaSayisi > 1 ? (durum.sayfa + 1) + " / " + durum.sayfaSayisi : "";
  }

  /* ---------- Ürün detayı ---------- */
  var detayYukleyen = null;
  function detayAc(i, gecis) {
    var k = M.kategoriler[durum.kat];
    var u = k.urunler[i];
    if (!u) return;
    durum.detay = i;
    var d = $("detay"), govde = $("detayGovde");

    var grup = durum.dil === "en" ? (u.grupEn || ad(k)) : (u.grup || ad(k));
    var h = '<span class="dt-grup">' + kacir(grup) + "</span>" +
      '<h2 class="dt-ad">' + kacir(ad(u)) + "</h2>";
    if (!u.porsiyon.length) {
      h += '<div class="dt-fiyat">' + fiyat(u.fiyat) + (u.gram ? "<small>" + kacir(u.gram) + "</small>" : "") + "</div>";
    }
    if (acik(u)) h += '<p class="dt-acik">' + kacir(acik(u)) + "</p>";

    if (u.porsiyon.length) {
      h += '<div class="dt-blok"><span class="dt-baslik">' + t("porsiyon") + "</span>";
      for (var p = 0; p < u.porsiyon.length; p++) {
        var ps = u.porsiyon[p];
        h += '<div class="dt-satir">' + kacir(durum.dil === "en" ? ps.adEn : ps.ad) +
          (ps.gram ? "<em>" + kacir(ps.gram) + "</em>" : "") +
          "<b>" + fiyat(ps.fiyat) + "</b></div>";
      }
      h += "</div>";
    }

    var bilgi = "";
    if (u.kcal) bilgi += '<span class="dt-etiket">' + t("kcal") + ": " + kacir(u.kcal) + "</span>";
    if (u.diyet === "vegetarian") bilgi += '<span class="dt-etiket">' + t("vejetaryen") + "</span>";
    if (u.diyet === "vegan") bilgi += '<span class="dt-etiket">' + t("vegan") + "</span>";
    if (bilgi) h += '<div class="dt-blok"><span class="dt-baslik">' + t("bilgi") + "</span>" + bilgi + "</div>";

    var al = "", a;
    for (a = 0; a < u.alerjen.length; a++) {
      var ae = M.alerjen[u.alerjen[a]];
      if (ae) al += '<span class="dt-etiket">' + kacir(ae[durum.dil] || ae.tr) + "</span>";
    }
    var olasi = [];
    for (a = 0; a < u.olasi.length; a++) {
      var ao = M.alerjen[u.olasi[a]];
      if (ao) olasi.push(ao[durum.dil] || ao.tr);
    }
    h += '<div class="dt-blok"><span class="dt-baslik">' + t("icerir") + "</span>" +
      (al || '<span class="dt-etiket ikincil">' + t("alerjenYok") + "</span>") +
      (olasi.length ? '<span class="dt-not">' + t("olasi") + ": " + kacir(olasi.join(", ")) + "</span>" : "") +
      '<span class="dt-not">' + t("yasal") + "</span></div>";

    function icerikKoy() {
      govde.innerHTML = h;
      sinifDegis(d, "gorselsiz", !u.gorsel);
      sinifSil(govde, "soluk");
    }

    var img = $("detayGorsel");
    if (u.gorsel) {
      var src = "g/d/" + u.id + ".jpg";
      if (gecis) {
        /* Ürünler arası geçişte yeni görsel inene kadar eskisi ekranda kalır */
        sinifEkle(govde, "soluk");
        var yeniImg = new Image();
        detayYukleyen = yeniImg;
        var tamam = function () {
          if (detayYukleyen !== yeniImg) return;
          img.src = src;
          icerikKoy();
        };
        yeniImg.onload = tamam;
        yeniImg.onerror = tamam;
        yeniImg.src = src;
        sonra(function () { if (sinifVar(govde, "soluk")) tamam(); }, 600);
      } else {
        img.src = src;
        icerikKoy();
      }
    } else {
      detayYukleyen = null;
      img.removeAttribute("src");
      icerikKoy();
    }
    if (!sinifVar(d, "acik")) {
      sinifEkle(d, "acik");
      d.setAttribute("aria-hidden", "false");
    }
    seciliYenile();
  }
  function detayKapat() {
    if (durum.detay < 0) return;
    var i = durum.detay;
    durum.detay = -1;
    sinifSil($("detay"), "acik");
    $("detay").setAttribute("aria-hidden", "true");
    /* Kapatılan ürün başka sayfadaysa o sayfaya geç */
    var hedef = Math.floor(i / (durum.satir * SUTUN));
    if (hedef !== durum.sayfa) sayfaGit(hedef);
    durum.bolge = "izgara";
    durum.secili = i;
    seciliYenile();
  }
  function detayKomsu(yon) {
    var n = M.kategoriler[durum.kat].urunler.length;
    detayAc((durum.detay + yon + n) % n, true);
  }

  /* ---------- Bekleme vitrini ---------- */
  var vitrinListe = [], vitrinSira = 0, vitrinZaman = null, vitrinUst = 0;
  (function vitrinHazirla() {
    var oneler = [], digerleri = [], i, j, k;
    for (i = 0; i < M.kategoriler.length; i++) {
      k = M.kategoriler[i];
      var ilk = null;
      for (j = 0; j < k.urunler.length; j++) {
        var u = k.urunler[j];
        if (!u.gorsel) continue;
        if (u.one) oneler.push({ k: i, u: j });
        else if (!ilk) ilk = { k: i, u: j };
      }
      if (ilk) digerleri.push(ilk);
    }
    vitrinListe = oneler.concat(digerleri);
    var adlar = [];
    for (i = 0; i < M.kategoriler.length; i++) adlar.push(kacir(M.kategoriler[i].ad));
    $("vitrinKatlar").innerHTML = adlar.join(" &middot; ");
  })();

  function vitrinGoster(ilk) {
    if (!vitrinListe.length) return;
    var o = vitrinListe[vitrinSira % vitrinListe.length];
    vitrinSira++;
    var k = M.kategoriler[o.k], u = k.urunler[o.u];
    var imgs = [$("vitrinA"), $("vitrinB")];
    var yeni = imgs[vitrinUst], eski = imgs[1 - vitrinUst];
    var metin = document.querySelector(".vitrin-metin");
    var yukleyici = new Image();
    yukleyici.onload = function () {
      if (!durum.vitrin) return;
      yeni.src = yukleyici.src;
      sinifSil(yeni, "gorunur");
      yeni.offsetWidth;
      sinifEkle(yeni, "gorunur");
      sinifSil(eski, "gorunur");
      vitrinUst = 1 - vitrinUst;
      sinifEkle(metin, "soluk");
      sonra(function () {
        $("vitrinKat").innerHTML = kacir(k.ad);
        $("vitrinAd").innerHTML = kacir(u.ad);
        $("vitrinFiyat").innerHTML = fiyat(u.porsiyon.length ? u.porsiyon[0].fiyat : u.fiyat);
        sinifSil(metin, "soluk");
      }, ilk ? 0 : 400);
    };
    yukleyici.src = "g/d/" + u.id + ".jpg";
  }
  function vitrinAc() {
    if (durum.vitrin) return;
    durum.vitrin = true;
    detayKapat();
    sinifEkle($("vitrin"), "acik");
    sinifSil($("ayar"), "acik");
    vitrinGoster(true);
    vitrinZaman = window.setInterval(function () { vitrinGoster(false); }, 7000);
    /* Uzun süre açık kalan tarayıcıyı boşta iken tazele */
    if (simdi() - durum.yuklenme > 12 * 3600 * 1000) sonra(function () { window.location.reload(); }, 1500);
  }
  function vitrinKapat() {
    if (!durum.vitrin) return;
    durum.vitrin = false;
    window.clearInterval(vitrinZaman);
    sinifSil($("vitrin"), "acik");
    if (durum.dil !== "tr") { durum.dil = "tr"; dilUygula(); }
    durum.kat = -1;
    katGit(0, 1);
    durum.bolge = "izgara";
    durum.secili = -1;
    seciliYenile();
  }

  /* ---------- Boşta bekleme ---------- */
  var sonEtkilesim = simdi();
  function etkilesim() { sonEtkilesim = simdi(); }
  window.setInterval(function () {
    if (!durum.vitrin && simdi() - sonEtkilesim > ayar.bekleme * 1000) vitrinAc();
    saatYaz();
  }, 1000);
  function saatYaz() { $("saat").innerHTML = kacir(M.saat || ""); }

  /* ---------- Dil ---------- */
  function dilUygula() {
    var dugmeler = $("dil").childNodes, i;
    for (i = 0; i < dugmeler.length; i++) {
      if (dugmeler[i].nodeType === 1) sinifDegis(dugmeler[i], "aktif", dugmeler[i].getAttribute("data-dil") === durum.dil);
    }
    var t2 = document.querySelectorAll("[data-t]");
    for (i = 0; i < t2.length; i++) t2[i].innerHTML = kacir(t(t2[i].getAttribute("data-t")));
    document.documentElement.lang = durum.dil;
    rayCiz();
    if (sayfaKap) katCiz(0);
    if (durum.detay >= 0) detayAc(durum.detay, false);
  }

  /* ---------- Gizli kurulum ayarları ---------- */
  var gizliSay = 0, gizliIlk = 0;
  function gizliDokunus() {
    var n = simdi();
    if (n - gizliIlk > 4000) { gizliSay = 0; gizliIlk = n; }
    gizliSay++;
    if (gizliSay >= 5) { gizliSay = 0; ayarAc(); }
  }
  function ayarAc() {
    var vw = window.innerWidth, vh = window.innerHeight;
    function secenek(grup, deger, yazi) {
      return '<button class="ayar-sec' + (String(ayar[grup]) === String(deger) ? " aktif" : "") +
        '" data-act="ayar" data-grup="' + grup + '" data-deger="' + deger + '">' + yazi + "</button>";
    }
    var h = "<h2>Kurulum ayarları</h2>" +
      "<p>Ekran: " + vw + " × " + vh + " CSS piksel, piksel oranı " + (window.devicePixelRatio || 1) +
      ". Ayarlar bu cihazda saklanır.</p>" +
      '<div class="ayar-grup"><span class="dt-baslik">Ekran yönü</span>' +
      secenek("dondur", "oto", "Otomatik") + secenek("dondur", "0", "0°") + secenek("dondur", "90", "90°") +
      secenek("dondur", "180", "180°") + secenek("dondur", "270", "270°") + "</div>" +
      '<div class="ayar-grup"><span class="dt-baslik">Vitrine dönme süresi</span>' +
      secenek("bekleme", 30, "30 sn") + secenek("bekleme", 60, "1 dk") + secenek("bekleme", 120, "2 dk") +
      secenek("bekleme", 300, "5 dk") + "</div>" +
      '<div class="ayar-grup"><span class="dt-baslik">Hafif mod (zayıf cihazlar için)</span>' +
      secenek("hafif", 0, "Kapalı") + secenek("hafif", 1, "Açık") + "</div>" +
      '<div class="ayar-grup"><span class="dt-baslik">İşlem</span>' +
      '<button class="ayar-sec" data-act="tamekran">Tam ekran</button>' +
      '<button class="ayar-sec" data-act="yenile">Sayfayı yenile</button>' +
      '<button class="ayar-sec aktif" data-act="ayarkapat">Kapat</button></div>';
    $("ayar").innerHTML = h;
    sinifEkle($("ayar"), "acik");
  }

  function tamEkran() {
    var e = document.documentElement;
    try {
      if (e.requestFullscreen) e.requestFullscreen();
      else if (e.webkitRequestFullscreen) e.webkitRequestFullscreen();
    } catch (err) { /* desteklenmiyor */ }
  }

  /* ---------- Eylemler ---------- */
  function eylem(el) {
    var a = el.getAttribute("data-act");
    var i = parseInt(el.getAttribute("data-i"), 10);
    if (a === "kat") { durum.bolge = "ray"; katGit(i); }
    else if (a === "urun") { durum.secili = i; detayAc(i, false); }
    else if (a === "ileri") ileri();
    else if (a === "geri") geri();
    else if (a === "kapat") detayKapat();
    else if (a === "onceki-urun") detayKomsu(-1);
    else if (a === "sonraki-urun") detayKomsu(1);
    else if (a === "dil") {
      var dl = el.getAttribute("data-dil");
      if (dl !== durum.dil) { durum.dil = dl; dilUygula(); }
    }
    else if (a === "gizli") gizliDokunus();
    else if (a === "ayar") {
      var g = el.getAttribute("data-grup"), dg = el.getAttribute("data-deger");
      ayar[g] = g === "dondur" ? dg : parseInt(dg, 10);
      ayarKaydet();
      if (yerlesim()) katCiz(0);
      ayarAc();
    }
    else if (a === "tamekran") tamEkran();
    else if (a === "yenile") window.location.reload();
    else if (a === "ayarkapat") sinifSil($("ayar"), "acik");
  }

  function eylemBul(el) {
    while (el && el !== sahne && el.nodeType === 1) {
      if (el.getAttribute("data-act")) return el;
      el = el.parentNode;
    }
    return null;
  }

  /* ---------- Dokunma ---------- */
  var dok = null, sonDokunma = 0, ilkTam = false;
  function basiliBirak() {
    if (dok && dok.el) sinifSil(dok.el, "basili");
  }
  function dokunBasla(x, y, hedef) {
    etkilesim();
    var el = eylemBul(hedef);
    dok = { x: x, y: y, t: simdi(), el: el, hareket: false };
    if (el) sinifEkle(el, "basili");
  }
  function dokunHareket(x, y) {
    if (!dok) return;
    if (Math.abs(x - dok.x) > 14 || Math.abs(y - dok.y) > 14) {
      dok.hareket = true;
      basiliBirak();
    }
  }
  function dokunBitir(x, y) {
    if (!dok) return;
    basiliBirak();
    var d = dok;
    dok = null;
    etkilesim();
    if (!ilkTam) { ilkTam = true; tamEkran(); }

    if (durum.vitrin) { vitrinKapat(); return; }

    var v = icerikYonu(x - d.x, y - d.y);
    var esik = ESIK_KAYDIRMA * durum.olcek;
    var dx = v[0], dy = v[1];
    if (Math.abs(dy) > esik && Math.abs(dy) > Math.abs(dx)) {
      if (durum.detay >= 0) { if (dy > 0) detayKapat(); return; }
      if (sinifVar($("ayar"), "acik")) return;
      if (dy < 0) ileri(); else geri();
      return;
    }
    if (Math.abs(dx) > esik) {
      if (durum.detay >= 0) { detayKomsu(dx < 0 ? 1 : -1); return; }
      if (sinifVar($("ayar"), "acik")) return;
      var hedefKat = durum.kat + (dx < 0 ? 1 : -1);
      if (hedefKat >= 0 && hedefKat < M.kategoriler.length) katGit(hedefKat, dx < 0 ? 1 : -1);
      return;
    }
    if (!d.hareket && d.el) eylem(d.el);
  }

  document.addEventListener("touchstart", function (e) {
    var p = e.changedTouches[0];
    sonDokunma = simdi();
    dokunBasla(p.clientX, p.clientY, e.target);
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    var p = e.changedTouches[0];
    if (e.cancelable) e.preventDefault();
    dokunHareket(p.clientX, p.clientY);
  }, { passive: false });
  document.addEventListener("touchend", function (e) {
    var p = e.changedTouches[0];
    sonDokunma = simdi();
    if (e.cancelable) e.preventDefault();
    dokunBitir(p.clientX, p.clientY);
  }, { passive: false });
  document.addEventListener("touchcancel", function () { basiliBirak(); dok = null; }, false);

  /* Fare ya da kumandanın imleç kipi */
  document.addEventListener("mousedown", function (e) {
    if (simdi() - sonDokunma < 800) return;
    dokunBasla(e.clientX, e.clientY, e.target);
  }, false);
  document.addEventListener("mousemove", function (e) {
    if (dok && simdi() - sonDokunma > 800) dokunHareket(e.clientX, e.clientY);
  }, false);
  document.addEventListener("mouseup", function (e) {
    if (simdi() - sonDokunma < 800) return;
    dokunBitir(e.clientX, e.clientY);
  }, false);
  var tekerSon = 0;
  document.addEventListener("wheel", function (e) {
    etkilesim();
    if (durum.vitrin) { vitrinKapat(); return; }
    if (simdi() - tekerSon < 450 || durum.detay >= 0) return;
    tekerSon = simdi();
    if (e.deltaY > 0) ileri(); else if (e.deltaY < 0) geri();
  }, false);
  document.addEventListener("contextmenu", function (e) { e.preventDefault(); }, false);

  /* ---------- Kumanda (yön tuşları) ---------- */
  function seciliYenile() {
    var eskiler = sahne.querySelectorAll(".secili"), i;
    for (i = 0; i < eskiler.length; i++) sinifSil(eskiler[i], "secili");
    if (!kumandaKipi) return;
    var el = null;
    if (durum.detay >= 0) el = document.querySelector('.detay-kapat');
    else if (durum.bolge === "ray") el = $("rayListe").childNodes[durum.kat];
    else if (durum.bolge === "dil") el = document.querySelector('.dil-dugme[data-dil="' + durum.dil + '"]');
    else if (durum.bolge === "izgara" && durum.secili >= 0) el = sahne.querySelector('.sayfa.yerinde .kart[data-i="' + durum.secili + '"]');
    if (el) sinifEkle(el, "secili");
  }
  var kumandaKipi = false;
  function izgaraSinir() {
    var adet = durum.satir * SUTUN;
    var n = M.kategoriler[durum.kat].urunler.length;
    var ilk = durum.sayfa * adet;
    return { ilk: ilk, son: Math.min(n, ilk + adet) - 1, adet: adet, n: n };
  }
  document.addEventListener("keydown", function (e) {
    var k = e.keyCode;
    var SOL = 37, YUKARI = 38, SAG = 39, ASAGI = 40, TAMAM = 13, TAMAM2 = 23, GERI = 27, GERI2 = 8, GERI3 = 4;
    etkilesim();
    if (durum.vitrin) { vitrinKapat(); e.preventDefault(); return; }
    if (sinifVar($("ayar"), "acik")) {
      if (k === GERI || k === GERI2 || k === GERI3) { sinifSil($("ayar"), "acik"); e.preventDefault(); }
      return;
    }
    var bilinen = [SOL, YUKARI, SAG, ASAGI, TAMAM, TAMAM2, GERI, GERI2, GERI3, 33, 34];
    if (bilinen.indexOf(k) < 0) return;
    e.preventDefault();
    kumandaKipi = true;

    if (durum.detay >= 0) {
      if (k === SOL) detayKomsu(-1);
      else if (k === SAG) detayKomsu(1);
      else if (k === GERI || k === GERI2 || k === GERI3 || k === TAMAM || k === TAMAM2) detayKapat();
      return;
    }
    if (k === 34) { ileri(); return; }
    if (k === 33) { geri(); return; }

    if (durum.bolge === "dil") {
      if (k === SOL || k === SAG) { durum.dil = durum.dil === "tr" ? "en" : "tr"; dilUygula(); }
      else if (k === ASAGI) durum.bolge = "ray";
    } else if (durum.bolge === "ray") {
      if (k === YUKARI) { if (durum.kat === 0) durum.bolge = "dil"; else katGit(durum.kat - 1, -1); }
      else if (k === ASAGI) katGit(durum.kat + 1, 1);
      else if (k === SAG || k === TAMAM || k === TAMAM2) { durum.bolge = "izgara"; durum.secili = izgaraSinir().ilk; }
    } else {
      var s = izgaraSinir();
      if (durum.secili < s.ilk || durum.secili > s.son) durum.secili = s.ilk;
      var c = durum.secili;
      if (k === SOL) {
        if (c % SUTUN === 0) durum.bolge = "ray"; else durum.secili = c - 1;
      } else if (k === SAG) {
        if (c % SUTUN < SUTUN - 1 && c + 1 <= s.son) durum.secili = c + 1;
      } else if (k === YUKARI) {
        if (c - SUTUN >= s.ilk) durum.secili = c - SUTUN;
        else if (durum.sayfa > 0) { sayfaGit(durum.sayfa - 1); durum.secili = Math.min(c - SUTUN, s.n - 1); }
        else durum.bolge = "dil";
      } else if (k === ASAGI) {
        if (c + SUTUN <= s.son) durum.secili = c + SUTUN;
        else if (durum.sayfa < durum.sayfaSayisi - 1) { sayfaGit(durum.sayfa + 1); durum.secili = Math.min(c + SUTUN, s.n - 1); }
        else if (c + 1 <= s.son && c % SUTUN === 0) durum.secili = s.son;
      } else if (k === TAMAM || k === TAMAM2) {
        detayAc(c, false);
        return;
      } else if (k === GERI || k === GERI2 || k === GERI3) {
        durum.bolge = "ray";
      }
    }
    seciliYenile();
  }, false);

  /* Android geri tuşu tarayıcıda sayfadan çıkmasın: geçmişe kayıt ekleyip yakala */
  try {
    window.history.pushState({ kiosk: 1 }, "");
    window.addEventListener("popstate", function () {
      etkilesim();
      if (durum.detay >= 0) detayKapat();
      else if (sinifVar($("ayar"), "acik")) sinifSil($("ayar"), "acik");
      window.history.pushState({ kiosk: 1 }, "");
    }, false);
  } catch (e) { /* desteklenmiyor */ }

  /* ---------- Başlat ---------- */
  function basla() {
    if (!M || !M.kategoriler || !M.kategoriler.length) {
      sinifEkle($("hata"), "acik");
      $("hata").innerHTML = "Menü yüklenemedi. Sayfa 30 saniye içinde yeniden denenecek.";
      sonra(function () { window.location.reload(); }, 30000);
      return;
    }
    if (M.vurgu) document.documentElement.style.setProperty("--vurgu", M.vurgu);
    yerlesim();
    dilUygula();
    katCiz(0);
    saatYaz();
    vitrinAc();
    /* Kategori görselleri ve vitrin görselleri ısınsın */
    sonra(function () {
      for (var i = 0; i < Math.min(vitrinListe.length, 4); i++) {
        var o = vitrinListe[i];
        new Image().src = "g/d/" + M.kategoriler[o.k].urunler[o.u].id + ".jpg";
      }
    }, 1500);
  }

  var boyutZaman = null;
  window.addEventListener("resize", function () {
    window.clearTimeout(boyutZaman);
    boyutZaman = sonra(function () {
      durum.kayiyor = false;
      yerlesim();
      katCiz(0);
    }, 200);
  }, false);

  basla();
})();
