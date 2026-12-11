'use strict';

/* ============================================================
   PAIGHOR — story campaign (Khan solo protagonist)
   4 acts, 20 missions, starting in Mansehra.
   Shape kept compatible: STORY_ACTS[regionId].chapters[].stages[].
   ============================================================ */

const STORY_ACTS = {
  mansehra: {
    act: 'ACT I',
    title: 'SNOW & ROOTS',
    intro: 'Khan, a Mansehra transporter, fights to save his family chai & repair yard in the Hazara mountains.',
    chapters: [
      {
        title: 'HAZARA TIMBER',
        reward: 2600,
        stages: [
          { brief: 'Load timber at the yard and hit the snowy switchback route.', at: 'plaza' },
          { brief: 'Deliver the timber before the blizzard closes the pass.', at: 'far' }
        ]
      },
      {
        title: 'THE LOAN SHARKS',
        reward: 3200,
        stages: [
          { brief: 'Reach Khan\'s family chai & repair yard in Mansehra.', at: 'park' },
          { brief: 'Drive off the debt collectors and secure the yard.', at: 'landmark' }
        ]
      },
      {
        title: 'SNOW DRIFT TRIAL',
        reward: 3400,
        stages: [
          { brief: 'Hit the first icy checkpoint on the mountain road.', at: 'road' },
          { brief: 'Finish the hairpin run without wrecking the 4x4.', at: 'far' }
        ]
      },
      {
        title: 'TOLLGATE DEAL',
        reward: 4200,
        stages: [
          { brief: 'Meet Haji Sikandar at the Hazara Expressway tollgate.', at: 'plaza' },
          { brief: 'Complete the first paid smuggling drop down-route.', at: 'road' }
        ]
      },
      {
        title: 'DOWN THE MOUNTAIN',
        reward: 5200,
        stages: [
          { brief: 'Pick up the convoy package at the ridge depot.', at: 'landmark' },
          { brief: 'Outpace rival smugglers to the lowland highway link.', at: 'far' }
        ]
      }
    ]
  },

  peshawar: {
    act: 'ACT II',
    title: 'DUST & CHAI',
    intro: 'Old-city turf, crew hustles, and highway hijacks in Peshawar\'s sandstone lanes.',
    chapters: [
      {
        title: 'KARKHANO RUN',
        reward: 3400,
        stages: [
          { brief: 'Collect unmarked crates near Karkhano market.', at: 'plaza' },
          { brief: 'Move the crates past checkpoints into Peshawar lanes.', at: 'road' }
        ]
      },
      {
        title: 'FORT SHADOW',
        reward: 3900,
        stages: [
          { brief: 'Reach Bala Hisar fort where Naeem is held.', at: 'landmark' },
          { brief: 'Rescue Naeem and escape the rival transporters.', at: 'far' }
        ]
      },
      {
        title: 'BAZAAR TURF WAR',
        reward: 4500,
        stages: [
          { brief: 'Push into the market block and challenge rival enforcers.', at: 'plaza' },
          { brief: 'Hold the turf point and secure the crew\'s claim.', at: 'park' }
        ]
      },
      {
        title: 'RICKSHAW & ALLEY CHASE',
        reward: 4800,
        stages: [
          { brief: 'Spot the courier near Qissa Khwani and start the tail.', at: 'road' },
          { brief: 'Intercept the courier through tight old-city streets.', at: 'far' }
        ]
      },
      {
        title: 'M-1 CONVOY',
        reward: 6000,
        stages: [
          { brief: 'Reach the M-1 link and locate the armored supply truck.', at: 'road' },
          { brief: 'Hijack the truck and deliver it to the safe yard.', at: 'plaza' }
        ]
      }
    ]
  },

  islamabad: {
    act: 'ACT III',
    title: 'CAPITAL DEALS',
    intro: 'Rain-soaked nights, Safe City surveillance, and a vault heist in the capital.',
    chapters: [
      {
        title: 'G-6 DROP',
        reward: 4200,
        stages: [
          { brief: 'Pick up encrypted ledgers in Sector G-6.', at: 'park' },
          { brief: 'Deliver them quietly while avoiding Safe City patrols.', at: 'plaza' }
        ]
      },
      {
        title: 'ZERO-STAR SLIP',
        reward: 4600,
        stages: [
          { brief: 'Infiltrate the relay yard at night (stay low heat).', at: 'far' },
          { brief: 'Plant Sara\'s tracker and slip out unseen.', at: 'road' }
        ]
      },
      {
        title: 'MARGALLA FOG',
        reward: 5000,
        stages: [
          { brief: 'Climb toward the Margalla fog route.', at: 'landmark' },
          { brief: 'Ambush the corrupt contractor\'s SUV convoy.', at: 'far' }
        ]
      },
      {
        title: 'SAFE CITY JAMMER',
        reward: 5600,
        stages: [
          { brief: 'Sabotage the first Safe City relay node.', at: 'plaza' },
          { brief: 'Hit the second relay before lockdown.', at: 'road' }
        ]
      },
      {
        title: 'BLACKOUT',
        reward: 8000,
        stages: [
          { brief: 'Choose your approach: reach the vault entry point.', at: 'landmark' },
          { brief: 'Crack the vault and escape the rain-slicked avenues.', at: 'far' }
        ]
      }
    ]
  },

  rawalpindi: {
    act: 'ACT IV',
    title: 'BAZAAR HEAT & RECKONING',
    intro: 'Betrayal on GT Road, Rawalpindi heat, and Khan\'s final return to Mansehra.',
    chapters: [
      {
        title: 'RAJA BAZAAR AMBUSH',
        reward: 5500,
        stages: [
          { brief: 'Reach Raja Bazaar after Babar\'s sellout.', at: 'plaza' },
          { brief: 'Fight through the ambush and break out of the lanes.', at: 'far' }
        ]
      },
      {
        title: 'PINDI BLOCK TAKEOVER',
        reward: 6000,
        stages: [
          { brief: 'Clear rival checkpoints around Rawalpindi.', at: 'road' },
          { brief: 'Secure the block to reopen the escape route.', at: 'landmark' }
        ]
      },
      {
        title: 'DIVIDED LOYALTIES',
        reward: 6500,
        stages: [
          { brief: 'Reach the crossroads: Sara\'s custody or Sikandar\'s stash.', at: 'park' },
          { brief: 'Make your choice and live with the Izzat cost.', at: 'far' }
        ]
      },
      {
        title: 'THE BETRAYAL ON GT ROAD',
        reward: 7500,
        stages: [
          { brief: 'Intercept Babar\'s crew on GT Road.', at: 'road' },
          { brief: 'Survive the high-heat chase and force the showdown.', at: 'far' }
        ]
      },
      {
        title: 'PAIGHOR (THE RECKONING)',
        reward: 12000,
        stages: [
          { brief: 'Return to snowy Mansehra for the final climb.', at: 'landmark' },
          { brief: 'Face the final standoff. Khan\'s Izzat decides the ending.', at: 'far' }
        ]
      }
    ]
  }
};

const STORY_REGION_ORDER = ['mansehra', 'peshawar', 'islamabad', 'rawalpindi'];

function getStoryAct(regionId) {
  return STORY_ACTS[regionId] || STORY_ACTS.mansehra;
}

function getStoryMission(regionId, chapterIndex) {
  const act = getStoryAct(regionId);
  return act.chapters[Math.max(0, Math.min(chapterIndex, act.chapters.length - 1))] || null;
}


function storyAct(regionId) { return getStoryAct(regionId); }
