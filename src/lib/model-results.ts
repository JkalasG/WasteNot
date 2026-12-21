/**
 * What `ml/RESULTADOS.md` measured, as data, so the results screen shows it in both languages.
 * Generated from that report: change the report, not these numbers. Percentages are 0-100.
 */
export const freshnessRows: { key: string; photos: number; acc: [number, number]; spoiledBlocked: [number, number]; freshBlocked: [number, number] }[] = [
  {
    "key": "fruit",
    "photos": 599,
    "acc": [
      98.7,
      98.8
    ],
    "spoiledBlocked": [
      92.5,
      92.5
    ],
    "freshBlocked": [
      0.0,
      0.3
    ]
  },
  {
    "key": "vegetable",
    "photos": 578,
    "acc": [
      96.0,
      96.4
    ],
    "spoiledBlocked": [
      89.9,
      93.5
    ],
    "freshBlocked": [
      0.3,
      1.3
    ]
  },
  {
    "key": "meat",
    "photos": 268,
    "acc": [
      56.3,
      100.0
    ],
    "spoiledBlocked": [
      100.0,
      100.0
    ],
    "freshBlocked": [
      0.0,
      0.0
    ]
  },
  {
    "key": "chicken",
    "photos": 59,
    "acc": [
      30.5,
      100.0
    ],
    "spoiledBlocked": [
      7.7,
      84.6
    ],
    "freshBlocked": [
      0.0,
      0.0
    ]
  },
  {
    "key": "fish",
    "photos": 719,
    "acc": [
      46.0,
      83.4
    ],
    "spoiledBlocked": [
      60.0,
      76.8
    ],
    "freshBlocked": [
      73.5,
      0.0
    ]
  },
  {
    "key": "bread",
    "photos": 62,
    "acc": [
      32.3,
      96.8
    ],
    "spoiledBlocked": [
      88.9,
      88.9
    ],
    "freshBlocked": [
      35.8,
      0.0
    ]
  },
  {
    "key": "fruitVegBig",
    "photos": 5200,
    "acc": [
      76.3,
      78.8
    ],
    "spoiledBlocked": [
      49.7,
      61.3
    ],
    "freshBlocked": [
      5.1,
      7.6
    ]
  },
  {
    "key": "newProducts",
    "photos": 1600,
    "acc": [
      63.3,
      72.1
    ],
    "spoiledBlocked": [
      27.5,
      31.0
    ],
    "freshBlocked": [
      3.6,
      4.1
    ]
  }
];

export const gateRows: { cls: string; photos: number; right: number; notFood: number; packaged: number }[] = [
  {
    "cls": "PRODUCE",
    "photos": 500,
    "right": 98.2,
    "notFood": 0.0,
    "packaged": 0.0
  },
  {
    "cls": "PROTEIN",
    "photos": 359,
    "right": 100.0,
    "notFood": 0.0,
    "packaged": 0.0
  },
  {
    "cls": "BAKERY",
    "photos": 62,
    "right": 96.8,
    "notFood": 0.0,
    "packaged": 0.0
  },
  {
    "cls": "PACKAGED",
    "photos": 781,
    "right": 100.0,
    "notFood": 0.0,
    "packaged": 100.0
  },
  {
    "cls": "NOT_FOOD",
    "photos": 500,
    "right": 99.8,
    "notFood": 97.6,
    "packaged": 0.0
  }
];

