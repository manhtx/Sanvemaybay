interface Photo {
  file: string;
  author: string;
  source: string;
  license: string;
  licenseUrl: string;
}

/** Destination photos from Wikimedia Commons, cropped to 3:2. Credits are shown on /photos. */
export const PHOTOS: Readonly<Record<string, Photo>> = {
  AMS: { file: "ams", author: "Basile Morin", source: "https://commons.wikimedia.org/wiki/File:Colorful_windows_and_canal_houses_at_blue_hour_with_water_reflection_in_Damrak_Amsterdam_Netherlands.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  BKK: { file: "bkk", author: "Diego Delso", source: "https://commons.wikimedia.org/wiki/File:Templo_Wat_Arun,_Bangkok,_Tailandia,_2013-08-22,_DD_37.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  BNE: { file: "bne", author: "Deepeshmd", source: "https://commons.wikimedia.org/wiki/File:Brisbane_Skyline_from_Brisbane_River.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  CDG: { file: "cdg", author: "ThePromenader", source: "https://commons.wikimedia.org/wiki/File:Eiffel_st-jacques_horz_jms.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  CXR: { file: "cxr", author: "Kevin King", source: "https://commons.wikimedia.org/wiki/File:Nha_Trang_from_under_canopy.jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  DAD: { file: "dad", author: "Kuroczynski", source: "https://commons.wikimedia.org/wiki/File:Da_Nang_Dragon_Bridge_2020_IMG_4019.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  DLI: { file: "dli", author: "Diane Selwyn (talk)", source: "https://commons.wikimedia.org/wiki/File:Ho_Xuan_Huong_03.jpg", license: "Public domain", licenseUrl: "" },
  DOH: { file: "doh", author: "Sebbe xy", source: "https://commons.wikimedia.org/wiki/File:Doha_skyline0001.JPG", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  DPS: { file: "dps", author: "CEphoto, Uwe Aranas", source: "https://commons.wikimedia.org/wiki/File:Brantan_Bali_Pura-Ulun-Danu-Bratan-01.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  DXB: { file: "dxb", author: "Tim Reckmann from Hamm, Deutschland", source: "https://commons.wikimedia.org/wiki/File:Dubai_Skyline_mit_Burj_Khalifa_(18241030269).jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  FRA: { file: "fra", author: "Thomas Wolf (Der Wolf im Wald)", source: "https://commons.wikimedia.org/wiki/File:Skyline_Frankfurt_2011-01.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  HAN: { file: "han", author: "Rolf Müller", source: "https://commons.wikimedia.org/wiki/File:Hoan_kiem_lake_turtle_tower_hanoi_2007_01.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" },
  HKG: { file: "hkg", author: "Diego Delso", source: "https://commons.wikimedia.org/wiki/File:Vista_del_Puerto_de_Victoria_desde_Sky100,_Hong_Kong,_2013-08-09,_DD_10.JPG", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  HKT: { file: "hkt", author: "Anton Zelenov", source: "https://commons.wikimedia.org/wiki/File:Banana_beach_Phuket_2017_-_06.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  HPH: { file: "hph", author: "Saaremees", source: "https://commons.wikimedia.org/wiki/File:Lan_Ha_Bay-Cat_Ba_Vietnam-Andres_Larin.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  HUI: { file: "hui", author: "Supanut Arunoprayote", source: "https://commons.wikimedia.org/wiki/File:Meridian_Gate,_Hue_(I).jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
  ICN: { file: "icn", author: "Basile Morin", source: "https://commons.wikimedia.org/wiki/File:Front_view_of_the_Eastern_side_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_in_Seoul.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  IST: { file: "ist", author: "Till Niermann", source: "https://commons.wikimedia.org/wiki/File:New_Mosque,_Istanbul,_from_Bosphorus.jpg", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
  JFK: { file: "jfk", author: "Christian David", source: "https://commons.wikimedia.org/wiki/File:Lower_Manhattan_skyline_from_New_York_Harbor,_New_York.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  KIX: { file: "kix", author: "Martin Falbisoner", source: "https://commons.wikimedia.org/wiki/File:Osaka_Castle_Outer_Moat_and_Osaka_Business_Park,_November_2016.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  KUL: { file: "kul", author: "James Kerwin from Tbilisi", source: "https://commons.wikimedia.org/wiki/File:The_Twins_SE_Asia_2019_(49171985716).jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  LAX: { file: "lax", author: "dconvertini", source: "https://commons.wikimedia.org/wiki/File:Los_Angeles_skyline_2022.jpg", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0" },
  LHR: { file: "lhr", author: "Diego Delso", source: "https://commons.wikimedia.org/wiki/File:Puente_de_la_Torre,_Londres,_Inglaterra,_2014-08-11,_DD_092.JPG", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  MEL: { file: "mel", author: "DXR", source: "https://commons.wikimedia.org/wiki/File:Northwest_view_of_South_Yarra_skyline_20230221_1.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  MNL: { file: "mnl", author: "Keiko57", source: "https://commons.wikimedia.org/wiki/File:Manila_Sunset_from_C5.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  NRT: { file: "nrt", author: "David Kernan", source: "https://commons.wikimedia.org/wiki/File:Minato_City,_Tokyo,_Japan.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
  PQC: { file: "pqc", author: "Elmschrat", source: "https://commons.wikimedia.org/wiki/File:2_Phu_Quoc_beach.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  PUS: { file: "pus", author: "Hankook12", source: "https://commons.wikimedia.org/wiki/File:Haeundae_Busan_South_Korea_03.jpg", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en" },
  SFO: { file: "sfo", author: "Brocken Inaglory", source: "https://commons.wikimedia.org/wiki/File:Fort_Point_National_Historic_Site_and_Golden_Gate_Bridge.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  SGN: { file: "sgn", author: "Jim 陳", source: "https://commons.wikimedia.org/wiki/File:Ho_Chi_Minh_City_Skyline_(night).jpg", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0" },
  SIN: { file: "sin", author: "Basile Morin", source: "https://commons.wikimedia.org/wiki/File:Skylines_of_the_Central_Business_District,_Singapore_at_sunset.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  SYD: { file: "syd", author: "Bernard Gagnon", source: "https://commons.wikimedia.org/wiki/File:Sydney_Opera_House_01.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  TPE: { file: "tpe", author: "CEphoto, Uwe Aranas", source: "https://commons.wikimedia.org/wiki/File:Taipei_Taiwan_Taipei-101-Tower-01.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  VCA: { file: "vca", author: "Vyacheslav Argenberg", source: "https://commons.wikimedia.org/wiki/File:Can_Tho,_Vietnam,_Floating_Market,_Sale.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
  VDO: { file: "vdo", author: "Jakub Hałun", source: "https://commons.wikimedia.org/wiki/File:View_of_sea_from_Titov_Island,_Ha_Long_Bay,_Vietnam,_20240128_1337_3732.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
  BOM: { file: "bom", author: "Cididity Hat", source: "https://commons.wikimedia.org/wiki/File:Mumbai_Skyline_at_Night.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  CAI: { file: "cai", author: "Vyacheslav Argenberg", source: "https://commons.wikimedia.org/wiki/File:Cairo_skyline,_Panoramic_view,_Egypt.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
  CAN: { file: "can", author: "中少", source: "https://commons.wikimedia.org/wiki/File:Guangzhou_Skyline_20190731.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  CGK: { file: "cgk", author: "Gunawan Kartapranata", source: "https://commons.wikimedia.org/wiki/File:Jakarta_Panorama.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  MAD: { file: "mad", author: "Luis García (Zaqarbal)", source: "https://commons.wikimedia.org/wiki/File:Edificios_Skyline_Madrid_03.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  MEX: { file: "mex", author: "Francisco Anzola", source: "https://commons.wikimedia.org/wiki/File:Mexico_City_Skyline_(5604867225).jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  NBO: { file: "nbo", author: "Timothy A. Gonsalves.  Feel free to use my photos, but p", source: "https://commons.wikimedia.org/wiki/File:Buffalo_Nairobi_Skyline_Savannah_Kenya_May19_R1600769.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  VIE: { file: "vie", author: "Sohom Datta", source: "https://commons.wikimedia.org/wiki/File:Vienna_skyline_across_the_Danube_river.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" },
};

/** Airports that serve a city whose photo we already have. */
const SAME_CITY: Record<string, string> = { DMK: "BKK", HND: "NRT" };

export function photoFor(code: string): Photo | undefined {
  return PHOTOS[SAME_CITY[code] ?? code];
}

export const hasPhoto = (code: string): boolean => photoFor(code) !== undefined;
