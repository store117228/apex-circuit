// APEX CIRCUIT · 15종 차량 분리형 아이들/레빙 듀얼 사운드 설정 (4.1v Sound Engine 2.0)
// 전 차종 engineVersion: '2.0' 및 실차 기반 클린 풀파워 개방 도로 dsp2(idleGain 포함) 기본값을 적용했습니다.
// 기존 1.0 아이들(idle)/레빙(rev)/crossfade 커스텀 세팅을 100% 보존하여 1.0 전환 시 데이터 손실이 없습니다.
// 동봉된 engine-studio.html을 열면 이 파일의 현재 설정을 자동으로 불러와 청취·수정할 수 있습니다.
(function () {
  'use strict';
  const ApexGP = (window.ApexGP = window.ApexGP || {});
  ApexGP.DualSoundConfig = {
  "mx5": {
    "id": "mx5",
    "name": "MX-5",
    "soundType": "i4_na",
    "idleDonor": "mx5",
    "idleSoundType": "i4_na",
    "induction": "na",
    "redline": 7800,
    "idle": {
      "targetRpm": 770,
      "volume": 1.15,
      "body": 1.15,
      "pitchSemis": -1.5,
      "warmthHz": 285,
      "lopeDepth": 0.21,
      "lopeIntervalMs": 320,
      "pitchMult": 0.917
    },
    "rev": {
      "volume": 1,
      "pitchSemis": -1,
      "drive": 1.1,
      "toneOpen": 1.2,
      "tipIn": 0.95,
      "inductionGain": 1.9,
      "popcornStyle": "na_light",
      "crackleVolume": 1.35,
      "crackleFreq": 0.6,
      "pitchMult": 0.9439,
      "mix": {
        "core": 0.61,
        "exhaust": 0.71,
        "intake": 0.84,
        "mech": 0.72,
        "space": 0.2
      }
    },
    "crossfade": {
      "spanRpm": 500,
      "curveMode": "early_rev",
      "throttleAssist": 0.45
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 0.95,
      "rasp": 0.68,
      "drive": 0.64,
      "grit": 0.46,
      "pipeRes": 0.62,
      "subBody": 0.6,
      "airRush": 0.74,
      "reverbWet": 0.26,
      "idleGain": 1.04,
      "popVol": 0.72,
      "popFreq": 0.64,
      "shiftCut": 0.8,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.42
    }
  },
  "gt86": {
    "id": "gt86",
    "name": "GT86",
    "soundType": "boxer4_na",
    "idleDonor": "gt86",
    "idleSoundType": "boxer4_na",
    "induction": "na",
    "redline": 7600,
    "idle": {
      "targetRpm": 740,
      "volume": 1.2,
      "body": 0.8,
      "pitchSemis": 1,
      "warmthHz": 200,
      "lopeDepth": 0,
      "lopeIntervalMs": 180,
      "pitchMult": 1.0595
    },
    "rev": {
      "volume": 1,
      "pitchSemis": -2,
      "drive": 1.05,
      "toneOpen": 1.1,
      "tipIn": 1,
      "inductionGain": 1,
      "popcornStyle": "na_light",
      "crackleVolume": 1.3,
      "crackleFreq": 0.3,
      "pitchMult": 0.8909,
      "mix": {
        "core": 0.67,
        "exhaust": 0.95,
        "intake": 0.86,
        "mech": 0.8,
        "space": 0.13
      }
    },
    "crossfade": {
      "spanRpm": 600,
      "curveMode": "early_rev",
      "throttleAssist": 0.45
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 0.96,
      "rasp": 0.64,
      "drive": 0.68,
      "grit": 0.64,
      "pipeRes": 0.58,
      "subBody": 0.78,
      "airRush": 0.66,
      "reverbWet": 0.25,
      "idleGain": 1.08,
      "popVol": 0.76,
      "popFreq": 0.6,
      "shiftCut": 0.86,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.41
    }
  },
  "s2k": {
    "id": "s2k",
    "name": "S2K VTEC",
    "soundType": "i4_vtec",
    "idleDonor": "s2k",
    "idleSoundType": "i4_vtec",
    "induction": "na",
    "redline": 9000,
    "idle": {
      "targetRpm": 720,
      "volume": 1.3,
      "body": 0.9,
      "pitchSemis": -2,
      "warmthHz": 155,
      "lopeDepth": 0,
      "lopeIntervalMs": 180,
      "pitchMult": 0.8909
    },
    "rev": {
      "volume": 0.75,
      "pitchSemis": -8,
      "drive": 0.55,
      "toneOpen": 1,
      "tipIn": 1,
      "inductionGain": 1,
      "popcornStyle": "na_light",
      "crackleVolume": 1.35,
      "crackleFreq": 0.55,
      "pitchMult": 0.63,
      "mix": {
        "core": 0.9,
        "exhaust": 0.92,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.24
      }
    },
    "crossfade": {
      "spanRpm": 600,
      "curveMode": "early_rev",
      "throttleAssist": 0.45
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 0.99,
      "rasp": 0.9,
      "drive": 0.68,
      "grit": 0.42,
      "pipeRes": 0.82,
      "subBody": 0.52,
      "airRush": 0.92,
      "reverbWet": 0.29,
      "idleGain": 1.06,
      "popVol": 0.8,
      "popFreq": 0.64,
      "shiftCut": 0.92,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.42
    }
  },
  "wrx": {
    "id": "wrx",
    "name": "WRX STI",
    "soundType": "boxer4_t",
    "idleDonor": "gt86",
    "idleSoundType": "boxer4_na",
    "induction": "turbo",
    "redline": 7800,
    "idle": {
      "targetRpm": 750,
      "volume": 1.22,
      "body": 0.92,
      "pitchSemis": -1,
      "warmthHz": 215,
      "lopeDepth": 0.14,
      "lopeIntervalMs": 350,
      "pitchMult": 0.9439
    },
    "rev": {
      "volume": 1.15,
      "pitchSemis": 0,
      "drive": 1,
      "toneOpen": 1,
      "tipIn": 1,
      "inductionGain": 0.3,
      "popcornStyle": "rally_antilag",
      "crackleVolume": 1.23,
      "crackleFreq": 1.08,
      "pitchMult": 1,
      "mix": {
        "core": 0.9,
        "exhaust": 0.92,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.36
      }
    },
    "crossfade": {
      "spanRpm": 550,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1,
      "rasp": 0.66,
      "drive": 0.74,
      "grit": 0.8,
      "pipeRes": 0.62,
      "subBody": 0.98,
      "airRush": 0.8,
      "reverbWet": 0.26,
      "idleGain": 1.18,
      "popVol": 1.16,
      "popFreq": 1.1,
      "shiftCut": 1.08,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.38
    }
  },
  "avante_n": {
    "id": "avante_n",
    "name": "아반트N",
    "soundType": "i4_n",
    "idleDonor": "mx5",
    "idleSoundType": "i4_na",
    "induction": "turbo",
    "redline": 6800,
    "idle": {
      "targetRpm": 790,
      "volume": 1.18,
      "body": 1.05,
      "pitchSemis": -0.5,
      "warmthHz": 295,
      "lopeDepth": 0.08,
      "lopeIntervalMs": 300,
      "pitchMult": 0.9715
    },
    "rev": {
      "volume": 1.05,
      "pitchSemis": -1.5,
      "drive": 1.55,
      "toneOpen": 1.15,
      "tipIn": 1.7,
      "inductionGain": 0.3,
      "popcornStyle": "n_machinegun",
      "crackleVolume": 1.5,
      "crackleFreq": 0.9,
      "pitchMult": 0.917,
      "mix": {
        "core": 0.74,
        "exhaust": 0.34,
        "intake": 0.79,
        "mech": 0.78,
        "space": 0.46
      }
    },
    "crossfade": {
      "spanRpm": 575,
      "curveMode": "early_rev",
      "throttleAssist": 0.45
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1,
      "rasp": 0.78,
      "drive": 0.76,
      "grit": 0.64,
      "pipeRes": 0.68,
      "subBody": 0.8,
      "airRush": 0.78,
      "reverbWet": 0.27,
      "idleGain": 1.1,
      "popVol": 1.25,
      "popFreq": 1.28,
      "shiftCut": 1.2,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.39
    }
  },
  "rx7": {
    "id": "rx7",
    "name": "RX-7 FD3S",
    "soundType": "rotary_t",
    "idleDonor": "s2k",
    "idleSoundType": "i4_vtec",
    "induction": "turbo",
    "redline": 9200,
    "idle": {
      "targetRpm": 910,
      "volume": 1.26,
      "body": 0.98,
      "pitchSemis": 0.5,
      "warmthHz": 230,
      "lopeDepth": 0.22,
      "lopeIntervalMs": 270,
      "pitchMult": 1.0293
    },
    "rev": {
      "volume": 1.15,
      "pitchSemis": -3.5,
      "drive": 2,
      "toneOpen": 1.2,
      "tipIn": 2,
      "inductionGain": 0.3,
      "popcornStyle": "rotary_gunshot",
      "crackleVolume": 1.1,
      "crackleFreq": 0.2,
      "pitchMult": 0.817,
      "mix": {
        "core": 0.64,
        "exhaust": 0.91,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.7
      }
    },
    "crossfade": {
      "spanRpm": 450,
      "curveMode": "early_rev",
      "throttleAssist": 0.45
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.02,
      "rasp": 0.94,
      "drive": 0.74,
      "grit": 0.56,
      "pipeRes": 0.86,
      "subBody": 0.6,
      "airRush": 0.92,
      "reverbWet": 0.31,
      "idleGain": 1.1,
      "popVol": 1.24,
      "popFreq": 1,
      "shiftCut": 1.1,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.39
    }
  },
  "exige": {
    "id": "exige",
    "name": "EXIGE V6",
    "soundType": "v6_sc",
    "idleDonor": "gt86",
    "idleSoundType": "boxer4_na",
    "induction": "supercharger",
    "redline": 7800,
    "idle": {
      "targetRpm": 820,
      "volume": 1.24,
      "body": 0.88,
      "pitchSemis": -0.5,
      "warmthHz": 225,
      "lopeDepth": 0.05,
      "lopeIntervalMs": 320,
      "pitchMult": 0.9715
    },
    "rev": {
      "volume": 1.15,
      "pitchSemis": 0,
      "drive": 1,
      "toneOpen": 1,
      "tipIn": 1,
      "inductionGain": 1,
      "popcornStyle": "sc_burble",
      "crackleVolume": 1.13,
      "crackleFreq": 0.99,
      "pitchMult": 1,
      "mix": {
        "core": 0.9,
        "exhaust": 0.92,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.36
      }
    },
    "crossfade": {
      "spanRpm": 580,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 0.98,
      "rasp": 0.82,
      "drive": 0.72,
      "grit": 0.5,
      "pipeRes": 0.78,
      "subBody": 0.72,
      "airRush": 0.84,
      "reverbWet": 0.28,
      "idleGain": 1.08,
      "popVol": 0.88,
      "popFreq": 0.78,
      "shiftCut": 0.98,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.39
    }
  },
  "boss_v8": {
    "id": "boss_v8",
    "name": "BOSS 5.0 V8",
    "soundType": "v8_na",
    "idleDonor": "gt86",
    "idleSoundType": "boxer4_na",
    "induction": "na",
    "redline": 7500,
    "idle": {
      "targetRpm": 670,
      "volume": 1.32,
      "body": 1.12,
      "pitchSemis": -3.5,
      "warmthHz": 185,
      "lopeDepth": 0.24,
      "lopeIntervalMs": 390,
      "pitchMult": 0.817
    },
    "rev": {
      "volume": 1.3,
      "pitchSemis": -12,
      "drive": 0.9,
      "toneOpen": 1.2,
      "tipIn": 1.35,
      "inductionGain": 1.7,
      "popcornStyle": "v8_thunder",
      "crackleVolume": 0,
      "crackleFreq": 0,
      "pitchMult": 0.5,
      "mix": {
        "core": 0.71,
        "exhaust": 0.8,
        "intake": 0.75,
        "mech": 0.6,
        "space": 0.7
      }
    },
    "crossfade": {
      "spanRpm": 560,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.02,
      "rasp": 0.58,
      "drive": 0.8,
      "grit": 0.82,
      "pipeRes": 0.6,
      "subBody": 1.08,
      "airRush": 0.6,
      "reverbWet": 0.26,
      "idleGain": 1.2,
      "popVol": 0.92,
      "popFreq": 0.7,
      "shiftCut": 1.06,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.37
    }
  },
  "m4": {
    "id": "m4",
    "name": "M4 GT",
    "soundType": "i6_tt",
    "idleDonor": "s2k",
    "idleSoundType": "i4_vtec",
    "induction": "turbo",
    "redline": 7600,
    "idle": {
      "targetRpm": 780,
      "volume": 1.26,
      "body": 0.96,
      "pitchSemis": -1.5,
      "warmthHz": 195,
      "lopeDepth": 0.04,
      "lopeIntervalMs": 320,
      "pitchMult": 0.917
    },
    "rev": {
      "volume": 1.15,
      "pitchSemis": -2.5,
      "drive": 1,
      "toneOpen": 1,
      "tipIn": 1,
      "inductionGain": 0.4,
      "popcornStyle": "turbo_crackle",
      "crackleVolume": 1.5,
      "crackleFreq": 0.4,
      "pitchMult": 0.8655,
      "mix": {
        "core": 0.98,
        "exhaust": 0.52,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.51
      }
    },
    "crossfade": {
      "spanRpm": 580,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.01,
      "rasp": 0.86,
      "drive": 0.74,
      "grit": 0.58,
      "pipeRes": 0.78,
      "subBody": 0.78,
      "airRush": 0.8,
      "reverbWet": 0.28,
      "idleGain": 1.1,
      "popVol": 1.16,
      "popFreq": 1.22,
      "shiftCut": 1.14,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.38
    }
  },
  "a45": {
    "id": "a45",
    "name": "A45 AMG",
    "soundType": "i4_amg",
    "idleDonor": "mx5",
    "idleSoundType": "i4_amg",
    "induction": "turbo",
    "redline": 7200,
    "idle": {
      "targetRpm": 800,
      "volume": 1.24,
      "body": 1.18,
      "pitchSemis": -2,
      "warmthHz": 235,
      "lopeDepth": 0.12,
      "lopeIntervalMs": 340,
      "pitchMult": 0.8909
    },
    "rev": {
      "volume": 1.12,
      "pitchSemis": -2,
      "drive": 1.48,
      "toneOpen": 1.12,
      "tipIn": 1.55,
      "inductionGain": 0.42,
      "popcornStyle": "turbo_crackle",
      "crackleVolume": 1.28,
      "crackleFreq": 0.78,
      "pitchMult": 0.8909,
      "mix": {
        "core": 0.82,
        "exhaust": 0.88,
        "intake": 0.72,
        "mech": 0.66,
        "space": 0.38
      }
    },
    "crossfade": {
      "spanRpm": 560,
      "curveMode": "early_rev",
      "throttleAssist": 0.44
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1,
      "rasp": 0.8,
      "drive": 0.78,
      "grit": 0.68,
      "pipeRes": 0.7,
      "subBody": 0.82,
      "airRush": 0.82,
      "reverbWet": 0.26,
      "idleGain": 1.12,
      "popVol": 1.2,
      "popFreq": 1.18,
      "shiftCut": 1.2,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.38
    }
  },
  "gt3": {
    "id": "gt3",
    "name": "911 GT3 RS",
    "soundType": "flat6_na",
    "idleDonor": "gt86",
    "idleSoundType": "boxer4_na",
    "induction": "na",
    "redline": 9000,
    "idle": {
      "targetRpm": 880,
      "volume": 1.24,
      "body": 0.94,
      "pitchSemis": 1.5,
      "warmthHz": 245,
      "lopeDepth": 0.1,
      "lopeIntervalMs": 290,
      "pitchMult": 1.0905
    },
    "rev": {
      "volume": 1.5,
      "pitchSemis": 0,
      "drive": 1.3,
      "toneOpen": 0.55,
      "tipIn": 1.15,
      "inductionGain": 1,
      "popcornStyle": "exotic_bark",
      "crackleVolume": 0.85,
      "crackleFreq": 0.1,
      "pitchMult": 1,
      "mix": {
        "core": 0.84,
        "exhaust": 1.2,
        "intake": 0.67,
        "mech": 0.5,
        "space": 0.77
      }
    },
    "crossfade": {
      "spanRpm": 580,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.03,
      "rasp": 0.95,
      "drive": 0.72,
      "grit": 0.46,
      "pipeRes": 0.88,
      "subBody": 0.6,
      "airRush": 0.9,
      "reverbWet": 0.32,
      "idleGain": 1.12,
      "popVol": 0.94,
      "popFreq": 0.78,
      "shiftCut": 1.08,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.41
    }
  },
  "gtr": {
    "id": "gtr",
    "name": "GT-R R35",
    "soundType": "v6_tt",
    "idleDonor": "mx5",
    "idleSoundType": "i4_na",
    "induction": "turbo",
    "redline": 7400,
    "idle": {
      "targetRpm": 760,
      "volume": 1.24,
      "body": 1.12,
      "pitchSemis": -3,
      "warmthHz": 240,
      "lopeDepth": 0.1,
      "lopeIntervalMs": 340,
      "pitchMult": 0.8409
    },
    "rev": {
      "volume": 1.3,
      "pitchSemis": -4.5,
      "drive": 1.45,
      "toneOpen": 0.9,
      "tipIn": 1,
      "inductionGain": 0.2,
      "popcornStyle": "turbo_crackle",
      "crackleVolume": 2.05,
      "crackleFreq": 1,
      "pitchMult": 0.7711,
      "mix": {
        "core": 1,
        "exhaust": 1.01,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.25
      }
    },
    "crossfade": {
      "spanRpm": 540,
      "curveMode": "early_rev",
      "throttleAssist": 0.44
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.02,
      "rasp": 0.8,
      "drive": 0.76,
      "grit": 0.64,
      "pipeRes": 0.74,
      "subBody": 0.92,
      "airRush": 0.84,
      "reverbWet": 0.26,
      "idleGain": 1.14,
      "popVol": 1.14,
      "popFreq": 1.04,
      "shiftCut": 1.14,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.37
    }
  },
  "huracan": {
    "id": "huracan",
    "name": "V10 CORSA",
    "soundType": "v10_na",
    "idleDonor": "s2k",
    "idleSoundType": "i4_vtec",
    "induction": "na",
    "redline": 8700,
    "idle": {
      "targetRpm": 940,
      "volume": 1.25,
      "body": 0.96,
      "pitchSemis": 1.5,
      "warmthHz": 230,
      "lopeDepth": 0.06,
      "lopeIntervalMs": 280,
      "pitchMult": 1.0905
    },
    "rev": {
      "volume": 1.3,
      "pitchSemis": -7,
      "drive": 0.8,
      "toneOpen": 0.95,
      "tipIn": 0.9,
      "inductionGain": 2.2,
      "popcornStyle": "exotic_bark",
      "crackleVolume": 1.2,
      "crackleFreq": 1.16,
      "pitchMult": 0.6674,
      "mix": {
        "core": 0.34,
        "exhaust": 0.92,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.36
      }
    },
    "crossfade": {
      "spanRpm": 560,
      "curveMode": "early_rev",
      "throttleAssist": 0.44
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.04,
      "rasp": 0.72,
      "drive": 0.76,
      "grit": 0.56,
      "pipeRes": 0.76,
      "subBody": 0.88,
      "airRush": 0.58,
      "reverbWet": 0.34,
      "idleGain": 1.15,
      "popVol": 1.16,
      "popFreq": 0.94,
      "shiftCut": 1.18,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.4
    }
  },
  "hellcat": {
    "id": "hellcat",
    "name": "HELLFIRE V8",
    "soundType": "v8_sc",
    "idleDonor": "mx5",
    "idleSoundType": "i4_na",
    "induction": "supercharger",
    "redline": 6800,
    "idle": {
      "targetRpm": 660,
      "volume": 1.34,
      "body": 1.2,
      "pitchSemis": -4.5,
      "warmthHz": 195,
      "lopeDepth": 0.28,
      "lopeIntervalMs": 410,
      "pitchMult": 0.7711
    },
    "rev": {
      "volume": 1.35,
      "pitchSemis": -12,
      "drive": 1.6,
      "toneOpen": 1.15,
      "tipIn": 0.35,
      "inductionGain": 0.45,
      "popcornStyle": "v8_thunder",
      "crackleVolume": 0,
      "crackleFreq": 0,
      "pitchMult": 0.5,
      "mix": {
        "core": 0.47,
        "exhaust": 1.2,
        "intake": 0.75,
        "mech": 0.5,
        "space": 0.65
      }
    },
    "crossfade": {
      "spanRpm": 560,
      "curveMode": "early_rev",
      "throttleAssist": 0.42
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 1.04,
      "rasp": 0.56,
      "drive": 0.84,
      "grit": 0.84,
      "pipeRes": 0.58,
      "subBody": 1.12,
      "airRush": 0.62,
      "reverbWet": 0.24,
      "idleGain": 1.22,
      "popVol": 1.14,
      "popFreq": 0.88,
      "shiftCut": 1.16,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.35
    }
  },
  "ioniq6n": {
    "id": "ioniq6n",
    "name": "IONIQ 6 N",
    "soundType": "ev_n_active",
    "idleDonor": "mx5",
    "idleSoundType": "ev_n_active",
    "induction": "electric",
    "redline": 21000,
    "idle": {
      "targetRpm": 650,
      "volume": 0.62,
      "body": 1.05,
      "pitchSemis": 0,
      "warmthHz": 420,
      "lopeDepth": 0,
      "lopeIntervalMs": 600,
      "pitchMult": 1
    },
    "rev": {
      "volume": 1.48,
      "pitchSemis": 0,
      "drive": 0.58,
      "toneOpen": 1.42,
      "tipIn": 1.65,
      "inductionGain": 2.2,
      "popcornStyle": "none",
      "crackleVolume": 0,
      "crackleFreq": 0,
      "pitchMult": 1,
      "mix": {
        "core": 1.05,
        "exhaust": 0.68,
        "intake": 1.18,
        "mech": 1.12,
        "space": 0.98
      }
    },
    "crossfade": {
      "spanRpm": 360,
      "curveMode": "early_rev",
      "throttleAssist": 0.82
    },
    "engineVersion": "2.0",
    "dsp2": {
      "masterVol": 0.98,
      "rasp": 0.72,
      "drive": 0.62,
      "grit": 0.28,
      "pipeRes": 0.8,
      "subBody": 0.92,
      "airRush": 1.05,
      "reverbWet": 0.3,
      "idleGain": 0.95,
      "popVol": 0.45,
      "popFreq": 0,
      "shiftCut": 0.95,
      "spaceMode": "open",
      "wallReflectAuto": false,
      "dspGain": 0.4
    }
  }
};
})();