export const flowRows: { set: string; kind: string; photos: number; published: number; blocked: number; unchecked: number; notFood: number }[] = [
  {
    "set": "held",
    "kind": "fresh",
    "photos": 913,
    "published": 99.2,
    "blocked": 0.5,
    "unchecked": 0.0,
    "notFood": 0.2
  },
  {
    "set": "held",
    "kind": "spoiled",
    "photos": 1036,
    "published": 12.6,
    "blocked": 87.2,
    "unchecked": 0.0,
    "notFood": 0.2
  },
  {
    "set": "fruitVeg",
    "kind": "fresh",
    "photos": 2600,
    "published": 90.6,
    "blocked": 7.3,
    "unchecked": 0.0,
    "notFood": 2.1
  },
  {
    "set": "fruitVeg",
    "kind": "spoiled",
    "photos": 2600,
    "published": 36.6,
    "blocked": 58.1,
    "unchecked": 0.0,
    "notFood": 5.3
  },
  {
    "set": "newProducts",
    "kind": "fresh",
    "photos": 500,
    "published": 95.4,
    "blocked": 3.4,
    "unchecked": 0.0,
    "notFood": 1.2
  },
  {
    "set": "newProducts",
    "kind": "spoiled",
    "photos": 500,
    "published": 72.0,
    "blocked": 24.6,
    "unchecked": 0.0,
    "notFood": 3.4
  },
  {
    "set": "dishes",
    "kind": "food",
    "photos": 2000,
    "published": 66.3,
    "blocked": 17.0,
    "unchecked": 0.0,
    "notFood": 16.7
  }
];

export const thresholdRows: { threshold: number; spoiled: number; fresh: number }[] = [
  {
    "threshold": 50,
    "spoiled": 80.7,
    "fresh": 15.8
  },
  {
    "threshold": 70,
    "spoiled": 76.1,
    "fresh": 11.5
  },
  {
    "threshold": 80,
    "spoiled": 72.6,
    "fresh": 8.8
  },
  {
    "threshold": 85,
    "spoiled": 70.5,
    "fresh": 7.3
  },
  {
    "threshold": 90,
    "spoiled": 66.4,
    "fresh": 5.6
  },
  {
    "threshold": 95,
    "spoiled": 57.2,
    "fresh": 3.1
  }
];

export const webRows: { group: string; photos: number; expected: string; acc: number; published: number; blocked: number; packaged: number; notFood: number }[] = [
  {
    "group": "freshProduce",
    "photos": 83,
    "expected": "publish",
    "acc": 78.3,
    "published": 65,
    "blocked": 3,
    "packaged": 0,
    "notFood": 15
  },
  {
    "group": "freshBread",
    "photos": 58,
    "expected": "publish",
    "acc": 86.2,
    "published": 50,
    "blocked": 3,
    "packaged": 0,
    "notFood": 5
  },
  {
    "group": "rawMeat",
    "photos": 53,
    "expected": "publish",
    "acc": 62.3,
    "published": 33,
    "blocked": 2,
    "packaged": 0,
    "notFood": 18
  },
  {
    "group": "spoiledProduce",
    "photos": 23,
    "expected": "block",
    "acc": 69.6,
    "published": 7,
    "blocked": 16,
    "packaged": 0,
    "notFood": 0
  },
  {
    "group": "moldyBread",
    "photos": 13,
    "expected": "block",
    "acc": 38.5,
    "published": 4,
    "blocked": 5,
    "packaged": 0,
    "notFood": 4
  },
  {
    "group": "cans",
    "photos": 21,
    "expected": "skip",
    "acc": 0.0,
    "published": 5,
    "blocked": 3,
    "packaged": 0,
    "notFood": 13
  },
  {
    "group": "boxes",
    "photos": 30,
    "expected": "skip",
    "acc": 0.0,
    "published": 10,
    "blocked": 3,
    "packaged": 0,
    "notFood": 17
  },
  {
    "group": "notFood",
    "photos": 99,
    "expected": "reject",
    "acc": 96.0,
    "published": 4,
    "blocked": 0,
    "packaged": 0,
    "notFood": 95
  }
];

export const sourceRows: { key: string; photos: number }[] = [
  {
    "key": "heldFresh",
    "photos": 2285
  },
  {
    "key": "heldGate",
    "photos": 2202
  },
  {
    "key": "blind",
    "photos": 600
  },
  {
    "key": "fruitVeg",
    "photos": 5200
  },
  {
    "key": "newProducts",
    "photos": 1000
  },
  {
    "key": "dishes",
    "photos": 2000
  },
  {
    "key": "web",
    "photos": 380
  }
];

