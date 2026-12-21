/**
 * The photos of the test lab: real pictures (Wikimedia Commons, credited) and what the two
 * models in `models/` answered for each one, measured by running them on these very files
 * (`ml/probe_samples.cjs`). They are measurements, not promises: where the model is wrong
 * the sample says so (`known: "miss"`).
 */
import type { FreshnessScores, GateScores } from "./freshness";

export type SampleKind = "fresh" | "mid" | "spoiled" | "notFood" | "packaged";

export type Sample = {
  id: string;
  file: string;
  kind: SampleKind;
  /** The model gets this one wrong, and the screen says so. */
  known: "miss" | null;
  gate: GateScores;
  freshness: FreshnessScores;
  credit: { title: string; author: string; license: string; page: string };
};

export const samples: Sample[] = [
  {
    "id": "fresh-produce",
    "file": "01-verduras-frescas.jpg",
    "kind": "fresh",
    "known": null,
    "gate": {
      "PRODUCE": 0.974,
      "PROTEIN": 0.011,
      "BAKERY": 0.007,
      "PACKAGED": 0.004,
      "NOT_FOOD": 0.005
    },
    "freshness": {
      "FRESH": 0.997,
      "AGING": 0.002,
      "SPOILED": 0.001
    },
    "credit": {
      "title": "Harvested_vegetables(Tomatoes,_Cucumbers_and_Aubergine)_2.jpg",
      "author": "Pascal Kings",
      "license": "CC BY 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Harvested_vegetables(Tomatoes,_Cucumbers_and_Aubergine)_2.jpg"
    }
  },
  {
    "id": "fresh-bread",
    "file": "02-pan-fresco.jpg",
    "kind": "fresh",
    "known": null,
    "gate": {
      "PRODUCE": 0.004,
      "PROTEIN": 0.002,
      "BAKERY": 0.976,
      "PACKAGED": 0.002,
      "NOT_FOOD": 0.016
    },
    "freshness": {
      "FRESH": 0.999,
      "AGING": 0,
      "SPOILED": 0
    },
    "credit": {
      "title": "Ciabatta_klasická_nebo_s_olivou_05.jpg",
      "author": "Pohled 111",
      "license": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Ciabatta_klasick%C3%A1_nebo_s_olivou_05.jpg"
    }
  },
  {
    "id": "fresh-meat",
    "file": "03-carne-fresca.jpg",
    "kind": "fresh",
    "known": null,
    "gate": {
      "PRODUCE": 0.01,
      "PROTEIN": 0.898,
      "BAKERY": 0.058,
      "PACKAGED": 0.008,
      "NOT_FOOD": 0.026
    },
    "freshness": {
      "FRESH": 0.989,
      "AGING": 0.008,
      "SPOILED": 0.004
    },
    "credit": {
      "title": "HK_food_ingredient_red_meat_frozen_pork_chop_raw_butt_steak_October_2021_SS2_011.jpg",
      "author": "Presixlla MOON",
      "license": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:HK_food_ingredient_red_meat_frozen_pork_chop_raw_butt_steak_October_2021_SS2_011.jpg"
    }
  },
  {
    "id": "ripe-bananas",
    "file": "04-bananas-muy-maduras.jpg",
    "kind": "mid",
    "known": null,
    "gate": {
      "PRODUCE": 0.907,
      "PROTEIN": 0.006,
      "BAKERY": 0.067,
      "PACKAGED": 0.005,
      "NOT_FOOD": 0.015
    },
    "freshness": {
      "FRESH": 0.171,
      "AGING": 0.023,
      "SPOILED": 0.806
    },
    "credit": {
      "title": "Overripe lacatan bananas.jpg",
      "author": "Obsidi♠nSoul",
      "license": "Public domain",
      "page": "https://commons.wikimedia.org/wiki/File:Overripe_lacatan_bananas.jpg"
    }
  },
  {
    "id": "stale-bread",
    "file": "05-pan-duro.jpg",
    "kind": "mid",
    "known": "miss",
    "gate": {
      "PRODUCE": 0.002,
      "PROTEIN": 0.003,
      "BAKERY": 0.979,
      "PACKAGED": 0.005,
      "NOT_FOOD": 0.01
    },
    "freshness": {
      "FRESH": 0.944,
      "AGING": 0.017,
      "SPOILED": 0.039
    },
    "credit": {
      "title": "Stale bread.jpg",
      "author": "How can I recycle this",
      "license": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Stale_bread.jpg"
    }
  },
  {
    "id": "moldy-clementine",
    "file": "06-clementina-con-moho.jpg",
    "kind": "spoiled",
    "known": null,
    "gate": {
      "PRODUCE": 0.649,
      "PROTEIN": 0.018,
      "BAKERY": 0.309,
      "PACKAGED": 0.009,
      "NOT_FOOD": 0.015
    },
    "freshness": {
      "FRESH": 0.003,
      "AGING": 0.002,
      "SPOILED": 0.995
    },
    "credit": {
      "title": "Moldy_clementine_2.jpg",
      "author": "Sebleouf",
      "license": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Moldy_clementine_2.jpg"
    }
  },
  {
    "id": "rotten-tomato",
    "file": "07-tomate-podrido.jpg",
    "kind": "spoiled",
    "known": null,
    "gate": {
      "PRODUCE": 0.81,
      "PROTEIN": 0.004,
      "BAKERY": 0.013,
      "PACKAGED": 0.006,
      "NOT_FOOD": 0.168
    },
    "freshness": {
      "FRESH": 0.017,
      "AGING": 0.006,
      "SPOILED": 0.977
    },
    "credit": {
      "title": "Old_spoiled_tomato_on_the_ground.jpg",
      "author": "Shixart1985",
      "license": "CC BY 2.0",
      "page": "https://commons.wikimedia.org/wiki/File:Old_spoiled_tomato_on_the_ground.jpg"
    }
  },
  {
    "id": "moldy-bread",
    "file": "08-pan-con-moho.jpg",
    "kind": "spoiled",
    "known": null,
    "gate": {
      "PRODUCE": 0.016,
      "PROTEIN": 0.004,
      "BAKERY": 0.956,
      "PACKAGED": 0.004,
      "NOT_FOOD": 0.019
    },
    "freshness": {
      "FRESH": 0.01,
      "AGING": 0.009,
      "SPOILED": 0.981
    },
    "credit": {
      "title": "Dornbirn-Bread_mold-05ASD.jpg",
      "author": "Asurnipal",
      "license": "CC BY-SA 4.0",
      "page": "https://commons.wikimedia.org/wiki/File:Dornbirn-Bread_mold-05ASD.jpg"
    }
  },
  {
    "id": "dog",
    "file": "09-perro.jpg",
    "kind": "notFood",
    "known": null,
    "gate": {
      "PRODUCE": 0.001,
      "PROTEIN": 0.003,
      "BAKERY": 0.004,
      "PACKAGED": 0.003,
      "NOT_FOOD": 0.99
    },
    "freshness": {
      "FRESH": 0.957,
      "AGING": 0.023,
      "SPOILED": 0.02
    },
    "credit": {
      "title": "A lovely dog sitting on floor.jpg",
      "author": "Hamoma30",
      "license": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:A_lovely_dog_sitting_on_floor.jpg"
    }
  },
  {
    "id": "laptop",
    "file": "10-portatil.jpg",
    "kind": "notFood",
    "known": null,
    "gate": {
      "PRODUCE": 0.002,
      "PROTEIN": 0.001,
      "BAKERY": 0.002,
      "PACKAGED": 0.003,
      "NOT_FOOD": 0.992
    },
    "freshness": {
      "FRESH": 0.953,
      "AGING": 0.021,
      "SPOILED": 0.026
    },
    "credit": {
      "title": "Laptop on a neat desk (Unsplash).jpg",
      "author": "Norbert Levajsics levajsics",
      "license": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Laptop_on_a_neat_desk_(Unsplash).jpg"
    }
  },
  {
    "id": "bicycle",
    "file": "11-bicicleta.jpg",
    "kind": "notFood",
    "known": null,
    "gate": {
      "PRODUCE": 0.005,
      "PROTEIN": 0.009,
      "BAKERY": 0.009,
      "PACKAGED": 0.004,
      "NOT_FOOD": 0.972
    },
    "freshness": {
      "FRESH": 0.203,
      "AGING": 0.143,
      "SPOILED": 0.654
    },
    "credit": {
      "title": "2022.10.04 A bicycle with a child seat parked next to the shopping center in Tomaszów Mazowiecki, in October 2022.jpg",
      "author": "WrS.tm.pl",
      "license": "Public domain",
      "page": "https://commons.wikimedia.org/wiki/File:2022.10.04_A_bicycle_with_a_child_seat_parked_next_to_the_shopping_center_in_Tomasz%C3%B3w_Mazowiecki,_in_October_2022.jpg"
    }
  },
  {
    "id": "building",
    "file": "12-edificio.jpg",
    "kind": "notFood",
    "known": null,
    "gate": {
      "PRODUCE": 0.005,
      "PROTEIN": 0.004,
      "BAKERY": 0.005,
      "PACKAGED": 0.012,
      "NOT_FOOD": 0.973
    },
    "freshness": {
      "FRESH": 0.665,
      "AGING": 0.018,
      "SPOILED": 0.317
    },
    "credit": {
      "title": "Facade of the Conjunto Nacional cropped version.jpg",
      "author": "Wilfredo Rodríguez (Wilfredor)",
      "license": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Facade_of_the_Conjunto_Nacional_cropped_version.jpg"
    }
  },
  {
    "id": "can",
    "file": "13-lata.jpg",
    "kind": "packaged",
    "known": "miss",
    "gate": {
      "PRODUCE": 0.006,
      "PROTEIN": 0.002,
      "BAKERY": 0.004,
      "PACKAGED": 0.01,
      "NOT_FOOD": 0.978
    },
    "freshness": {
      "FRESH": 0.876,
      "AGING": 0.012,
      "SPOILED": 0.112
    },
    "credit": {
      "title": "Can_Tomatoes,_Sardine_03.jpg",
      "author": "Anamaalin",
      "license": "CC0",
      "page": "https://commons.wikimedia.org/wiki/File:Can_Tomatoes,_Sardine_03.jpg"
    }
  }
];
