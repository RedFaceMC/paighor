'use strict';

/* ============================================================
   PAIGHOR — story campaign
   Four acts, one chapter chain per district. Each chapter has
   one or more stages (pickup / drop-off). Stage rewards are a
   share of the chapter reward, so every run pays.
   ============================================================ */

const STORY_ACTS = {
  islamabad: {
    act: 'ACT I',
    title: 'PAPER CITY',
    intro: 'A sealed envelope, a borrowed Mehran, and a capital that watches every lane.',
    chapters: [
      {
        title: 'THE ENVELOPE',
        reward: 2600,
        stages: [
          { brief: 'Collect the sealed envelope from the Blue Area drop.', at: 'plaza' },
          { brief: 'Deliver it to the contact in F-6. Do not open it.', at: 'road' }
        ]
      },
      {
        title: 'THE MANIFEST',
        reward: 3400,
        stages: [
          { brief: 'A clerk in F-6 copied the manifest. Collect his copy.', at: 'park' },
          { brief: 'Hand the manifest to the runner at Faizabad.', at: 'road' },
          { brief: 'Lose the tail and park at the G-9 safehouse.', at: 'far' }
        ]
      },
      {
        title: 'THE HANDOFF',
        reward: 4400,
        stages: [
          { brief: 'Meet the courier in the shadow of Faisal Mosque.', at: 'landmark' },
          { brief: 'Carry the case to the Blue Area rooftop contact.', at: 'plaza' }
        ]
      }
    ]
  },

  rawalpindi: {
    act: 'ACT II',
    title: 'OLD BLOOD',
    intro: 'The old city keeps its debts in ink and its favours in brick.',
    chapters: [
      {
        title: 'CLOCK TOWER DROP',
        reward: 3000,
        stages: [
          { brief: 'Pick up the package behind Raja Bazaar.', at: 'plaza' },
          { brief: 'Drop it at the Clock Tower without stopping.', at: 'landmark' }
        ]
      },
      {
        title: 'BAZAAR DEBT',
        reward: 3700,
        stages: [
          { brief: 'Collect the debt ledger from the Saddar stall.', at: 'park' },
          { brief: 'Deliver the ledger to the Peshawar Road runner.', at: 'road' },
          { brief: 'Shake the tail through Satellite Town.', at: 'far' }
        ]
      },
      {
        title: 'THE COURIER',
        reward: 4800,
        stages: [
          { brief: 'The courier is waiting on Gulzar Colony road.', at: 'road' },
          { brief: 'Escort the courier case to the old city edge.', at: 'far' }
        ]
      }
    ]
  },

  peshawar: {
    act: 'ACT III',
    title: 'FRONTIER RUN',
    intro: 'Qehwa, sandstone and a road that does not forgive a wrong turn.',
    chapters: [
      {
        title: 'QEHWA HOUSE',
        reward: 3200,
        stages: [
          { brief: 'Collect the sealed tin from the Hayatabad tea house.', at: 'plaza' },
          { brief: 'Deliver it to the University Town contact.', at: 'park' }
        ]
      },
      {
        title: 'FORT LEDGER',
        reward: 4000,
        stages: [
          { brief: 'Meet the archivist below Bala Hisar fort.', at: 'landmark' },
          { brief: 'Move the ledger to Khyber Bazaar before dark.', at: 'road' },
          { brief: 'Lose the Safe City drone near Gulbahar.', at: 'far' }
        ]
      },
      {
        title: 'KHYBER LINE',
        reward: 5300,
        stages: [
          { brief: 'Pick up the line map at Saddar.', at: 'plaza' },
          { brief: 'Carry it to the frontier marker on the north road.', at: 'far' }
        ]
      }
    ]
  },

  mansehra: {
    act: 'ACT IV',
    title: 'THE MOUNTAIN ROAD',
    intro: 'Thin air, snow on the ridge, and one last run over the pass.',
    chapters: [
      {
        title: 'COLD SUPPLY',
        reward: 3600,
        stages: [
          { brief: 'Load the medical crates at Supply Bazaar.', at: 'plaza' },
          { brief: 'Deliver them to the valley clinic.', at: 'park' }
        ]
      },
      {
        title: 'BALAKOT ROAD',
        reward: 4500,
        stages: [
          { brief: 'Recover the radio set on Balakot Road.', at: 'road' },
          { brief: 'Bring it to the Karakoram Highway checkpoint.', at: 'landmark' },
          { brief: 'Outrun the patrol to the river bridge.', at: 'far' }
        ]
      },
      {
        title: 'THE PASS',
        reward: 6500,
        stages: [
          { brief: 'Take the final case from Mansehra city.', at: 'road' },
          { brief: 'Climb to the pass marker. Do not look back.', at: 'far' }
        ]
      }
    ]
  }
};

/* live story state (saved to localStorage by main.js) */
let storyProgress = { islamabad: 0, rawalpindi: 0, peshawar: 0, mansehra: 0 };
let storyStage = 0;
let storyDone = false;
let storyMode = true;

function storyAct(id) {
  return STORY_ACTS[id] || null;
}

function storyChapter(id) {
  const act = storyAct(id);
  if (!act) return null;
  return act.chapters[storyProgress[id]] || null;
}

function storyAllDone() {
  return REGION_ORDER.every((id) => {
    const act = storyAct(id);
    return !act || storyProgress[id] >= act.chapters.length;
  });
}

function storyCompleted() {
  let n = 0;
  for (const id of REGION_ORDER) {
    const act = storyAct(id);
    if (!act) continue;
    n += Math.min(storyProgress[id], act.chapters.length);
  }
  return n;
}

function storyTotal() {
  let n = 0;
  for (const id of REGION_ORDER) {
    const act = storyAct(id);
    if (act) n += act.chapters.length;
  }
  return n;
}

/* where should this stage's marker go? */
function storyTargetPoint(at) {
  const pickBlock = (type) => {
    for (let tries = 0; tries < 220; tries++) {
      const i = randInt(0, GRID - 1);
      const j = randInt(0, GRID - 1);
      if (blockTypes[i][j] !== type) continue;
      return {
        x: i * CELL + ROAD + BLOCK / 2 - HALF + rand(-BLOCK * 0.22, BLOCK * 0.22),
        z: j * CELL + ROAD + BLOCK / 2 - HALF + rand(-BLOCK * 0.22, BLOCK * 0.22)
      };
    }
    return null;
  };

  if (at === 'landmark') {
    return { x: -80 + rand(-16, 16), z: -320 + rand(-16, 16) };
  }
  if (at === 'plaza') return pickBlock('plaza');
  if (at === 'park') return pickBlock('park');
  if (at === 'far') return randomRoadPoint(300);
  return randomRoadPoint(150);
}

function storyWeatherWord() {
  if (region.weather === 'rain') return 'RAIN';
  if (region.weather === 'snow') return 'SNOW';
  return 'CLEAR';
}