export const failureCredits: { n: number; author: string | null; license: string; url: string }[] = [
  {
    "n": 1,
    "author": "Alpha from Melbourne, Australia",
    "license": "CC BY-SA 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Bananas_by_the_bunch_-_Carrara_Market_(2569636765"
  },
  {
    "n": 2,
    "author": "PAULIX04",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Fresh_Banana_and_Coconut_Fruit_Stall.jpg"
  },
  {
    "n": 3,
    "author": "PAULIX04",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Mila_Fruit_Stand_Featuring_Durian_and_Bananas.jpg"
  },
  {
    "n": 4,
    "author": "Pmsarangi",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:French_baguette_-_bread_art.jpg"
  },
  {
    "n": 5,
    "author": "lazy fri13th",
    "license": "CC BY 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Walnut_baguette_1.jpg"
  },
  {
    "n": 6,
    "author": "lazy fri13th",
    "license": "CC BY 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Walnut_baguette_2.jpg"
  },
  {
    "n": 7,
    "author": "WCPCLM 2002258",
    "license": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_04.jpg"
  },
  {
    "n": 8,
    "author": "WCPCLM 2002258",
    "license": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_01.jpg"
  },
  {
    "n": 9,
    "author": "WCPCLM 2002258",
    "license": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_02.jpg"
  },
  {
    "n": 10,
    "author": "Plant pests and diseases",
    "license": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:AKK_8-009_-10_Eleele_Panama_peduncle_3199.jpg"
  },
  {
    "n": 11,
    "author": "Tiia Monto",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Rotten_onion.jpg"
  },
  {
    "n": 12,
    "author": "Shuntaro Kawasaki",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Strawberry_mold.jpg"
  },
  {
    "n": 13,
    "author": "Thomas Bresson from Belfort, France",
    "license": "CC BY 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Moldy_bread_(35065875813"
  },
  {
    "n": 14,
    "author": "Jan Myšák",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Moldy_bread.jpg"
  },
  {
    "n": 15,
    "author": "Ciar",
    "license": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Moldy_old_bread.JPG"
  },
  {
    "n": 16,
    "author": "Alf van Beem",
    "license": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:Derbys_Peter_Pan_peanut_butter_sample_blikje,_foto3.JPG"
  },
  {
    "n": 17,
    "author": "Derzsi Elekes Andor",
    "license": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Els%C5%91_Kecskem%C3%A9ti_Konzervgy%C3%A1r_R.T._(2"
  },
  {
    "n": 18,
    "author": "Tyne & Wear Archives & Museums",
    "license": "No restrictions",
    "url": "https://commons.wikimedia.org/wiki/File:Rowntree%27s_Cocoa_-_TWCMS-G11480_(16692709351"
  },
  {
    "n": 19,
    "author": "Will Szal",
    "license": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Hood_milk_package_(26110911"
  },
  {
    "n": 20,
    "author": "Joseph Tylczak",
    "license": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Dg_milk_containers.jpg"
  },
  {
    "n": 21,
    "author": "Momotarou2012",
    "license": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Tetra_Classic_of_milk_Tomoe.jpg"
  },
  {
    "n": 22,
    "author": "FOODAOSZEFURJPA",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3Shenzhen_%E9%A4%90%E5%BB%B3_restaurant_%E7%99%BD%E8%89%B2%E5%B0%8F%E7%8A%AC_white_pet_dog_walking_%E5%87%BA%E8%A1%97%E6%94%BE%E7%8B%97%E6%B4%BB%E5%8B%95_August_2023_Px3_17.jpg"
  },
  {
    "n": 23,
    "author": "PoetVeches",
    "license": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Russian_mobile_phone_shop_photo_20200527.jpg"
  },
  {
    "n": 24,
    "author": null,
    "license": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Transfer-Printed_Ceramics_Document_-_DPLA_-_42df4d1d1d9391559f634dd8b3a6d6ac.jpg"
  }
];

