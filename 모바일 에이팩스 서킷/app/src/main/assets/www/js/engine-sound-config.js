// APEX CIRCUIT · 14종 차량 분리형 아이들/레빙 듀얼 사운드 설정
// MX-5 / GT86 / S2K VTEC 3종 아이들 베이스를 실차 엔진 특성에 맞춰 차종별로 세밀 차별화했으며,
// 각 차종의 레빙(rev) 및 팝콘 커스텀 세팅을 그대로 보존했습니다.
// 동봉된 sound-tuner.html을 열면 이 파일의 현재 설정을 자동으로 불러와 청취·수정할 수 있습니다.
(function () {
  'use strict';
  const ApexGP = (window.ApexGP = window.ApexGP || {});
  ApexGP.DualSoundConfig = {
    "mx5":  {
                "id":  "mx5",
                "name":  "MX-5",
                "soundType":  "i4_na",
                "idleDonor":  "mx5",
                "idleSoundType":  "i4_na",
                "induction":  "na",
                "redline":  7800,
                "idle":  {
                             "targetRpm":  770,
                             "volume":  1.15,
                             "body":  1.15,
                             "pitchSemis":  -1.5,
                             "warmthHz":  285,
                             "lopeDepth":  0.21,
                             "lopeIntervalMs":  320,
                             "pitchMult":  0.917
                         },
                "rev":  {
                            "volume":  1,
                            "pitchSemis":  -1,
                            "drive":  1.1,
                            "toneOpen":  1.2,
                            "tipIn":  0.95,
                            "inductionGain":  1.9,
                            "popcornStyle":  "na_light",
                            "crackleVolume":  1.35,
                            "crackleFreq":  0.6,
                            "pitchMult":  0.9439,
                            "mix":  {
                                        "core":  0.61,
                                        "exhaust":  0.71,
                                        "intake":  0.84,
                                        "mech":  0.72,
                                        "space":  0.2
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  500,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.45
                              }
            },
    "gt86":  {
                 "id":  "gt86",
                 "name":  "GT86",
                 "soundType":  "boxer4_na",
                 "idleDonor":  "gt86",
                 "idleSoundType":  "boxer4_na",
                 "induction":  "na",
                 "redline":  7600,
                 "idle":  {
                              "targetRpm":  740,
                              "volume":  1.2,
                              "body":  0.8,
                              "pitchSemis":  1,
                              "warmthHz":  200,
                              "lopeDepth":  0,
                              "lopeIntervalMs":  180,
                              "pitchMult":  1.0595
                          },
                 "rev":  {
                             "volume":  1,
                             "pitchSemis":  -2,
                             "drive":  1.05,
                             "toneOpen":  1.1,
                             "tipIn":  1,
                             "inductionGain":  1,
                             "popcornStyle":  "na_light",
                             "crackleVolume":  1.3,
                             "crackleFreq":  0.3,
                             "pitchMult":  0.8909,
                             "mix":  {
                                         "core":  0.67,
                                         "exhaust":  0.95,
                                         "intake":  0.86,
                                         "mech":  0.8,
                                         "space":  0.13
                                     }
                         },
                 "crossfade":  {
                                   "spanRpm":  600,
                                   "curveMode":  "early_rev",
                                   "throttleAssist":  0.45
                               }
             },
    "s2k":  {
                "id":  "s2k",
                "name":  "S2K VTEC",
                "soundType":  "i4_vtec",
                "idleDonor":  "s2k",
                "idleSoundType":  "i4_vtec",
                "induction":  "na",
                "redline":  9000,
                "idle":  {
                             "targetRpm":  720,
                             "volume":  1.3,
                             "body":  0.9,
                             "pitchSemis":  -2,
                             "warmthHz":  155,
                             "lopeDepth":  0,
                             "lopeIntervalMs":  180,
                             "pitchMult":  0.8909
                         },
                "rev":  {
                            "volume":  0.75,
                            "pitchSemis":  -8,
                            "drive":  0.55,
                            "toneOpen":  1,
                            "tipIn":  1,
                            "inductionGain":  1,
                            "popcornStyle":  "na_light",
                            "crackleVolume":  1.35,
                            "crackleFreq":  0.55,
                            "pitchMult":  0.63,
                            "mix":  {
                                        "core":  0.9,
                                        "exhaust":  0.92,
                                        "intake":  0.75,
                                        "mech":  0.5,
                                        "space":  0.24
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  600,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.45
                              }
            },
    "wrx":  {
                "id":  "wrx",
                "name":  "WRX STI",
                "soundType":  "boxer4_t",
                "idleDonor":  "gt86",
                "idleSoundType":  "boxer4_na",
                "induction":  "turbo",
                "redline":  7800,
                "idle":  {
                             "targetRpm":  750,
                             "volume":  1.22,
                             "body":  0.92,
                             "pitchSemis":  -1,
                             "warmthHz":  215,
                             "lopeDepth":  0.14,
                             "lopeIntervalMs":  350,
                             "pitchMult":  0.9439
                         },
                "rev":  {
                            "volume":  1.15,
                            "pitchSemis":  0,
                            "drive":  1,
                            "toneOpen":  1,
                            "tipIn":  1,
                            "inductionGain":  0.3,
                            "popcornStyle":  "rally_antilag",
                            "crackleVolume":  1.23,
                            "crackleFreq":  1.08,
                            "pitchMult":  1,
                            "mix":  {
                                        "core":  0.9,
                                        "exhaust":  0.92,
                                        "intake":  0.75,
                                        "mech":  0.5,
                                        "space":  0.36
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  550,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.42
                              }
            },
    "avante_n":  {
                     "id":  "avante_n",
                     "name":  "아반트N",
                     "soundType":  "i4_n",
                     "idleDonor":  "mx5",
                     "idleSoundType":  "i4_na",
                     "induction":  "turbo",
                     "redline":  6800,
                     "idle":  {
                                  "targetRpm":  790,
                                  "volume":  1.18,
                                  "body":  1.05,
                                  "pitchSemis":  -0.5,
                                  "warmthHz":  295,
                                  "lopeDepth":  0.08,
                                  "lopeIntervalMs":  300,
                                  "pitchMult":  0.9715
                              },
                     "rev":  {
                                 "volume":  1.05,
                                 "pitchSemis":  -1.5,
                                 "drive":  1.55,
                                 "toneOpen":  1.15,
                                 "tipIn":  1.7,
                                 "inductionGain":  0.3,
                                 "popcornStyle":  "n_machinegun",
                                 "crackleVolume":  1.5,
                                 "crackleFreq":  0.9,
                                 "pitchMult":  0.917,
                                 "mix":  {
                                             "core":  0.74,
                                             "exhaust":  0.34,
                                             "intake":  0.79,
                                             "mech":  0.78,
                                             "space":  0.46
                                         }
                             },
                     "crossfade":  {
                                       "spanRpm":  575,
                                       "curveMode":  "early_rev",
                                       "throttleAssist":  0.45
                                   }
                 },
    "rx7":  {
                "id":  "rx7",
                "name":  "RX-7 FD3S",
                "soundType":  "rotary_t",
                "idleDonor":  "s2k",
                "idleSoundType":  "i4_vtec",
                "induction":  "turbo",
                "redline":  9200,
                "idle":  {
                             "targetRpm":  910,
                             "volume":  1.26,
                             "body":  0.98,
                             "pitchSemis":  0.5,
                             "warmthHz":  230,
                             "lopeDepth":  0.22,
                             "lopeIntervalMs":  270,
                             "pitchMult":  1.0293
                         },
                "rev":  {
                            "volume":  1.15,
                            "pitchSemis":  -3.5,
                            "drive":  2,
                            "toneOpen":  1.2,
                            "tipIn":  2,
                            "inductionGain":  0.3,
                            "popcornStyle":  "rotary_gunshot",
                            "crackleVolume":  1.1,
                            "crackleFreq":  0.2,
                            "pitchMult":  0.817,
                            "mix":  {
                                        "core":  0.64,
                                        "exhaust":  0.91,
                                        "intake":  0.75,
                                        "mech":  0.5,
                                        "space":  0.7
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  450,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.45
                              }
            },
    "exige":  {
                  "id":  "exige",
                  "name":  "EXIGE V6",
                  "soundType":  "v6_sc",
                  "idleDonor":  "gt86",
                  "idleSoundType":  "boxer4_na",
                  "induction":  "supercharger",
                  "redline":  7800,
                  "idle":  {
                               "targetRpm":  820,
                               "volume":  1.24,
                               "body":  0.88,
                               "pitchSemis":  -0.5,
                               "warmthHz":  225,
                               "lopeDepth":  0.05,
                               "lopeIntervalMs":  320,
                               "pitchMult":  0.9715
                           },
                  "rev":  {
                              "volume":  1.15,
                              "pitchSemis":  0,
                              "drive":  1,
                              "toneOpen":  1,
                              "tipIn":  1,
                              "inductionGain":  1,
                              "popcornStyle":  "sc_burble",
                              "crackleVolume":  1.13,
                              "crackleFreq":  0.99,
                              "pitchMult":  1,
                              "mix":  {
                                          "core":  0.9,
                                          "exhaust":  0.92,
                                          "intake":  0.75,
                                          "mech":  0.5,
                                          "space":  0.36
                                      }
                          },
                  "crossfade":  {
                                    "spanRpm":  580,
                                    "curveMode":  "early_rev",
                                    "throttleAssist":  0.42
                                }
              },
    "boss_v8":  {
                    "id":  "boss_v8",
                    "name":  "BOSS 5.0 V8",
                    "soundType":  "v8_na",
                    "idleDonor":  "gt86",
                    "idleSoundType":  "boxer4_na",
                    "induction":  "na",
                    "redline":  7500,
                    "idle":  {
                                 "targetRpm":  670,
                                 "volume":  1.32,
                                 "body":  1.12,
                                 "pitchSemis":  -3.5,
                                 "warmthHz":  185,
                                 "lopeDepth":  0.24,
                                 "lopeIntervalMs":  390,
                                 "pitchMult":  0.817
                             },
                    "rev":  {
                                "volume":  1.3,
                                "pitchSemis":  -12,
                                "drive":  0.9,
                                "toneOpen":  1.2,
                                "tipIn":  1.35,
                                "inductionGain":  1.7,
                                "popcornStyle":  "v8_thunder",
                                "crackleVolume":  0,
                                "crackleFreq":  0,
                                "pitchMult":  0.5,
                                "mix":  {
                                            "core":  0.71,
                                            "exhaust":  0.8,
                                            "intake":  0.75,
                                            "mech":  0.6,
                                            "space":  0.7
                                        }
                            },
                    "crossfade":  {
                                      "spanRpm":  560,
                                      "curveMode":  "early_rev",
                                      "throttleAssist":  0.42
                                  }
                },
    "m4":  {
               "id":  "m4",
               "name":  "M4 GT",
               "soundType":  "i6_tt",
               "idleDonor":  "s2k",
               "idleSoundType":  "i4_vtec",
               "induction":  "turbo",
               "redline":  7600,
               "idle":  {
                            "targetRpm":  780,
                            "volume":  1.26,
                            "body":  0.96,
                            "pitchSemis":  -1.5,
                            "warmthHz":  195,
                            "lopeDepth":  0.04,
                            "lopeIntervalMs":  320,
                            "pitchMult":  0.917
                        },
               "rev":  {
                           "volume":  1.15,
                           "pitchSemis":  -2.5,
                           "drive":  1,
                           "toneOpen":  1,
                           "tipIn":  1,
                           "inductionGain":  0.4,
                           "popcornStyle":  "turbo_crackle",
                           "crackleVolume":  1.5,
                           "crackleFreq":  0.4,
                           "pitchMult":  0.8655,
                           "mix":  {
                                       "core":  0.98,
                                       "exhaust":  0.52,
                                       "intake":  0.75,
                                       "mech":  0.5,
                                       "space":  0.51
                                   }
                       },
               "crossfade":  {
                                 "spanRpm":  580,
                                 "curveMode":  "early_rev",
                                 "throttleAssist":  0.42
                             }
           },
    "a45":  {
                "id":  "a45",
                "name":  "A45 AMG",
                "soundType":  "i4_amg",
                "idleDonor":  "mx5",
                "idleSoundType":  "i4_amg",
                "induction":  "turbo",
                "redline":  7200,
                "idle":  {
                             "targetRpm":  800,
                             "volume":  1.24,
                             "body":  1.18,
                             "pitchSemis":  -2,
                             "warmthHz":  235,
                             "lopeDepth":  0.12,
                             "lopeIntervalMs":  340,
                             "pitchMult":  0.8909
                         },
                "rev":  {
                            "volume":  1.12,
                            "pitchSemis":  -2,
                            "drive":  1.48,
                            "toneOpen":  1.12,
                            "tipIn":  1.55,
                            "inductionGain":  0.42,
                            "popcornStyle":  "turbo_crackle",
                            "crackleVolume":  1.28,
                            "crackleFreq":  0.78,
                            "pitchMult":  0.8909,
                            "mix":  {
                                        "core":  0.82,
                                        "exhaust":  0.88,
                                        "intake":  0.72,
                                        "mech":  0.66,
                                        "space":  0.38
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  560,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.44
                              }
            },
    "gt3":  {
                "id":  "gt3",
                "name":  "911 GT3 RS",
                "soundType":  "flat6_na",
                "idleDonor":  "gt86",
                "idleSoundType":  "boxer4_na",
                "induction":  "na",
                "redline":  9000,
                "idle":  {
                             "targetRpm":  880,
                             "volume":  1.24,
                             "body":  0.94,
                             "pitchSemis":  1.5,
                             "warmthHz":  245,
                             "lopeDepth":  0.1,
                             "lopeIntervalMs":  290,
                             "pitchMult":  1.0905
                         },
                "rev":  {
                            "volume":  1.5,
                            "pitchSemis":  0,
                            "drive":  1.3,
                            "toneOpen":  0.55,
                            "tipIn":  1.15,
                            "inductionGain":  1,
                            "popcornStyle":  "exotic_bark",
                            "crackleVolume":  0.85,
                            "crackleFreq":  0.1,
                            "pitchMult":  1,
                            "mix":  {
                                        "core":  0.84,
                                        "exhaust":  1.2,
                                        "intake":  0.67,
                                        "mech":  0.5,
                                        "space":  0.77
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  580,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.42
                              }
            },
    "gtr":  {
                "id":  "gtr",
                "name":  "GT-R R35",
                "soundType":  "v6_tt",
                "idleDonor":  "mx5",
                "idleSoundType":  "i4_na",
                "induction":  "turbo",
                "redline":  7400,
                "idle":  {
                             "targetRpm":  760,
                             "volume":  1.24,
                             "body":  1.12,
                             "pitchSemis":  -3,
                             "warmthHz":  240,
                             "lopeDepth":  0.1,
                             "lopeIntervalMs":  340,
                             "pitchMult":  0.8409
                         },
                "rev":  {
                            "volume":  1.3,
                            "pitchSemis":  -4.5,
                            "drive":  1.45,
                            "toneOpen":  0.9,
                            "tipIn":  1,
                            "inductionGain":  0.2,
                            "popcornStyle":  "turbo_crackle",
                            "crackleVolume":  2.05,
                            "crackleFreq":  1,
                            "pitchMult":  0.7711,
                            "mix":  {
                                        "core":  1,
                                        "exhaust":  1.01,
                                        "intake":  0.75,
                                        "mech":  0.5,
                                        "space":  0.25
                                    }
                        },
                "crossfade":  {
                                  "spanRpm":  540,
                                  "curveMode":  "early_rev",
                                  "throttleAssist":  0.44
                              }
            },
    "huracan":  {
                    "id":  "huracan",
                    "name":  "V10 CORSA",
                    "soundType":  "v10_na",
                    "idleDonor":  "s2k",
                    "idleSoundType":  "i4_vtec",
                    "induction":  "na",
                    "redline":  8700,
                    "idle":  {
                                 "targetRpm":  940,
                                 "volume":  1.25,
                                 "body":  0.96,
                                 "pitchSemis":  1.5,
                                 "warmthHz":  230,
                                 "lopeDepth":  0.06,
                                 "lopeIntervalMs":  280,
                                 "pitchMult":  1.0905
                             },
                    "rev":  {
                                "volume":  1.3,
                                "pitchSemis":  -7,
                                "drive":  0.8,
                                "toneOpen":  0.95,
                                "tipIn":  0.9,
                                "inductionGain":  2.2,
                                "popcornStyle":  "exotic_bark",
                                "crackleVolume":  1.2,
                                "crackleFreq":  1.16,
                                "pitchMult":  0.6674,
                                "mix":  {
                                            "core":  0.34,
                                            "exhaust":  0.92,
                                            "intake":  0.75,
                                            "mech":  0.5,
                                            "space":  0.36
                                        }
                            },
                    "crossfade":  {
                                      "spanRpm":  560,
                                      "curveMode":  "early_rev",
                                      "throttleAssist":  0.44
                                  }
                },
    "hellcat":  {
                    "id":  "hellcat",
                    "name":  "HELLFIRE V8",
                    "soundType":  "v8_sc",
                    "idleDonor":  "mx5",
                    "idleSoundType":  "i4_na",
                    "induction":  "supercharger",
                    "redline":  6800,
                    "idle":  {
                                 "targetRpm":  660,
                                 "volume":  1.34,
                                 "body":  1.2,
                                 "pitchSemis":  -4.5,
                                 "warmthHz":  195,
                                 "lopeDepth":  0.28,
                                 "lopeIntervalMs":  410,
                                 "pitchMult":  0.7711
                             },
                    "rev":  {
                                "volume":  1.35,
                                "pitchSemis":  -12,
                                "drive":  1.6,
                                "toneOpen":  1.15,
                                "tipIn":  0.35,
                                "inductionGain":  0.45,
                                "popcornStyle":  "v8_thunder",
                                "crackleVolume":  0,
                                "crackleFreq":  0,
                                "pitchMult":  0.5,
                                "mix":  {
                                            "core":  0.47,
                                            "exhaust":  1.2,
                                            "intake":  0.75,
                                            "mech":  0.5,
                                            "space":  0.65
                                        }
                            },
                    "crossfade":  {
                                      "spanRpm":  560,
                                      "curveMode":  "early_rev",
                                      "throttleAssist":  0.42
                                  }
                },
    "ioniq6n":  {
                    "id":  "ioniq6n",
                    "name":  "IONIQ 6 N",
                    "soundType":  "ev_n_active",
                    "idleDonor":  "mx5",
                    "idleSoundType":  "ev_n_active",
                    "induction":  "electric",
                    "redline":  21000,
                    "idle":  {
                                 "targetRpm":  500,
                                 "volume":  0.22,
                                 "body":  0.65,
                                 "pitchSemis":  4,
                                 "warmthHz":  340,
                                 "lopeDepth":  0,
                                 "lopeIntervalMs":  600,
                                 "pitchMult":  1.26
                             },
                    "rev":  {
                                "volume":  0.92,
                                "pitchSemis":  -4,
                                "drive":  0.35,
                                "toneOpen":  1.28,
                                "tipIn":  1.45,
                                "inductionGain":  1.65,
                                "popcornStyle":  "none",
                                "crackleVolume":  0,
                                "crackleFreq":  0,
                                "pitchMult":  0.7937,
                                "mix":  {
                                            "core":  0.62,
                                            "exhaust":  0.18,
                                            "intake":  0.92,
                                            "mech":  0.88,
                                            "space":  0.55
                                        }
                            },
                    "crossfade":  {
                                      "spanRpm":  420,
                                      "curveMode":  "early_rev",
                                      "throttleAssist":  0.65
                                  }
                }
};
})();
