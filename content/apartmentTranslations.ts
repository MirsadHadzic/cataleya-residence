// content/apartmentTranslations.ts
// Apartment texts in the other site languages. English lives in the database (Admin -> Apartmani)
// and in prisma/apartment-content.json. A translated text is shown only while the English text in
// the database is still the one it was translated from (see lib/localizeApartment.ts), so an edit
// in the admin never hides behind an old translation.

export interface ApartmentText {
  tagline: string
  description: string
  longDescription: string
  /** Same order as the English amenities, so each item keeps its icon. */
  amenities: string[]
}

type Translations = Record<string, Record<string, ApartmentText>>

export const APARTMENT_TRANSLATIONS: Translations = {
  bs: {
    'president-suite': {
      tagline: 'Prostrana jednosobna · Do 4 osobe · Pogled na vrt',
      description:
        'Prostran jednosoban apartman od 66 m² s produženim king-size krevetom, dva kauča na razvlačenje i terasom s pogledom na vrt i planine, za do četiri osobe.',
      longDescription:
        'Cataleya 1 je prostran jednosoban apartman od 66 m² sa svijetlim dnevnim boravkom, čajnom kuhinjom i terasom s pogledom na vrt i planine.\n\nU spavaćoj sobi je produženi king-size krevet, a dva kauča na razvlačenje u dnevnom boravku daju mjesta za do četiri osobe. Tu su aparat za kafu, trpezarijski sto, radni sto i drugi toalet, a u kupatilu vas čekaju bademantili, papuče i fen.\n\nParking je besplatan u sklopu objekta, prodavnica je u prizemlju zgrade, a do Međunarodnog aerodroma Sarajevo ima oko pet minuta vožnje. Odličan izbor za parove, poslovna putovanja i porodice do četiri člana.',
      amenities: [
        'Produženi king-size krevet',
        '2 kauča na razvlačenje',
        'Terasa s pogledom na vrt i planine',
        'Čajna kuhinja s aparatom za kafu',
        'Besplatan Wi-Fi',
        'Klima-uređaj',
        'Grijanje',
        'TV ravnog ekrana',
        'Radni sto',
        'Drugi toalet',
        'Bademantili i fen',
        'Zaseban ulaz',
        'Besplatan privatni parking',
        'Prodavnica u zgradi',
        'Prevoz s aerodroma (uz doplatu)',
      ],
    },
    'maison-noire': {
      tagline: 'Moderna jednosobna · Do 4 osobe · Prvi sprat',
      description:
        'Moderan jednosoban apartman od 46 m² na prvom spratu, za do četiri osobe, s čajnom kuhinjom, mašinom za veš, brzim Wi-Fijem i besplatnim privatnim parkingom.',
      longDescription:
        'Cataleya 2 je jednosoban apartman od 46 m² na prvom spratu naše zgrade na Ilidži. Topli bež tonovi spajaju se s tamnim letvičastim panelima, zidovima s efektom mramora i mekim LED osvjetljenjem.\n\nU spavaćoj sobi je king-size krevet, a dva kauča na razvlačenje u dnevnom boravku daju mjesta za do četiri osobe. Čajna kuhinja ima ploču za kuhanje, rernu, mikrotalasnu i šank za doručak, a tu su i mašina za veš i radni sto za duže boravke.\n\nWi-Fi je brz i besplatan, parking je besplatan u sklopu objekta, a prodavnica je odmah u prizemlju. Do Međunarodnog aerodroma Sarajevo ima oko pet minuta vožnje.',
      amenities: [
        'King-size krevet',
        '2 kauča na razvlačenje',
        'Čajna kuhinja s rernom',
        'Mašina za veš',
        'Brz besplatan Wi-Fi',
        'Klima-uređaj',
        'Grijanje',
        'TV sa streamingom',
        'Radni sto',
        'Spa kada',
        'Bademantili i fen',
        'Zaseban ulaz',
        'Besplatan privatni parking',
        'Prodavnica u zgradi',
        'Prevoz s aerodroma (uz doplatu)',
      ],
    },
    'lumiere-apartment': {
      tagline: 'Dvije spavaće sobe · Do 6 osoba · Smaragdni enterijer',
      description:
        'Naš najveći apartman: 75 m² s dvije spavaće sobe, dva kauča na razvlačenje i potpuno opremljenom kuhinjom, za do šest osoba. Besplatan privatni parking i prodavnica u prizemlju.',
      longDescription:
        'Cataleya 3 je naš najveći apartman, sa 75 m² za porodice i grupe do šest osoba. Izdvaja se bojama: smaragdne baršunaste sofe s jastucima boje senfa, letvičasti drveni paneli i zeleni plafon s mekim LED osvjetljenjem.\n\nObje spavaće sobe imaju king-size krevet, a u dnevnom boravku su dva kauča na razvlačenje. Kuhinja ima mašinu za suđe, mikrotalasnu i sve što treba za kuhanje, a tu je i mašina za veš. U kupatilu vas čekaju bademantili, papuče i fen.\n\nParking je besplatan odmah ispred, prodavnica je u prizemlju, a javni prevoz do grada staje u blizini. Do Međunarodnog aerodroma Sarajevo ima oko pet minuta vožnje. Apartman je na višem spratu, do kojeg se dolazi stepenicama.',
      amenities: [
        '2 king-size kreveta',
        '2 kauča na razvlačenje',
        'Potpuno opremljena kuhinja',
        'Mašina za suđe',
        'Mašina za veš',
        'Besplatan Wi-Fi',
        'Klima-uređaj',
        'Grijanje',
        'TV ravnog ekrana',
        'Bademantili i fen',
        'Pogled na grad',
        'Zaseban ulaz',
        'Besplatan privatni parking',
        'Prodavnica u zgradi',
        'Prevoz s aerodroma (uz doplatu)',
      ],
    },
  },

  de: {
    'president-suite': {
      tagline: 'Großzügig, 1 Schlafzimmer · Bis 4 Gäste · Gartenblick',
      description:
        'Großzügiges Apartment mit 66 m² und einem Schlafzimmer, extralangem Kingsize-Bett, zwei Schlafsofas und einer Terrasse mit Garten- und Bergblick, für bis zu vier Gäste.',
      longDescription:
        'Cataleya 1 ist ein großzügiges Apartment mit 66 m² und einem Schlafzimmer, hellem Wohnzimmer, Küchenzeile und einer Terrasse mit Blick auf den Garten und die Berge.\n\nIm Schlafzimmer steht ein extralanges Kingsize-Bett, und zwei Schlafsofas im Wohnzimmer bieten Platz für bis zu vier Gäste. Es gibt eine Kaffeemaschine, einen Esstisch, einen Schreibtisch und ein zweites WC; im Bad liegen Bademäntel, Hausschuhe und ein Föhn bereit.\n\nParken ist kostenlos direkt am Haus, ein Lebensmittelgeschäft liegt im Erdgeschoss, und der Internationale Flughafen Sarajevo ist etwa fünf Autominuten entfernt. Ideal für Paare, Geschäftsreisen und Familien mit bis zu vier Personen.',
      amenities: [
        'Extralanges Kingsize-Bett',
        '2 Schlafsofas',
        'Terrasse mit Garten- und Bergblick',
        'Küchenzeile mit Kaffeemaschine',
        'Kostenloses WLAN',
        'Klimaanlage',
        'Heizung',
        'Flachbild-TV',
        'Schreibtisch',
        'Zweites WC',
        'Bademäntel & Föhn',
        'Eigener Eingang',
        'Kostenloser Privatparkplatz',
        'Lebensmittelgeschäft im Haus',
        'Flughafentransfer (gegen Aufpreis)',
      ],
    },
    'maison-noire': {
      tagline: 'Modern, 1 Schlafzimmer · Bis 4 Gäste · 1. Stock',
      description:
        'Modernes Apartment mit 46 m² und einem Schlafzimmer im ersten Stock, für bis zu vier Gäste, mit Küchenzeile, Waschmaschine, schnellem WLAN und kostenlosem Privatparkplatz.',
      longDescription:
        'Cataleya 2 ist ein Apartment mit 46 m² und einem Schlafzimmer im ersten Stock unseres Hauses in Ilidža. Warme Beigetöne treffen auf dunkle Lamellenpaneele, Wände in Marmoroptik und sanftes LED-Licht.\n\nIm Schlafzimmer steht ein Kingsize-Bett, und zwei Schlafsofas im Wohnzimmer bieten Platz für bis zu vier Gäste. Die Küchenzeile hat Kochfeld, Backofen, Mikrowelle und eine Frühstückstheke; dazu gibt es eine Waschmaschine und einen Schreibtisch für längere Aufenthalte.\n\nDas WLAN ist schnell und kostenlos, Parken ist kostenlos direkt am Haus, und ein Lebensmittelgeschäft liegt gleich im Erdgeschoss. Der Internationale Flughafen Sarajevo ist etwa fünf Autominuten entfernt.',
      amenities: [
        'Kingsize-Bett',
        '2 Schlafsofas',
        'Küchenzeile mit Backofen',
        'Waschmaschine',
        'Schnelles kostenloses WLAN',
        'Klimaanlage',
        'Heizung',
        'TV mit Streaming',
        'Schreibtisch',
        'Whirlpool-Badewanne',
        'Bademäntel & Föhn',
        'Eigener Eingang',
        'Kostenloser Privatparkplatz',
        'Lebensmittelgeschäft im Haus',
        'Flughafentransfer (gegen Aufpreis)',
      ],
    },
    'lumiere-apartment': {
      tagline: 'Zwei Schlafzimmer · Bis 6 Gäste · Smaragdgrünes Interieur',
      description:
        'Unser größtes Apartment: 75 m² mit zwei Schlafzimmern, zwei Schlafsofas und voll ausgestatteter Küche, für bis zu sechs Gäste. Kostenloser Privatparkplatz und Lebensmittelgeschäft im Erdgeschoss.',
      longDescription:
        'Cataleya 3 ist unser größtes Apartment, mit 75 m² für Familien und Gruppen bis zu sechs Personen. Besonders sind seine Farben: smaragdgrüne Samtsofas mit senfgelben Kissen, Holzlamellen und eine grüne Decke mit sanftem LED-Licht.\n\nBeide Schlafzimmer haben ein Kingsize-Bett, im Wohnzimmer stehen zwei Schlafsofas. Die Küche hat Geschirrspüler, Mikrowelle und alles zum Kochen, dazu gibt es eine Waschmaschine. Im Bad liegen Bademäntel, Hausschuhe und ein Föhn bereit.\n\nParken ist kostenlos direkt vor dem Haus, ein Lebensmittelgeschäft liegt im Erdgeschoss, und öffentliche Verkehrsmittel in die Stadt halten in der Nähe. Der Internationale Flughafen Sarajevo ist etwa fünf Autominuten entfernt. Das Apartment liegt in einem oberen Stockwerk und ist über eine Treppe erreichbar.',
      amenities: [
        '2 Kingsize-Betten',
        '2 Schlafsofas',
        'Voll ausgestattete Küche',
        'Geschirrspüler',
        'Waschmaschine',
        'Kostenloses WLAN',
        'Klimaanlage',
        'Heizung',
        'Flachbild-TV',
        'Bademäntel & Föhn',
        'Stadtblick',
        'Eigener Eingang',
        'Kostenloser Privatparkplatz',
        'Lebensmittelgeschäft im Haus',
        'Flughafentransfer (gegen Aufpreis)',
      ],
    },
  },

  tr: {
    'president-suite': {
      tagline: 'Geniş, tek yatak odalı · 4 kişilik · Bahçe manzaralı',
      description:
        'Ekstra uzun king-size yatağı, iki çekyatı ve bahçe ile dağ manzaralı terası olan, 4 kişiye kadar konaklama sunan 66 m² tek yatak odalı daire.',
      longDescription:
        'Cataleya 1; aydınlık bir oturma odası, mini mutfağı ve bahçe ile dağ manzaralı terası olan 66 m² genişliğinde, tek yatak odalı ferah bir dairedir.\n\nYatak odasında ekstra uzun bir king-size yatak bulunur; oturma odasındaki iki çekyat ile daire 4 kişiye kadar konaklama sunar. Kahve makinesi, yemek masası, çalışma masası ve ikinci bir tuvalet de vardır; banyoda bornoz, terlik ve saç kurutma makinesi sizi bekler.\n\nBinada ücretsiz otopark vardır, zemin katta bir market bulunur ve Saraybosna Uluslararası Havalimanı arabayla yaklaşık beş dakika uzaklıktadır. Çiftler, iş seyahatleri ve 4 kişiye kadar aileler için ideal.',
      amenities: [
        'Ekstra uzun king-size yatak',
        '2 çekyat',
        'Bahçe ve dağ manzaralı teras',
        'Kahve makineli mini mutfak',
        'Ücretsiz Wi-Fi',
        'Klima',
        'Isıtma',
        'Düz ekran TV',
        'Çalışma masası',
        'İkinci tuvalet',
        'Bornoz ve saç kurutma makinesi',
        'Özel giriş',
        'Ücretsiz özel otopark',
        'Binada market',
        'Havalimanı transferi (ek ücretli)',
      ],
    },
    'maison-noire': {
      tagline: 'Modern, tek yatak odalı · 4 kişilik · Birinci kat',
      description:
        'Birinci katta, 4 kişiye kadar konaklama sunan 46 m² modern daire: mini mutfak, çamaşır makinesi, hızlı Wi-Fi ve ücretsiz özel otopark.',
      longDescription:
        'Cataleya 2, Ilidža\'daki binamızın birinci katında yer alan 46 m² genişliğinde, tek yatak odalı bir dairedir. Sıcak bej tonlar; koyu renkli lamel paneller, mermer görünümlü duvarlar ve yumuşak LED aydınlatmayla buluşur.\n\nYatak odasında king-size bir yatak bulunur; oturma odasındaki iki çekyat ile daire 4 kişiye kadar konaklama sunar. Mini mutfakta ocak, fırın, mikrodalga ve kahvaltı tezgâhı vardır; uzun konaklamalar için çamaşır makinesi ve çalışma masası da mevcuttur.\n\nWi-Fi hızlı ve ücretsizdir, binada ücretsiz otopark vardır ve market hemen zemin kattadır. Saraybosna Uluslararası Havalimanı arabayla yaklaşık beş dakika uzaklıktadır.',
      amenities: [
        'King-size yatak',
        '2 çekyat',
        'Fırınlı mini mutfak',
        'Çamaşır makinesi',
        'Hızlı ücretsiz Wi-Fi',
        'Klima',
        'Isıtma',
        'Yayın hizmetli TV',
        'Çalışma masası',
        'Spa küveti',
        'Bornoz ve saç kurutma makinesi',
        'Özel giriş',
        'Ücretsiz özel otopark',
        'Binada market',
        'Havalimanı transferi (ek ücretli)',
      ],
    },
    'lumiere-apartment': {
      tagline: 'İki yatak odası · 6 kişilik · Zümrüt yeşili iç mekân',
      description:
        'En büyük dairemiz: iki yatak odası, iki çekyat ve tam donanımlı mutfağıyla 6 kişiye kadar konaklama sunan 75 m². Ücretsiz özel otopark ve zemin katta market.',
      longDescription:
        'Cataleya 3, aileler ve 6 kişiye kadar gruplar için 75 m² sunan en büyük dairemizdir. Onu renkleri farklı kılar: hardal rengi yastıklı zümrüt yeşili kadife kanepeler, ahşap lamel paneller ve yumuşak LED ışıklı yeşil tavan.\n\nHer iki yatak odasında da king-size yatak, oturma odasında ise iki çekyat bulunur. Mutfakta bulaşık makinesi, mikrodalga ve yemek pişirmek için gereken her şey vardır; ayrıca çamaşır makinesi de mevcuttur. Banyoda bornoz, terlik ve saç kurutma makinesi sizi bekler.\n\nÜcretsiz otopark binanın hemen önündedir, market zemin kattadır ve şehre giden toplu taşıma araçları yakından geçer. Saraybosna Uluslararası Havalimanı arabayla yaklaşık beş dakika uzaklıktadır. Daire, merdivenle çıkılan üst bir kattadır.',
      amenities: [
        '2 king-size yatak',
        '2 çekyat',
        'Tam donanımlı mutfak',
        'Bulaşık makinesi',
        'Çamaşır makinesi',
        'Ücretsiz Wi-Fi',
        'Klima',
        'Isıtma',
        'Düz ekran TV',
        'Bornoz ve saç kurutma makinesi',
        'Şehir manzarası',
        'Özel giriş',
        'Ücretsiz özel otopark',
        'Binada market',
        'Havalimanı transferi (ek ücretli)',
      ],
    },
  },

  ar: {
    'president-suite': {
      tagline: 'غرفة نوم واحدة فسيحة · حتى 4 ضيوف · إطلالة على الحديقة',
      description:
        'شقة فسيحة بمساحة 66 م² وغرفة نوم واحدة، فيها سرير كينغ إضافي الطول وأريكتان قابلتان للتحويل إلى سرير وفناء يطل على الحديقة والجبال، وتتسع لأربعة ضيوف.',
      longDescription:
        'Cataleya 1 شقة فسيحة بمساحة 66 م² تضم غرفة نوم واحدة، وغرفة معيشة مشرقة، ومطبخًا صغيرًا، وفناءً يطل على الحديقة والجبال.\n\nفي غرفة النوم سرير كينغ إضافي الطول، وفي غرفة المعيشة أريكتان قابلتان للتحويل إلى سرير، لتتسع الشقة لأربعة ضيوف. تتوفر آلة قهوة وطاولة طعام ومكتب ودورة مياه ثانية، وفي الحمام أرواب استحمام وخُفّان ومجفف شعر.\n\nموقف السيارات مجاني في المبنى، ومتجر البقالة في الطابق الأرضي، ومطار سراييفو الدولي على بُعد نحو خمس دقائق بالسيارة. خيار مناسب للأزواج ورحلات العمل والعائلات حتى أربعة أشخاص.',
      amenities: [
        'سرير كينغ إضافي الطول',
        'أريكتان قابلتان للتحويل إلى سرير',
        'فناء يطل على الحديقة والجبال',
        'مطبخ صغير مع آلة قهوة',
        'واي فاي مجاني',
        'تكييف',
        'تدفئة',
        'تلفزيون بشاشة مسطحة',
        'مكتب للعمل',
        'دورة مياه ثانية',
        'أرواب استحمام ومجفف شعر',
        'مدخل خاص',
        'موقف سيارات خاص مجاني',
        'متجر بقالة في المبنى',
        'توصيل من المطار وإليه (برسوم إضافية)',
      ],
    },
    'maison-noire': {
      tagline: 'غرفة نوم واحدة عصرية · حتى 4 ضيوف · الطابق الأول',
      description:
        'شقة عصرية بمساحة 46 م² وغرفة نوم واحدة في الطابق الأول، تتسع لأربعة ضيوف، مع مطبخ صغير وغسالة ملابس وواي فاي سريع وموقف سيارات خاص مجاني.',
      longDescription:
        'Cataleya 2 شقة بمساحة 46 م² وغرفة نوم واحدة في الطابق الأول من مبنانا في إليجا. تلتقي فيها درجات البيج الدافئة مع ألواح خشبية داكنة وجدران بلمسة رخامية وإضاءة LED ناعمة.\n\nفي غرفة النوم سرير كينغ، وفي غرفة المعيشة أريكتان قابلتان للتحويل إلى سرير، لتتسع الشقة لأربعة ضيوف. يضم المطبخ الصغير موقدًا وفرنًا وميكروويف وطاولة إفطار، كما تتوفر غسالة ملابس ومكتب للإقامات الطويلة.\n\nالواي فاي سريع ومجاني، وموقف السيارات مجاني في المبنى، ومتجر البقالة في الطابق الأرضي مباشرة. مطار سراييفو الدولي على بُعد نحو خمس دقائق بالسيارة.',
      amenities: [
        'سرير كينغ',
        'أريكتان قابلتان للتحويل إلى سرير',
        'مطبخ صغير مع فرن',
        'غسالة ملابس',
        'واي فاي سريع ومجاني',
        'تكييف',
        'تدفئة',
        'تلفزيون مع خدمات البث',
        'مكتب للعمل',
        'حوض استحمام سبا',
        'أرواب استحمام ومجفف شعر',
        'مدخل خاص',
        'موقف سيارات خاص مجاني',
        'متجر بقالة في المبنى',
        'توصيل من المطار وإليه (برسوم إضافية)',
      ],
    },
    'lumiere-apartment': {
      tagline: 'غرفتا نوم · حتى 6 ضيوف · تصميم بلون الزمرد',
      description:
        'أكبر شققنا: 75 م² مع غرفتي نوم وأريكتين قابلتين للتحويل إلى سرير ومطبخ مجهز بالكامل، وتتسع لستة ضيوف. موقف سيارات خاص مجاني ومتجر بقالة في الطابق الأرضي.',
      longDescription:
        'Cataleya 3 أكبر شققنا، بمساحة 75 م² للعائلات والمجموعات حتى ستة أشخاص. ما يميزها ألوانها: أرائك مخملية بلون الزمرد مع وسائد بلون الخردل، وألواح خشبية، وسقف أخضر بإضاءة LED ناعمة.\n\nفي كل من غرفتي النوم سرير كينغ، وفي غرفة المعيشة أريكتان قابلتان للتحويل إلى سرير. يضم المطبخ غسالة صحون وميكروويف وكل ما تحتاجه للطهي، كما تتوفر غسالة ملابس. وفي الحمام أرواب استحمام وخُفّان ومجفف شعر.\n\nموقف السيارات مجاني أمام المبنى مباشرة، ومتجر البقالة في الطابق الأرضي، ووسائل النقل العام إلى المدينة تتوقف بالقرب. مطار سراييفو الدولي على بُعد نحو خمس دقائق بالسيارة. تقع الشقة في طابق علوي يُصعد إليه بالدرج.',
      amenities: [
        'سريرا كينغ',
        'أريكتان قابلتان للتحويل إلى سرير',
        'مطبخ مجهز بالكامل',
        'غسالة صحون',
        'غسالة ملابس',
        'واي فاي مجاني',
        'تكييف',
        'تدفئة',
        'تلفزيون بشاشة مسطحة',
        'أرواب استحمام ومجفف شعر',
        'إطلالة على المدينة',
        'مدخل خاص',
        'موقف سيارات خاص مجاني',
        'متجر بقالة في المبنى',
        'توصيل من المطار وإليه (برسوم إضافية)',
      ],
    },
  },
}
