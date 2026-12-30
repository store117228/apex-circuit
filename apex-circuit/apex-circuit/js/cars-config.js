// APEX CIRCUIT · 14종 차량 제원 · 실차 5~8단 기어비 · 세분화 외장 디자인 설정 (js/cars-config.js)
// engine-studio.html에서 수정한 출력·기어비·그립 및 외장 디자인(휠·스페이서·루프·틴팅·에어로·라이트·머플러·번호판)이
// localStorage('apex_circuit_live_cars_v1')를 통해 게임에 실시간 상호 반영됩니다.
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const LIVE_CARS_KEY = 'apex_circuit_live_cars_v1';
  const GEAR_SCHEMA_VER = 2; // v23+: real-world 5~8 speed gearboxes & 5.00..2.50 final drive scale
  const SPEC_SCHEMA_VER = 6; // v3.8: GT3 / MX-5 / Exige corner-class balance & slight understeer trim
  const DEFAULT_GEAR_RATIOS = [0, 3.35, 2.24, 1.62, 1.24, 0.98, 0.80];

  const FILE_CAR_SPECS = {
    "mx5":  {
                "mass":  1020,
                "baseHP":  195,
                "baseTorqueNm":  210,
                "redline":  7800,
                "idleRpm":  850,
                "baseFrontGrip":  1.04,
                "baseRearGrip":  1.02,
                "baseTurnIn":  1.12,
                "baseAero":  0.94,
                "baseDriftBias":  42,
                "baseSuspension":  64,
                "baseBrakeBalance":  55,
                "baseFinalDrive":  66,
                "baseAeroDownforce":  46,
                "drivetrain":  "FR",
                "induction":  "na",
                "gearCount":  6,
                "gearRatios":  [
                                   0,
                                   5.09,
                                   2.99,
                                   2.04,
                                   1.59,
                                   1.29,
                                   1.05
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  6,
                "defaultColor":  "#c81e2b",
                "colorName":  "소울 레드 크리스탈",
                "style":  {
                              "bodyLen":  3.96,
                              "bodyWidth":  1.76,
                              "bodyHeight":  1.16,
                              "wingStyle":  "lip",
                              "exhaustLayout":  "twin",
                              "blowerScoop":  false,
                              "noseSlope":  0.26,
                              "cabinBack":  -0.26,
                              "wheelStyle":  "mesh_10",
                              "cabinSeats":  "2",
                              "cabinLen":  1.49,
                              "wingScale":  0.74,
                              "wheelScale":  0.88,
                              "wheelWidthScale":  0.88,
                              "rideHeightDelta":  0,
                              "camberDeg":  0,
                              "trackOffset":  -0.01,
                              "windowTint":  75,
                              "splitterScale":  1.45,
                              "diffuserScale":  1,
                              "exhaustScale":  0.8,
                              "exhaustLength":  -0.07,
                              "exhaustSpacing":  -0.115,
                              "exhaustPosY":  -0.02,
                              "caliperSize":  0.86,
                              "cabinHeight":  0,
                              "lowerBodyHeight":  0.025,
                              "dashToAxle":  0,
                              "frontOverhang":  -0.01,
                              "hoodHeight":  0.02,
                              "noseTaper":  1.75,
                              "hoodCrown":  2,
                              "wingPosZ":  0,
                              "wingPosY":  0,
                              "diffuserWidth":  0.9,
                              "diffuserHeight":  1.2,
                              "diffuserDepth":  0.55,
                              "cabinRearLen":  0,
                              "cabinFrontAngle":  -0.05,
                              "cabinRearAngle":  0.04,
                              "cabinTumble":  0,
                              "cabinFrontCurve":  0,
                              "cabinRearCurve":  0,
                              "cabinRoofSlope":  -0.01,
                              "fenderFrontWidth":  -0.07,
                              "fenderRearWidth":  -0.05,
                              "rearOverhang":  -0.18,
                              "trunkHeight":  0,
                              "trunkSlope":  0,
                              "trunkTaper":  1,
                              "diffuserColor":  "#151922",
                              "exhaustColor":  "#434447",
                              "hoodStyle":  "clean",
                              "paintFinish":  "metallic",
                              "rimColor":  "#dbe3ee",
                              "caliperColor":  "#171616",
                              "exhaustTipStyle":  "chrome",
                              "diffuserStyle":  "street",
                              "plateStyle":  "model",
                              "roofStyle":  "auto",
                              "roofColor":  "#141820",
                              "sunroof":  "none",
                              "headlightTint":  "clear",
                              "taillightTint":  "ruby",
                              "hoodScoop":  false
                          }
            },
    "gt86":  {
                 "mass":  1230,
                 "baseHP":  255,
                 "baseTorqueNm":  275,
                 "redline":  7600,
                 "idleRpm":  820,
                 "baseFrontGrip":  1.06,
                 "baseRearGrip":  0.99,
                 "baseTurnIn":  1.14,
                 "baseAero":  0.88,
                 "baseDriftBias":  68,
                 "baseSuspension":  58,
                 "baseBrakeBalance":  52,
                 "baseFinalDrive":  28,
                 "baseAeroDownforce":  34,
                 "drivetrain":  "FR",
                 "induction":  "na",
                 "gearCount":  6,
                 "gearRatios":  [
                                    0,
                                    3.63,
                                    2.19,
                                    1.54,
                                    1.21,
                                    1,
                                    0.83
                                ],
                 "gearSchemaVer":  2,
                 "specSchemaVer":  3,
                 "defaultColor":  "#edf2f7",
                 "colorName":  "할로 펄 화이트",
                 "style":  {
                               "bodyLen":  4.26,
                               "bodyWidth":  1.74,
                               "bodyHeight":  1.2,
                               "wingStyle":  "none",
                               "exhaustLayout":  "twin",
                               "blowerScoop":  false,
                               "noseSlope":  0.21,
                               "cabinBack":  -0.16,
                               "wheelStyle":  "multi_10",
                               "cabinSeats":  "4",
                               "cabinLen":  1.05,
                               "wingScale":  0.74,
                               "wheelScale":  0.92,
                               "wheelWidthScale":  0.9,
                               "rideHeightDelta":  0,
                               "camberDeg":  0,
                               "trackOffset":  0,
                               "windowTint":  50,
                               "splitterScale":  1,
                               "diffuserScale":  1,
                               "exhaustScale":  0.8,
                               "exhaustLength":  -0.065,
                               "exhaustSpacing":  -0.11,
                               "exhaustPosY":  -0.03,
                               "caliperSize":  1,
                               "cabinHeight":  0.02,
                               "lowerBodyHeight":  0.035,
                               "dashToAxle":  0,
                               "frontOverhang":  -0.05,
                               "hoodHeight":  0.055,
                               "noseTaper":  0.35,
                               "hoodCrown":  0,
                               "wingPosZ":  0,
                               "wingPosY":  0,
                               "diffuserWidth":  1,
                               "diffuserHeight":  1.05,
                               "diffuserDepth":  0.65,
                               "cabinRearLen":  0.19,
                               "cabinFrontAngle":  -0.14,
                               "cabinRearAngle":  -0.03,
                               "cabinTumble":  0,
                               "cabinFrontCurve":  0,
                               "cabinRearCurve":  0,
                               "cabinRoofSlope":  0.025,
                               "fenderFrontWidth":  -0.015,
                               "fenderRearWidth":  -0.03,
                               "rearOverhang":  -0.06,
                               "trunkHeight":  -0.05,
                               "trunkSlope":  -0.01,
                               "trunkTaper":  0.55,
                               "diffuserColor":  "#151922",
                               "exhaustColor":  "#232425",
                               "hoodStyle":  "clean",
                               "paintFinish":  "satin",
                               "rimColor":  "#262d3a",
                               "caliperColor":  "#ef4444",
                               "exhaustTipStyle":  "carbon",
                               "diffuserStyle":  "street",
                               "plateStyle":  "model",
                               "roofStyle":  "auto",
                               "roofColor":  "#141820",
                               "sunroof":  "none",
                               "headlightTint":  "clear",
                               "taillightTint":  "ruby",
                               "hoodScoop":  false
                           }
             },
    "s2k":  {
                "mass":  1230,
                "baseHP":  265,
                "baseTorqueNm":  245,
                "redline":  9000,
                "idleRpm":  950,
                "baseFrontGrip":  1.08,
                "baseRearGrip":  1.06,
                "baseTurnIn":  1.14,
                "baseAero":  0.94,
                "baseDriftBias":  46,
                "baseSuspension":  62,
                "baseBrakeBalance":  55,
                "baseFinalDrive":  26,
                "baseAeroDownforce":  44,
                "drivetrain":  "FR",
                "induction":  "na",
                "gearCount":  6,
                "gearRatios":  [
                                   0,
                                   3.63,
                                   2.37,
                                   1.72,
                                   1.35,
                                   1.13,
                                   0.94
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  3,
                "defaultColor":  "#eab308",
                "colorName":  "인디 옐로우 펄",
                "style":  {
                              "bodyLen":  4.14,
                              "bodyWidth":  1.78,
                              "bodyHeight":  1.2,
                              "wingStyle":  "ducktail",
                              "exhaustLayout":  "dual",
                              "blowerScoop":  false,
                              "noseSlope":  0.29,
                              "cabinBack":  -0.28,
                              "wheelStyle":  "twin_5",
                              "cabinSeats":  "2",
                              "cabinLen":  1.59,
                              "dashToAxle":  -0.19,
                              "frontOverhang":  0.1,
                              "hoodHeight":  0.02,
                              "noseTaper":  1.7,
                              "hoodCrown":  0.55,
                              "cabinRearAngle":  0.08,
                              "cabinTumble":  0.01,
                              "rearOverhang":  -0.2,
                              "trunkSlope":  0.03,
                              "wingScale":  0.8,
                              "wheelScale":  0.94,
                              "wheelWidthScale":  1,
                              "rideHeightDelta":  0,
                              "camberDeg":  0,
                              "trackOffset":  0,
                              "windowTint":  75,
                              "splitterScale":  1,
                              "diffuserScale":  1,
                              "exhaustScale":  1,
                              "exhaustLength":  -0.045,
                              "exhaustSpacing":  0,
                              "exhaustPosY":  -0.05,
                              "caliperSize":  1,
                              "cabinHeight":  0,
                              "lowerBodyHeight":  0,
                              "wingPosZ":  -0.08,
                              "wingPosY":  -0.055,
                              "diffuserWidth":  0.95,
                              "diffuserHeight":  1,
                              "diffuserDepth":  1,
                              "cabinRearLen":  0,
                              "cabinFrontAngle":  0,
                              "cabinFrontCurve":  0,
                              "cabinRearCurve":  0,
                              "cabinRoofSlope":  0,
                              "fenderFrontWidth":  0,
                              "fenderRearWidth":  0,
                              "trunkHeight":  0.04,
                              "trunkTaper":  1.75,
                              "diffuserColor":  "#151922",
                              "exhaustColor":  "#767a7f",
                              "hoodStyle":  "clean",
                              "paintFinish":  "metallic",
                              "rimColor":  "#6d6e6f",
                              "caliperColor":  "#ef4444",
                              "exhaustTipStyle":  "titanium",
                              "diffuserStyle":  "street",
                              "plateStyle":  "model",
                              "roofStyle":  "auto",
                              "roofColor":  "#141820",
                              "sunroof":  "none",
                              "headlightTint":  "clear",
                              "taillightTint":  "ruby",
                              "hoodScoop":  false
                          }
            },
    "wrx":  {
                "mass":  1520,
                "baseHP":  298,
                "baseTorqueNm":  450,
                "redline":  7800,
                "idleRpm":  860,
                "baseFrontGrip":  1.02,
                "baseRearGrip":  1.04,
                "baseTurnIn":  1.01,
                "baseAero":  0.92,
                "baseDriftBias":  44,
                "baseSuspension":  54,
                "baseBrakeBalance":  58,
                "baseFinalDrive":  38,
                "baseAeroDownforce":  42,
                "drivetrain":  "AWD",
                "induction":  "turbo",
                "gearCount":  6,
                "gearRatios":  [
                                   0,
                                   3.64,
                                   2.38,
                                   1.76,
                                   1.35,
                                   1.06,
                                   0.84
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  3,
                "defaultColor":  "#1d4ed8",
                "colorName":  "월드 랠리 블루",
                "style":  {
                              "bodyLen":  4.5,
                              "bodyWidth":  1.82,
                              "bodyHeight":  1.32,
                              "wingStyle":  "rally",
                              "exhaustLayout":  "quad",
                              "blowerScoop":  false,
                              "hoodScoop":  true,
                              "noseSlope":  0.16,
                              "cabinBack":  -0.12,
                              "wheelStyle":  "mesh_10",
                              "cabinSeats":  "4",
                              "cabinLen":  1.15,
                              "cabinHeight":  -0.095,
                              "cabinRearLen":  0.05,
                              "cabinFrontAngle":  -0.04,
                              "cabinRearAngle":  0.15,
                              "cabinTumble":  -0.05,
                              "wingScale":  1,
                              "wheelScale":  0.95,
                              "wheelWidthScale":  1,
                              "rideHeightDelta":  0,
                              "camberDeg":  0,
                              "trackOffset":  0.01,
                              "windowTint":  75,
                              "splitterScale":  1,
                              "diffuserScale":  1,
                              "exhaustScale":  1,
                              "exhaustLength":  -0.035,
                              "exhaustSpacing":  -0.075,
                              "exhaustPosY":  -0.015,
                              "caliperSize":  1,
                              "lowerBodyHeight":  0,
                              "dashToAxle":  0,
                              "frontOverhang":  0,
                              "hoodHeight":  0,
                              "noseTaper":  1,
                              "hoodCrown":  1,
                              "wingPosZ":  0,
                              "wingPosY":  0,
                              "diffuserWidth":  1,
                              "diffuserHeight":  1.1,
                              "diffuserDepth":  1,
                              "cabinFrontCurve":  0.02,
                              "cabinRearCurve":  0,
                              "cabinRoofSlope":  0.06,
                              "fenderFrontWidth":  0,
                              "fenderRearWidth":  0,
                              "rearOverhang":  0,
                              "trunkHeight":  0,
                              "trunkSlope":  0,
                              "trunkTaper":  1,
                              "diffuserColor":  "#151922",
                              "exhaustColor":  "#1f2123",
                              "hoodStyle":  "scoop",
                              "paintFinish":  "metallic",
                              "rimColor":  "#d4a73c",
                              "caliperColor":  "#84cc16",
                              "exhaustTipStyle":  "titanium",
                              "diffuserStyle":  "gt_fins",
                              "plateStyle":  "model",
                              "roofStyle":  "auto",
                              "roofColor":  "#141820",
                              "sunroof":  "none",
                              "headlightTint":  "clear",
                              "taillightTint":  "ruby"
                          }
            },
    "avante_n":  {
                     "mass":  1430,
                     "baseHP":  280,
                     "baseTorqueNm":  392,
                     "redline":  6800,
                     "idleRpm":  880,
                     "baseFrontGrip":  1.09,
                     "baseRearGrip":  1.04,
                     "baseTurnIn":  1.13,
                     "baseAero":  0.95,
                     "baseDriftBias":  38,
                     "baseSuspension":  64,
                     "baseBrakeBalance":  60,
                     "baseFinalDrive":  34,
                     "baseAeroDownforce":  46,
                     "drivetrain":  "FF",
                     "induction":  "turbo",
                     "gearCount":  8,
                     "gearRatios":  [
                                        0,
                                        3.71,
                                        2.48,
                                        1.82,
                                        1.42,
                                        1.14,
                                        0.94,
                                        0.78,
                                        0.65
                                    ],
                     "gearSchemaVer":  2,
                     "specSchemaVer":  3,
                     "defaultColor":  "#1a7aa2",
                     "colorName":  "커스텀 (#1A7AA2)",
                     "style":  {
                                   "bodyLen":  4.68,
                                   "bodyWidth":  1.84,
                                   "bodyHeight":  1.26,
                                   "wingStyle":  "gt",
                                   "exhaustLayout":  "dual",
                                   "blowerScoop":  false,
                                   "noseSlope":  0.18,
                                   "cabinBack":  -0.15,
                                   "wheelStyle":  "y_split",
                                   "cabinSeats":  "4",
                                   "cabinLen":  1.05,
                                   "wingScale":  0.72,
                                   "wheelScale":  0.99,
                                   "wheelWidthScale":  0.9,
                                   "trackOffset":  0.02,
                                   "windowTint":  85,
                                   "splitterScale":  1.1,
                                   "exhaustScale":  1.05,
                                   "exhaustLength":  -0.035,
                                   "cabinHeight":  -0.065,
                                   "frontOverhang":  -0.07,
                                   "noseTaper":  1.15,
                                   "wingPosZ":  -0.04,
                                   "wingPosY":  0,
                                   "diffuserWidth":  1,
                                   "diffuserHeight":  1.2,
                                   "diffuserDepth":  1.1,
                                   "cabinRearLen":  0.07,
                                   "cabinFrontAngle":  0.03,
                                   "cabinRearAngle":  0.11,
                                   "rearOverhang":  -0.05,
                                   "diffuserColor":  "#171a21",
                                   "rideHeightDelta":  0,
                                   "camberDeg":  0,
                                   "diffuserScale":  1,
                                   "exhaustSpacing":  0.04,
                                   "exhaustPosY":  -0.025,
                                   "caliperSize":  1,
                                   "lowerBodyHeight":  0,
                                   "dashToAxle":  0,
                                   "hoodHeight":  0,
                                   "hoodCrown":  1,
                                   "cabinTumble":  0,
                                   "cabinFrontCurve":  0.11,
                                   "cabinRearCurve":  0.11,
                                   "cabinRoofSlope":  0,
                                   "fenderFrontWidth":  0,
                                   "fenderRearWidth":  0.025,
                                   "trunkHeight":  0,
                                   "trunkSlope":  0,
                                   "trunkTaper":  1,
                                   "exhaustColor":  "#242729",
                                   "hoodStyle":  "clean",
                                   "paintFinish":  "metallic",
                                   "rimColor":  "#262d3a",
                                   "caliperColor":  "#ef4444",
                                   "exhaustTipStyle":  "carbon",
                                   "diffuserStyle":  "mesh_nismo",
                                   "plateStyle":  "model",
                                   "roofStyle":  "body",
                                   "roofColor":  "#0d0d0d",
                                   "sunroof":  "standard",
                                   "headlightTint":  "clear",
                                   "taillightTint":  "ruby",
                                   "hoodScoop":  false
                               }
                 },
    "rx7":  {
                "mass":  1250,
                "baseHP":  445,
                "baseTorqueNm":  465,
                "redline":  9200,
                "idleRpm":  1150,
                "baseFrontGrip":  1.08,
                "baseRearGrip":  1.01,
                "baseTurnIn":  1.15,
                "baseAero":  0.96,
                "baseDriftBias":  72,
                "baseSuspension":  62,
                "baseBrakeBalance":  52,
                "baseFinalDrive":  28,
                "baseAeroDownforce":  44,
                "drivetrain":  "FR",
                "induction":  "turbo",
                "gearCount":  5,
                "gearRatios":  [
                                   0,
                                   3.48,
                                   2.02,
                                   1.39,
                                   1,
                                   0.76
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  3,
                "defaultColor":  "#ea580c",
                "colorName":  "블레이즈 드리프트 오렌지",
                "style":  {
                              "bodyLen":  4.32,
                              "bodyWidth":  1.84,
                              "bodyHeight":  1.15,
                              "wingStyle":  "gt",
                              "exhaustLayout":  "dual",
                              "blowerScoop":  false,
                              "noseSlope":  0.25,
                              "cabinBack":  -0.22,
                              "wheelStyle":  "te37_6",
                              "cabinSeats":  "2",
                              "cabinLen":  1.11,
                              "wingScale":  0.84,
                              "wheelScale":  0.96,
                              "wheelWidthScale":  1,
                              "rideHeightDelta":  0,
                              "camberDeg":  0,
                              "trackOffset":  0.045,
                              "windowTint":  75,
                              "splitterScale":  1,
                              "diffuserScale":  1,
                              "exhaustScale":  1,
                              "exhaustLength":  0,
                              "exhaustSpacing":  0,
                              "exhaustPosY":  0,
                              "caliperSize":  1,
                              "cabinHeight":  0.055,
                              "lowerBodyHeight":  0.075,
                              "dashToAxle":  0,
                              "frontOverhang":  0,
                              "hoodHeight":  0,
                              "noseTaper":  1,
                              "hoodCrown":  1,
                              "wingPosZ":  0,
                              "wingPosY":  -0.07,
                              "diffuserWidth":  1,
                              "diffuserHeight":  1,
                              "diffuserDepth":  1,
                              "cabinRearLen":  0,
                              "cabinFrontAngle":  -0.07,
                              "cabinRearAngle":  -0.09,
                              "cabinTumble":  0,
                              "cabinFrontCurve":  0,
                              "cabinRearCurve":  0.13,
                              "cabinRoofSlope":  0,
                              "fenderFrontWidth":  -0.04,
                              "fenderRearWidth":  0.05,
                              "rearOverhang":  0,
                              "trunkHeight":  0,
                              "trunkSlope":  0,
                              "trunkTaper":  1,
                              "diffuserColor":  "#151922",
                              "exhaustColor":  "#dbe3ee",
                              "hoodStyle":  "clean",
                              "paintFinish":  "satin",
                              "rimColor":  "#d4a73c",
                              "caliperColor":  "#ef4444",
                              "exhaustTipStyle":  "titanium",
                              "diffuserStyle":  "gt_fins",
                              "plateStyle":  "model",
                              "roofStyle":  "body",
                              "roofColor":  "#141820",
                              "sunroof":  "none",
                              "headlightTint":  "clear",
                              "taillightTint":  "smoke",
                              "hoodScoop":  false
                          }
            },
    "exige":  {
                  "mass":  1140,
                  "baseHP":  360,
                  "baseTorqueNm":  395,
                  "redline":  7800,
                  "idleRpm":  950,
                  "baseFrontGrip":  1.08,
                  "baseRearGrip":  1.06,
                  "baseTurnIn":  1.15,
                  "baseAero":  1.06,
                  "baseDriftBias":  32,
                  "baseSuspension":  72,
                  "baseBrakeBalance":  56,
                  "baseFinalDrive":  44,
                  "baseAeroDownforce":  60,
                  "drivetrain":  "MR",
                  "induction":  "supercharger",
                  "gearCount":  6,
                  "gearRatios":  [
                                     0,
                                     3.53,
                                     2.12,
                                     1.48,
                                     1.12,
                                     0.88,
                                     0.72
                                 ],
                  "gearSchemaVer":  2,
                  "specSchemaVer":  6,
                  "defaultColor":  "#047857",
                  "colorName":  "브리티시 레이싱 그린",
                  "style":  {
                                "bodyLen":  4.42,
                                "bodyWidth":  1.86,
                                "bodyHeight":  1.13,
                                "wingStyle":  "swan",
                                "exhaustLayout":  "center",
                                "blowerScoop":  false,
                                "noseSlope":  0.28,
                                "cabinBack":  0.04,
                                "wheelStyle":  "twin_5",
                                "cabinSeats":  "2",
                                "cabinLen":  1.01,
                                "wingScale":  0.74,
                                "wheelScale":  0.98,
                                "wheelWidthScale":  1,
                                "rideHeightDelta":  0.02,
                                "camberDeg":  0,
                                "trackOffset":  0,
                                "windowTint":  75,
                                "splitterScale":  1,
                                "diffuserScale":  1,
                                "exhaustScale":  0.9,
                                "exhaustLength":  -0.06,
                                "exhaustSpacing":  0.005,
                                "exhaustPosY":  -0.025,
                                "caliperSize":  1.1,
                                "cabinHeight":  0.015,
                                "lowerBodyHeight":  0.075,
                                "dashToAxle":  0,
                                "frontOverhang":  0,
                                "hoodHeight":  0,
                                "noseTaper":  1.75,
                                "hoodCrown":  1,
                                "wingPosZ":  0,
                                "wingPosY":  0.005,
                                "diffuserWidth":  0.9,
                                "diffuserHeight":  1,
                                "diffuserDepth":  0.5,
                                "cabinRearLen":  0.18,
                                "cabinFrontAngle":  -0.12,
                                "cabinRearAngle":  -0.22,
                                "cabinTumble":  0,
                                "cabinFrontCurve":  0,
                                "cabinRearCurve":  0.14,
                                "cabinRoofSlope":  0.09,
                                "fenderFrontWidth":  -0.07,
                                "fenderRearWidth":  0,
                                "rearOverhang":  0,
                                "trunkHeight":  -0.065,
                                "trunkSlope":  0,
                                "trunkTaper":  1,
                                "diffuserColor":  "#0b0e14",
                                "exhaustColor":  "#0f0f0f",
                                "hoodStyle":  "clean",
                                "paintFinish":  "metallic",
                                "rimColor":  "#dbe3ee",
                                "caliperColor":  "#9c7502",
                                "exhaustTipStyle":  "oval",
                                "diffuserStyle":  "gt_fins",
                                "plateStyle":  "model",
                                "roofStyle":  "auto",
                                "roofColor":  "#141820",
                                "sunroof":  "none",
                                "headlightTint":  "clear",
                                "taillightTint":  "ruby",
                                "hoodScoop":  false
                            }
              },
    "boss_v8":  {
                    "mass":  1530,
                    "baseHP":  580,
                    "baseTorqueNm":  710,
                    "redline":  7500,
                    "idleRpm":  750,
                    "baseFrontGrip":  1.05,
                    "baseRearGrip":  1.07,
                    "baseTurnIn":  1.03,
                    "baseAero":  0.94,
                    "baseDriftBias":  54,
                    "baseSuspension":  54,
                    "baseBrakeBalance":  57,
                    "baseFinalDrive":  48,
                    "baseAeroDownforce":  28,
                    "drivetrain":  "FR",
                    "induction":  "na",
                    "gearCount":  6,
                    "gearRatios":  [
                                       0,
                                       3.62,
                                       2.4,
                                       1.68,
                                       1.28,
                                       1,
                                       0.76
                                   ],
                    "gearSchemaVer":  2,
                    "specSchemaVer":  3,
                    "defaultColor":  "#d97706",
                    "colorName":  "보스 앰버 골드",
                    "style":  {
                                  "bodyLen":  4.56,
                                  "bodyWidth":  1.92,
                                  "bodyHeight":  1.24,
                                  "wingStyle":  "m_lip",
                                  "exhaustLayout":  "quad",
                                  "blowerScoop":  false,
                                  "noseSlope":  0.16,
                                  "cabinBack":  -0.23,
                                  "wheelStyle":  "y_split",
                                  "cabinSeats":  "4",
                                  "cabinLen":  1.29,
                                  "wingScale":  0.66,
                                  "wingPosZ":  -0.09,
                                  "wingPosY":  -0.01,
                                  "diffuserWidth":  0.95,
                                  "diffuserColor":  "#0b0e14",
                                  "wheelScale":  1.06,
                                  "wheelWidthScale":  1,
                                  "rideHeightDelta":  0.06,
                                  "camberDeg":  0,
                                  "trackOffset":  0,
                                  "windowTint":  95,
                                  "splitterScale":  1,
                                  "diffuserScale":  1,
                                  "exhaustScale":  1,
                                  "exhaustLength":  -0.07,
                                  "exhaustSpacing":  0.035,
                                  "exhaustPosY":  -0.035,
                                  "caliperSize":  1,
                                  "cabinHeight":  0,
                                  "lowerBodyHeight":  0.015,
                                  "dashToAxle":  0.22,
                                  "frontOverhang":  -0.16,
                                  "hoodHeight":  0.005,
                                  "noseTaper":  0.35,
                                  "hoodCrown":  1,
                                  "diffuserHeight":  1,
                                  "diffuserDepth":  0.6,
                                  "cabinRearLen":  0,
                                  "cabinFrontAngle":  -0.06,
                                  "cabinRearAngle":  -0.07,
                                  "cabinTumble":  0,
                                  "cabinFrontCurve":  0.025,
                                  "cabinRearCurve":  0.12,
                                  "cabinRoofSlope":  0,
                                  "fenderFrontWidth":  -0.035,
                                  "fenderRearWidth":  0.025,
                                  "rearOverhang":  -0.12,
                                  "trunkHeight":  0,
                                  "trunkSlope":  0,
                                  "trunkTaper":  1,
                                  "exhaustColor":  "#191900",
                                  "hoodStyle":  "clean",
                                  "paintFinish":  "metallic",
                                  "rimColor":  "#dbe3ee",
                                  "caliperColor":  "#ef4444",
                                  "exhaustTipStyle":  "black",
                                  "diffuserStyle":  "street",
                                  "plateStyle":  "model",
                                  "roofStyle":  "auto",
                                  "roofColor":  "#141820",
                                  "sunroof":  "none",
                                  "headlightTint":  "clear",
                                  "taillightTint":  "ruby",
                                  "hoodScoop":  false
                              }
                },
    "m4":  {
               "mass":  1510,
               "baseHP":  485,
               "baseTorqueNm":  625,
               "redline":  7600,
               "idleRpm":  900,
               "baseFrontGrip":  1.08,
               "baseRearGrip":  1.06,
               "baseTurnIn":  1.09,
               "baseAero":  0.98,
               "baseDriftBias":  48,
               "baseSuspension":  62,
               "baseBrakeBalance":  56,
               "baseFinalDrive":  66,
               "baseAeroDownforce":  48,
               "drivetrain":  "FR",
               "induction":  "turbo",
               "gearCount":  8,
               "gearRatios":  [
                                  0,
                                  4.85,
                                  3.14,
                                  2.14,
                                  1.68,
                                  1.31,
                                  1.04,
                                  0.85,
                                  0.7
                              ],
               "gearSchemaVer":  2,
               "specSchemaVer":  3,
               "defaultColor":  "#4f5154",
               "colorName":  "커스텀 (#4F5154)",
               "style":  {
                             "bodyLen":  4.78,
                             "bodyWidth":  1.88,
                             "bodyHeight":  1.2,
                             "wingStyle":  "swan",
                             "exhaustLayout":  "quad",
                             "blowerScoop":  false,
                             "noseSlope":  0.2,
                             "cabinBack":  -0.25,
                             "wheelStyle":  "y_split",
                             "cabinSeats":  "4",
                             "cabinLen":  1.03,
                             "wingScale":  0.72,
                             "trackOffset":  -0.005,
                             "exhaustScale":  0.95,
                             "wingPosY":  -0.015,
                             "diffuserWidth":  0.9,
                             "diffuserHeight":  0.9,
                             "wheelScale":  1,
                             "wheelWidthScale":  1,
                             "rideHeightDelta":  0,
                             "camberDeg":  0,
                             "windowTint":  100,
                             "splitterScale":  1,
                             "diffuserScale":  1,
                             "exhaustLength":  -0.045,
                             "exhaustSpacing":  -0.02,
                             "exhaustPosY":  -0.015,
                             "caliperSize":  1.3,
                             "cabinHeight":  0,
                             "lowerBodyHeight":  0,
                             "dashToAxle":  0.13,
                             "frontOverhang":  -0.18,
                             "hoodHeight":  0.01,
                             "noseTaper":  1.75,
                             "hoodCrown":  2.1,
                             "wingPosZ":  -0.09,
                             "diffuserDepth":  1,
                             "cabinRearLen":  0.38,
                             "cabinFrontAngle":  0.01,
                             "cabinRearAngle":  0.11,
                             "cabinTumble":  0,
                             "cabinFrontCurve":  0.11,
                             "cabinRearCurve":  0.085,
                             "cabinRoofSlope":  0.005,
                             "fenderFrontWidth":  -0.045,
                             "fenderRearWidth":  0.025,
                             "rearOverhang":  -0.06,
                             "trunkHeight":  0,
                             "trunkSlope":  0.02,
                             "trunkTaper":  1,
                             "diffuserColor":  "#14161a",
                             "exhaustColor":  "#131416",
                             "hoodStyle":  "clean",
                             "paintFinish":  "matte",
                             "rimColor":  "#262d3a",
                             "caliperColor":  "#00226b",
                             "exhaustTipStyle":  "carbon",
                             "diffuserStyle":  "mesh_nismo",
                             "plateStyle":  "model",
                             "roofStyle":  "carbon",
                             "roofColor":  "#141820",
                             "sunroof":  "standard",
                             "headlightTint":  "yellow",
                             "taillightTint":  "clear",
                             "hoodScoop":  false
                         }
           },
    "a45":  {
                "mass":  1530,
                "baseHP":  421,
                "baseTorqueNm":  500,
                "redline":  7200,
                "idleRpm":  860,
                "baseFrontGrip":  1.1,
                "baseRearGrip":  1.08,
                "baseTurnIn":  1.13,
                "baseAero":  0.99,
                "baseDriftBias":  45,
                "baseSuspension":  66,
                "baseBrakeBalance":  57,
                "baseFinalDrive":  54,
                "baseAeroDownforce":  52,
                "drivetrain":  "AWD",
                "induction":  "turbo",
                "gearCount":  8,
                "gearRatios":  [
                                   0,
                                   3.85,
                                   2.52,
                                   1.84,
                                   1.42,
                                   1.14,
                                   0.93,
                                   0.77,
                                   0.64
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  3,
                "defaultColor":  "#3a4454",
                "colorName":  "마운틴 그레이 마그노",
                "style":  {
                              "bodyLen":  4.44,
                              "bodyWidth":  1.85,
                              "bodyHeight":  1.29,
                              "wingStyle":  "roof_wing",
                              "exhaustLayout":  "quad",
                              "blowerScoop":  false,
                              "hoodScoop":  false,
                              "noseSlope":  0.21,
                              "cabinBack":  -0.1,
                              "wheelStyle":  "multi_10",
                              "cabinSeats":  "4",
                              "cabinLen":  1.08,
                              "cabinHeight":  -0.09,
                              "cabinRearLen":  0.14,
                              "cabinFrontAngle":  0.04,
                              "cabinRearAngle":  0.04,
                              "cabinTumble":  -0.04,
                              "cabinFrontCurve":  0.09,
                              "cabinRearCurve":  0.08,
                              "cabinRoofSlope":  0.03,
                              "wingScale":  1,
                              "wingPosZ":  0,
                              "wingPosY":  0,
                              "wheelScale":  1,
                              "wheelWidthScale":  0.96,
                              "rideHeightDelta":  0,
                              "camberDeg":  0,
                              "trackOffset":  0.01,
                              "windowTint":  90,
                              "splitterScale":  1.08,
                              "diffuserScale":  1,
                              "diffuserWidth":  1,
                              "diffuserHeight":  1.15,
                              "diffuserDepth":  1,
                              "exhaustScale":  1.05,
                              "exhaustLength":  -0.03,
                              "exhaustSpacing":  0.02,
                              "exhaustPosY":  -0.02,
                              "caliperSize":  1.05,
                              "lowerBodyHeight":  0,
                              "dashToAxle":  -0.06,
                              "frontOverhang":  -0.05,
                              "hoodHeight":  0,
                              "noseTaper":  1.05,
                              "hoodCrown":  1.05,
                              "fenderFrontWidth":  0.02,
                              "fenderRearWidth":  0.035,
                              "rearOverhang":  -0.08,
                              "trunkHeight":  0.02,
                              "trunkSlope":  -0.02,
                              "trunkTaper":  0.92,
                              "diffuserColor":  "#090b10",
                              "exhaustColor":  "#2a303b",
                              "hoodStyle":  "clean",
                              "paintFinish":  "matte",
                              "rimColor":  "#232833",
                              "caliperColor":  "#dc2626",
                              "exhaustTipStyle":  "chrome",
                              "diffuserStyle":  "gt_fins",
                              "plateStyle":  "model",
                              "roofStyle":  "carbon",
                              "roofColor":  "#10131a",
                              "sunroof":  "panoramic",
                              "headlightTint":  "clear",
                              "taillightTint":  "ruby"
                          }
            },
    "gt3":  {
                "mass":  1380,
                "baseHP":  550,
                "baseTorqueNm":  490,
                "redline":  9000,
                "idleRpm":  1050,
                "baseFrontGrip":  1.19,
                "baseRearGrip":  1.18,
                "baseTurnIn":  1.2,
                "baseAero":  1.24,
                "baseDriftBias":  30,
                "baseSuspension":  74,
                "baseBrakeBalance":  57,
                "baseFinalDrive":  32,
                "baseAeroDownforce":  76,
                "drivetrain":  "RR",
                "induction":  "na",
                "gearCount":  7,
                "gearRatios":  [
                                   0,
                                   3.75,
                                   2.38,
                                   1.7,
                                   1.34,
                                   1.11,
                                   0.96,
                                   0.84
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  6,
                "defaultColor":  "#c1c6cd",
                "colorName":  "커스텀 (#C1C6CD)",
                "style":  {
                              "bodyLen":  4.58,
                              "bodyWidth":  2,
                              "bodyHeight":  1.14,
                              "wingStyle":  "swan",
                              "exhaustLayout":  "dual",
                              "blowerScoop":  false,
                              "noseSlope":  0.3,
                              "cabinBack":  -0.13,
                              "wheelStyle":  "y_split",
                              "cabinSeats":  "2",
                              "cabinLen":  1.17,
                              "wingScale":  0.82,
                              "wheelScale":  1,
                              "wheelWidthScale":  1.04,
                              "rideHeightDelta":  0.01,
                              "camberDeg":  0,
                              "trackOffset":  0.005,
                              "windowTint":  95,
                              "splitterScale":  1.45,
                              "diffuserScale":  1,
                              "exhaustScale":  1,
                              "exhaustLength":  -0.035,
                              "exhaustSpacing":  -0.05,
                              "exhaustPosY":  -0.025,
                              "caliperSize":  1,
                              "cabinHeight":  0.025,
                              "lowerBodyHeight":  0.025,
                              "dashToAxle":  0.06,
                              "frontOverhang":  -0.07,
                              "hoodHeight":  0,
                              "noseTaper":  1.75,
                              "hoodCrown":  1,
                              "wingPosZ":  0.11,
                              "wingPosY":  0.06,
                              "diffuserWidth":  0.9,
                              "diffuserHeight":  0.95,
                              "diffuserDepth":  0.5,
                              "cabinRearLen":  -0.19,
                              "cabinFrontAngle":  -0.06,
                              "cabinRearAngle":  -0.06,
                              "cabinTumble":  0.07,
                              "cabinFrontCurve":  0.11,
                              "cabinRearCurve":  0,
                              "cabinRoofSlope":  0.07,
                              "fenderFrontWidth":  -0.035,
                              "fenderRearWidth":  0.04,
                              "rearOverhang":  -0.05,
                              "trunkHeight":  0,
                              "trunkSlope":  0.015,
                              "trunkTaper":  1.65,
                              "diffuserColor":  "#12151c",
                              "exhaustColor":  "#0c0d0d",
                              "hoodStyle":  "clean",
                              "paintFinish":  "gloss",
                              "rimColor":  "#8d6916",
                              "caliperColor":  "#680808",
                              "exhaustTipStyle":  "carbon",
                              "diffuserStyle":  "gt_fins",
                              "plateStyle":  "model",
                              "roofStyle":  "body",
                              "roofColor":  "#141820",
                              "sunroof":  "standard",
                              "headlightTint":  "yellow",
                              "taillightTint":  "smoke",
                              "hoodScoop":  false
                          }
            },
    "gtr":  {
                "mass":  1580,
                "baseHP":  650,
                "baseTorqueNm":  710,
                "redline":  7400,
                "idleRpm":  950,
                "baseFrontGrip":  1.08,
                "baseRearGrip":  1.06,
                "baseTurnIn":  1.06,
                "baseAero":  1,
                "baseDriftBias":  68,
                "baseSuspension":  58,
                "baseBrakeBalance":  54,
                "baseFinalDrive":  52,
                "baseAeroDownforce":  48,
                "drivetrain":  "AWD",
                "induction":  "turbo",
                "gearCount":  6,
                "gearRatios":  [
                                   0,
                                   4.06,
                                   2.3,
                                   1.6,
                                   1.25,
                                   1,
                                   0.8
                               ],
                "gearSchemaVer":  2,
                "specSchemaVer":  3,
                "defaultColor":  "#041039",
                "colorName":  "커스텀 (#041039)",
                "style":  {
                              "bodyLen":  4.68,
                              "bodyWidth":  1.96,
                              "bodyHeight":  1.27,
                              "wingStyle":  "gt",
                              "exhaustLayout":  "quad",
                              "blowerScoop":  true,
                              "noseSlope":  0.26,
                              "cabinBack":  -0.14,
                              "wheelStyle":  "te37_6",
                              "cabinSeats":  "4",
                              "cabinLen":  1.09,
                              "wingScale":  0.72,
                              "wheelScale":  1.07,
                              "wheelWidthScale":  0.84,
                              "rideHeightDelta":  0.03,
                              "camberDeg":  3.5,
                              "trackOffset":  0.035,
                              "windowTint":  95,
                              "splitterScale":  1,
                              "diffuserScale":  1,
                              "exhaustScale":  1,
                              "exhaustLength":  -0.04,
                              "exhaustSpacing":  0.07,
                              "exhaustPosY":  -0.015,
                              "caliperSize":  0.88,
                              "cabinHeight":  -0.05,
                              "lowerBodyHeight":  0.015,
                              "dashToAxle":  0.28,
                              "frontOverhang":  -0.18,
                              "hoodHeight":  0,
                              "noseTaper":  1.1,
                              "hoodCrown":  1.8,
                              "wingPosZ":  -0.06,
                              "wingPosY":  0.07,
                              "diffuserWidth":  0.9,
                              "diffuserHeight":  0.95,
                              "diffuserDepth":  1,
                              "cabinRearLen":  0.15,
                              "cabinFrontAngle":  0,
                              "cabinRearAngle":  0.11,
                              "cabinTumble":  0.08,
                              "cabinFrontCurve":  0.015,
                              "cabinRearCurve":  0.14,
                              "cabinRoofSlope":  0.03,
                              "fenderFrontWidth":  -0.06,
                              "fenderRearWidth":  -0.005,
                              "rearOverhang":  -0.13,
                              "trunkHeight":  0,
                              "trunkSlope":  0.01,
                              "trunkTaper":  1,
                              "diffuserColor":  "#050506",
                              "exhaustColor":  "#2f311c",
                              "hoodStyle":  "blower",
                              "paintFinish":  "metallic",
                              "rimColor":  "#262d3a",
                              "caliperColor":  "#f97316",
                              "exhaustTipStyle":  "titanium",
                              "diffuserStyle":  "mesh_nismo",
                              "plateStyle":  "model",
                              "roofStyle":  "auto",
                              "roofColor":  "#03060c",
                              "sunroof":  "none",
                              "headlightTint":  "clear",
                              "taillightTint":  "ruby",
                              "hoodScoop":  false
                          }
            },
    "huracan":  {
                    "mass":  1450,
                    "baseHP":  645,
                    "baseTorqueNm":  615,
                    "redline":  8700,
                    "idleRpm":  1000,
                    "baseFrontGrip":  1.1,
                    "baseRearGrip":  1.11,
                    "baseTurnIn":  1.11,
                    "baseAero":  1.14,
                    "baseDriftBias":  38,
                    "baseSuspension":  66,
                    "baseBrakeBalance":  57,
                    "baseFinalDrive":  47,
                    "baseAeroDownforce":  64,
                    "drivetrain":  "AWD",
                    "induction":  "na",
                    "gearCount":  7,
                    "gearRatios":  [
                                       0,
                                       4.01,
                                       2.67,
                                       2.02,
                                       1.59,
                                       1.25,
                                       1.01,
                                       0.87
                                   ],
                    "gearSchemaVer":  2,
                    "specSchemaVer":  3,
                    "defaultColor":  "#558c03",
                    "colorName":  "커스텀 (#558C03)",
                    "style":  {
                                  "bodyLen":  4.48,
                                  "bodyWidth":  1.95,
                                  "bodyHeight":  1.14,
                                  "wingStyle":  "rally",
                                  "exhaustLayout":  "center",
                                  "blowerScoop":  false,
                                  "noseSlope":  0.5,
                                  "cabinBack":  0.04,
                                  "wheelStyle":  "petal_5",
                                  "cabinSeats":  "2",
                                  "cabinLen":  1.37,
                                  "wingScale":  0.98,
                                  "trackOffset":  0.045,
                                  "splitterScale":  1.45,
                                  "cabinHeight":  0.05,
                                  "dashToAxle":  0.12,
                                  "frontOverhang":  0.08,
                                  "hoodHeight":  0.06,
                                  "noseTaper":  1.75,
                                  "hoodCrown":  1.15,
                                  "wingPosZ":  -0.1,
                                  "wingPosY":  -0.035,
                                  "diffuserWidth":  0.85,
                                  "cabinRearLen":  -0.45,
                                  "cabinFrontAngle":  0.04,
                                  "cabinRearAngle":  -0.26,
                                  "fenderFrontWidth":  -0.005,
                                  "fenderRearWidth":  -0.055,
                                  "rearOverhang":  -0.14,
                                  "trunkHeight":  0.055,
                                  "trunkSlope":  0.115,
                                  "trunkTaper":  1.05,
                                  "diffuserColor":  "#0f0f10",
                                  "headlightTint":  "smoke",
                                  "taillightTint":  "smoke",
                                  "wheelScale":  1.07,
                                  "wheelWidthScale":  1.14,
                                  "rideHeightDelta":  0.005,
                                  "camberDeg":  0,
                                  "windowTint":  75,
                                  "diffuserScale":  1,
                                  "exhaustScale":  1.3,
                                  "exhaustLength":  -0.045,
                                  "exhaustSpacing":  0.18,
                                  "exhaustPosY":  -0.015,
                                  "caliperSize":  1.3,
                                  "lowerBodyHeight":  0.085,
                                  "diffuserHeight":  0.95,
                                  "diffuserDepth":  0.5,
                                  "cabinTumble":  0,
                                  "cabinFrontCurve":  0,
                                  "cabinRearCurve":  0.07,
                                  "cabinRoofSlope":  0.08,
                                  "exhaustColor":  "#222522",
                                  "hoodStyle":  "clean",
                                  "paintFinish":  "gloss",
                                  "rimColor":  "#262d3a",
                                  "caliperColor":  "#0c8314",
                                  "exhaustTipStyle":  "oval",
                                  "diffuserStyle":  "gt_fins",
                                  "plateStyle":  "model",
                                  "roofStyle":  "auto",
                                  "roofColor":  "#141820",
                                  "sunroof":  "none",
                                  "hoodScoop":  false
                              }
                },
    "hellcat":  {
                    "mass":  1690,
                    "baseHP":  875,
                    "baseTorqueNm":  1010,
                    "redline":  6800,
                    "idleRpm":  780,
                    "baseFrontGrip":  1.02,
                    "baseRearGrip":  1.15,
                    "baseTurnIn":  0.96,
                    "baseAero":  0.96,
                    "baseDriftBias":  40,
                    "baseSuspension":  70,
                    "baseBrakeBalance":  60,
                    "baseFinalDrive":  76,
                    "baseAeroDownforce":  46,
                    "drivetrain":  "FR",
                    "induction":  "supercharger",
                    "gearCount":  8,
                    "gearRatios":  [
                                       0,
                                       4.71,
                                       3.14,
                                       2.1,
                                       1.67,
                                       1.29,
                                       1,
                                       0.84,
                                       0.72
                                   ],
                    "gearSchemaVer":  2,
                    "specSchemaVer":  4,
                    "defaultColor":  "#000000",
                    "colorName":  "커스텀 (#000000)",
                    "style":  {
                                  "bodyLen":  4.9,
                                  "bodyWidth":  2,
                                  "bodyHeight":  1.31,
                                  "wingStyle":  "m_lip",
                                  "exhaustLayout":  "quad",
                                  "blowerScoop":  true,
                                  "noseSlope":  0.1,
                                  "cabinBack":  -0.28,
                                  "wheelStyle":  "muscle_5",
                                  "cabinSeats":  "4",
                                  "cabinLen":  1.29,
                                  "wingScale":  0.68,
                                  "wheelScale":  1.14,
                                  "wheelWidthScale":  1,
                                  "rideHeightDelta":  0.02,
                                  "camberDeg":  0,
                                  "trackOffset":  0,
                                  "windowTint":  75,
                                  "splitterScale":  1,
                                  "diffuserScale":  1,
                                  "exhaustScale":  1,
                                  "exhaustLength":  -0.02,
                                  "exhaustSpacing":  0.055,
                                  "exhaustPosY":  0,
                                  "caliperSize":  1,
                                  "cabinHeight":  0,
                                  "lowerBodyHeight":  0,
                                  "dashToAxle":  0,
                                  "frontOverhang":  0,
                                  "hoodHeight":  0,
                                  "noseTaper":  0.55,
                                  "hoodCrown":  0,
                                  "wingPosZ":  -0.07,
                                  "wingPosY":  0,
                                  "diffuserWidth":  0.85,
                                  "diffuserHeight":  1,
                                  "diffuserDepth":  1.25,
                                  "cabinRearLen":  0,
                                  "cabinFrontAngle":  -0.11,
                                  "cabinRearAngle":  -0.06,
                                  "cabinTumble":  0,
                                  "cabinFrontCurve":  0,
                                  "cabinRearCurve":  0,
                                  "cabinRoofSlope":  0,
                                  "fenderFrontWidth":  0,
                                  "fenderRearWidth":  0.015,
                                  "rearOverhang":  0,
                                  "trunkHeight":  0,
                                  "trunkSlope":  -0.065,
                                  "trunkTaper":  1,
                                  "diffuserColor":  "#060709",
                                  "exhaustColor":  "#201c09",
                                  "hoodStyle":  "blower",
                                  "paintFinish":  "metallic",
                                  "rimColor":  "#262d3a",
                                  "caliperColor":  "#ef4444",
                                  "exhaustTipStyle":  "black",
                                  "diffuserStyle":  "mesh_nismo",
                                  "plateStyle":  "model",
                                  "roofStyle":  "auto",
                                  "roofColor":  "#141820",
                                  "sunroof":  "none",
                                  "headlightTint":  "clear",
                                  "taillightTint":  "smoke",
                                  "hoodScoop":  false
                              }
                },
    "ioniq6n":  {
                    "mass":  2200,
                    "baseHP":  641,
                    "baseTorqueNm":  770,
                    "redline":  21000,
                    "idleRpm":  0,
                    "baseFrontGrip":  1.1,
                    "baseRearGrip":  1.09,
                    "baseTurnIn":  1.1,
                    "baseAero":  1.04,
                    "baseDriftBias":  44,
                    "baseSuspension":  74,
                    "baseBrakeBalance":  56,
                    "baseFinalDrive":  40,
                    "baseAeroDownforce":  58,
                    "drivetrain":  "AWD",
                    "induction":  "electric",
                    "gearCount":  1,
                    "gearRatios":  [
                                       0,
                                       2.53
                                   ],
                    "gearSchemaVer":  2,
                    "specSchemaVer":  5,
                    "defaultColor":  "#63a3d8",
                    "colorName":  "퍼포먼스 블루 펄",
                    "style":  {
                                  "bodyLen":  4.94,
                                  "bodyWidth":  1.94,
                                  "bodyHeight":  1.38,
                                  "wingStyle":  "ioniq_swan",
                                  "exhaustLayout":  "none",
                                  "blowerScoop":  false,
                                  "hoodScoop":  false,
                                  "noseSlope":  0.24,
                                  "cabinBack":  -0.1,
                                  "wheelStyle":  "multi_10",
                                  "cabinSeats":  "4",
                                  "cabinLen":  1.24,
                                  "cabinHeight":  -0.06,
                                  "cabinRearLen":  0.24,
                                  "cabinFrontAngle":  0.08,
                                  "cabinRearAngle":  0.14,
                                  "cabinTumble":  -0.05,
                                  "cabinFrontCurve":  0.12,
                                  "cabinRearCurve":  0.16,
                                  "cabinRoofSlope":  0.06,
                                  "wingScale":  1.04,
                                  "wingPosZ":  0.04,
                                  "wingPosY":  0.02,
                                  "wheelScale":  1.02,
                                  "wheelWidthScale":  1,
                                  "rideHeightDelta":  -0.015,
                                  "camberDeg":  -1.2,
                                  "trackOffset":  0.02,
                                  "windowTint":  88,
                                  "splitterScale":  1.12,
                                  "diffuserScale":  1.06,
                                  "diffuserWidth":  1.04,
                                  "diffuserHeight":  1.12,
                                  "diffuserDepth":  1.05,
                                  "exhaustScale":  0.5,
                                  "exhaustLength":  0,
                                  "exhaustSpacing":  0,
                                  "exhaustPosY":  0,
                                  "caliperSize":  1.05,
                                  "lowerBodyHeight":  -0.02,
                                  "dashToAxle":  -0.04,
                                  "frontOverhang":  -0.02,
                                  "hoodHeight":  -0.02,
                                  "noseTaper":  1.12,
                                  "hoodCrown":  1.08,
                                  "fenderFrontWidth":  0.03,
                                  "fenderRearWidth":  0.045,
                                  "rearOverhang":  0.04,
                                  "trunkHeight":  -0.02,
                                  "trunkSlope":  0.08,
                                  "trunkTaper":  1.02,
                                  "diffuserColor":  "#0a0d13",
                                  "exhaustColor":  "#0a0d13",
                                  "hoodStyle":  "clean",
                                  "paintFinish":  "metallic",
                                  "rimColor":  "#1d222b",
                                  "caliperColor":  "#e11d48",
                                  "diffuserStyle":  "gt_fins",
                                  "plateStyle":  "model",
                                  "roofStyle":  "auto",
                                  "roofColor":  "#10131a",
                                  "sunroof":  "panoramic",
                                  "headlightTint":  "clear",
                                  "taillightTint":  "ruby"
                              }
                }
};

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const SPEC_NUMERIC_KEYS = [
    'mass', 'baseHP', 'baseTorqueNm', 'redline', 'idleRpm',
    'baseFrontGrip', 'baseRearGrip', 'baseTurnIn', 'baseAero',
    'baseDriftBias', 'baseSuspension', 'baseBrakeBalance',
    'baseFinalDrive', 'baseAeroDownforce'
  ];

  const STYLE_NUM_KEYS = [
    'bodyLen', 'bodyWidth', 'bodyHeight', 'lowerBodyHeight', 'cabinHeight', 'cabinLen', 'cabinRearLen',
    'cabinFrontAngle', 'cabinRearAngle', 'cabinTumble', 'cabinFrontCurve', 'cabinRearCurve', 'cabinRoofSlope', 'cabinCPillar', 'cabinCPillarSide', 'cabinCPillarRear', 'cabinArchThick', 'noseSlope', 'cabinBack',
    'dashToAxle', 'frontOverhang', 'hoodHeight', 'noseTaper', 'hoodCrown',
    'rearOverhang', 'trunkHeight', 'trunkSlope', 'trunkTaper',
    'fenderFrontWidth', 'fenderRearWidth',
    'wingScale', 'wingPosZ', 'wingPosY', 'wheelScale', 'wheelWidthScale', 'rideHeightDelta', 'camberDeg',
    'trackOffset', 'windowTint', 'splitterScale', 'diffuserScale',
    'diffuserWidth', 'diffuserHeight', 'diffuserDepth', 'exhaustScale',
    'exhaustLength', 'exhaustSpacing', 'exhaustPosY', 'caliperSize',
    'hlWidth', 'hlHeight', 'hlThickness', 'hlPosX', 'hlPosY',
    'tlWidth', 'tlHeight', 'tlThickness', 'tlPosX', 'tlPosY'
  ];

  const STYLE_STR_KEYS = [
    'wingStyle', 'exhaustLayout', 'exhaustTipStyle', 'diffuserStyle', 'plateStyle',
    'hoodStyle', 'paintFinish', 'rimColor', 'caliperColor', 'diffuserColor', 'exhaustColor',
    'wheelStyle', 'roofStyle', 'roofColor', 'sunroof', 'headlightTint', 'taillightTint', 'cabinSeats',
    'cabinCPillarShape', 'cabinCPillarGloss'
  ];

  const INDUCTION_LABELS = { na: '자연흡기 NA', turbo: '터보 TURBO', supercharger: '슈퍼차저 SC', electric: '전기 EV' };

  function inferDefaultRimColor(id) {
    if (id === 'gt3' || id === 'rx7' || id === 'wrx') return '#d4a73c';
    if (id === 'm4' || id === 'gtr' || id === 'huracan' || id === 'hellcat' || id === 'avante_n') return '#262d3a';
    return '#dbe3ee';
  }
  function inferDefaultCaliperColor(id) {
    if (id === 'gt3' || id === 'huracan' || id === 'exige') return '#eab308';
    if (id === 'wrx') return '#84cc16';
    if (id === 'gtr') return '#f97316';
    if (id === 'm4') return '#2563eb';
    return '#ef4444';
  }
  function inferDefaultFinish(id) {
    if (id === 'hellcat') return 'matte';
    if (id === 'm4') return 'satin';
    if (id === 'gt3') return 'gloss';
    return 'metallic';
  }
  function inferDefaultWheelStyle(id) {
    if (id === 'gtr' || id === 'rx7') return 'te37_6';
    if (id === 'wrx' || id === 'mx5') return 'mesh_10';
    if (id === 's2k' || id === 'exige') return 'twin_5';
    if (id === 'gt86') return 'multi_10';
    if (id === 'huracan') return 'petal_5';
    if (id === 'hellcat') return 'muscle_5';
    return 'y_split';
  }
  function inferDefaultExhaustTipStyle(id) {
    if (id === 'gtr' || id === 'rx7' || id === 'wrx' || id === 's2k') return 'titanium';
    if (id === 'm4' || id === 'gt3' || id === 'avante_n' || id === 'gt86') return 'carbon';
    if (id === 'huracan' || id === 'exige') return 'oval';
    if (id === 'hellcat' || id === 'boss_v8') return 'black';
    return 'chrome';
  }
  function inferDefaultDiffuserStyle(id) {
    if (id === 'gtr' || id === 'm4' || id === 'avante_n' || id === 'hellcat') return 'mesh_nismo';
    if (id === 'gt3' || id === 'huracan' || id === 'exige' || id === 'rx7' || id === 'wrx') return 'gt_fins';
    return 'street';
  }
  function inferDefaultCabinSeats(id) {
    if (id === 'mx5' || id === 's2k' || id === 'rx7' || id === 'exige' || id === 'gt3' || id === 'huracan') return '2';
    return '4';
  }
  function inferDefaultDiffuserColor() {
    return '#151922';
  }
  function inferDefaultExhaustColor() {
    return '#dbe3ee';
  }

  function ensureStyleDefaults(car) {
    if (!car.style || typeof car.style !== 'object') car.style = {};
    const st = car.style;
    if (st.wingScale === undefined) st.wingScale = 1.0;
    if (st.wheelScale === undefined) st.wheelScale = 1.0;
    if (st.wheelWidthScale === undefined) st.wheelWidthScale = 1.0;
    if (st.rideHeightDelta === undefined) st.rideHeightDelta = 0.0;
    if (st.camberDeg === undefined) st.camberDeg = 0.0;
    if (st.trackOffset === undefined) st.trackOffset = 0.0;
    if (st.windowTint === undefined) st.windowTint = 75;
    if (st.splitterScale === undefined) st.splitterScale = 1.0;
    if (st.diffuserScale === undefined) st.diffuserScale = 1.0;
    if (st.exhaustScale === undefined) st.exhaustScale = 1.0;
    if (st.exhaustLength === undefined) st.exhaustLength = 0.0;
    if (st.exhaustSpacing === undefined) st.exhaustSpacing = 0.0;
    if (st.exhaustPosY === undefined) st.exhaustPosY = 0.0;
    if (st.caliperSize === undefined) st.caliperSize = 1.0;
    if (st.cabinHeight === undefined) st.cabinHeight = 0.0;
    if (st.lowerBodyHeight === undefined) st.lowerBodyHeight = 0.0;
    if (st.cabinLen === undefined) st.cabinLen = 1.0;
    if (st.dashToAxle === undefined) st.dashToAxle = 0.0;
    if (st.frontOverhang === undefined) st.frontOverhang = 0.0;
    if (st.hoodHeight === undefined) st.hoodHeight = 0.0;
    if (st.noseTaper === undefined) st.noseTaper = 1.0;
    if (st.hoodCrown === undefined) st.hoodCrown = 1.0;
    if (st.wingPosZ === undefined) st.wingPosZ = 0.0;
    if (st.wingPosY === undefined) st.wingPosY = 0.0;
    if (st.diffuserWidth === undefined) st.diffuserWidth = 1.0;
    if (st.diffuserHeight === undefined) st.diffuserHeight = 1.0;
    if (st.diffuserDepth === undefined) st.diffuserDepth = 1.0;
    if (st.cabinRearLen === undefined) st.cabinRearLen = 0.0;
    if (st.cabinFrontAngle === undefined) st.cabinFrontAngle = 0.0;
    if (st.cabinRearAngle === undefined) st.cabinRearAngle = 0.0;
    if (st.cabinTumble === undefined) st.cabinTumble = 0.0;
    if (st.cabinFrontCurve === undefined) st.cabinFrontCurve = 0.0;
    if (st.cabinRearCurve === undefined) st.cabinRearCurve = 0.0;
    if (st.cabinRoofSlope === undefined) st.cabinRoofSlope = 0.0;
    if (st.cabinCPillar === undefined) st.cabinCPillar = 1.0;
    if (st.cabinCPillarSide === undefined) st.cabinCPillarSide = st.cabinCPillar;
    if (st.cabinCPillarRear === undefined) st.cabinCPillarRear = st.cabinCPillar;
    if (st.cabinArchThick === undefined) st.cabinArchThick = 1.0;
    if (st.fenderFrontWidth === undefined) st.fenderFrontWidth = 0.0;
    if (st.fenderRearWidth === undefined) st.fenderRearWidth = 0.0;
    if (st.rearOverhang === undefined) st.rearOverhang = 0.0;
    if (st.trunkHeight === undefined) st.trunkHeight = 0.0;
    if (st.trunkSlope === undefined) st.trunkSlope = 0.0;
    if (st.trunkTaper === undefined) st.trunkTaper = 1.0;
    if (st.hlWidth === undefined) st.hlWidth = 1.0;
    if (st.hlHeight === undefined) st.hlHeight = 1.0;
    if (st.hlThickness === undefined) st.hlThickness = 1.0;
    if (st.hlPosX === undefined) st.hlPosX = 0.0;
    if (st.hlPosY === undefined) st.hlPosY = 0.0;
    if (st.tlWidth === undefined) st.tlWidth = 1.0;
    if (st.tlHeight === undefined) st.tlHeight = 1.0;
    if (st.tlThickness === undefined) st.tlThickness = 1.0;
    if (st.tlPosX === undefined) st.tlPosX = 0.0;
    if (st.tlPosY === undefined) st.tlPosY = 0.0;
    if (!st.diffuserColor) st.diffuserColor = inferDefaultDiffuserColor(car.id);
    if (!st.exhaustColor) st.exhaustColor = inferDefaultExhaustColor(car.id);
    if (!st.hoodStyle) st.hoodStyle = st.blowerScoop ? 'blower' : st.hoodScoop ? 'scoop' : 'clean';
    if (!st.paintFinish) st.paintFinish = inferDefaultFinish(car.id);
    if (!st.rimColor) st.rimColor = inferDefaultRimColor(car.id);
    if (!st.caliperColor) st.caliperColor = inferDefaultCaliperColor(car.id);
    if (!st.wingStyle) st.wingStyle = 'lip';
    if (!st.exhaustLayout) st.exhaustLayout = 'twin';
    if (!st.exhaustTipStyle) st.exhaustTipStyle = inferDefaultExhaustTipStyle(car.id);
    if (!st.diffuserStyle) st.diffuserStyle = inferDefaultDiffuserStyle(car.id);
    if (!st.plateStyle) st.plateStyle = 'model';
    if (!st.wheelStyle) st.wheelStyle = inferDefaultWheelStyle(car.id);
    if (!st.roofStyle) st.roofStyle = 'auto';
    if (!st.roofColor) st.roofColor = '#141820';
    if (!st.sunroof) st.sunroof = 'none';
    if (!st.headlightTint) st.headlightTint = 'clear';
    if (!st.taillightTint) st.taillightTint = (car.id === 'rx7' || car.id === 'hellcat') ? 'smoke' : 'ruby';
    if (!st.cabinSeats) st.cabinSeats = inferDefaultCabinSeats(car.id);
    if (!st.cabinCPillarShape) st.cabinCPillarShape = 'curved';
    if (!st.cabinCPillarGloss) st.cabinCPillarGloss = 'off';
    return st;
  }

  function captureDefaults() {
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return {};
    if (ApexGP.Cars._factoryDefaults) return ApexGP.Cars._factoryDefaults;
    const map = {};
    ApexGP.Cars.list.forEach((car) => {
      if (!Array.isArray(car.gearRatios) || car.gearRatios.length < 2 || car.gearRatios.length > 9) {
        car.gearRatios = DEFAULT_GEAR_RATIOS.slice();
      }
      car.gearCount = car.gearRatios.length - 1;
      ensureStyleDefaults(car);
      const snap = {};
      SPEC_NUMERIC_KEYS.forEach((k) => { snap[k] = car[k]; });
      snap.drivetrain = car.drivetrain;
      snap.induction = car.induction;
      snap.inductionLabel = car.inductionLabel;
      snap.transmissionLabel = car.transmissionLabel || `${car.gearCount}단`;
      snap.transmissionName = car.transmissionName || `${car.gearCount}단 변속기`;
      snap.gearCount = car.gearCount;
      snap.gearRatios = car.gearRatios.slice();
      snap.gearSchemaVer = GEAR_SCHEMA_VER;
      snap.defaultColor = car.defaultColor;
      snap.colorName = car.colorName;
      snap.style = deepClone(car.style);
      map[car.id] = snap;
    });
    ApexGP.Cars._factoryDefaults = map;
    return map;
  }

  function sanitizeGearRatios(arr, fallback) {
    const base = Array.isArray(fallback) && fallback.length >= 2 && fallback.length <= 9 ? fallback : DEFAULT_GEAR_RATIOS;
    const maxG = base.length - 1;
    if (!Array.isArray(arr) || arr.length !== base.length) return base.slice();
    const out = [0];
    for (let g = 1; g <= maxG; g++) {
      const v = Number(arr[g]);
      out.push(isFinite(v) && v > 0.35 && v < 12.0 ? +v.toFixed(2) : base[g]);
    }
    return out;
  }

  function applySpecMap(overrideMap) {
    const defaults = captureDefaults();
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return;
    const src = overrideMap && typeof overrideMap === 'object' ? overrideMap : {};
    ApexGP.Cars.list.forEach((car) => {
      const def = defaults[car.id];
      if (!def) return;
      const ov = src[car.id] || {};
      const hasV2Gear = Number(ov.gearSchemaVer) >= GEAR_SCHEMA_VER;
      const ovVer = Number(ov.specSchemaVer || 0);
      const migrateHellcatV3 = car.id === 'hellcat' && ovVer < 4;
      const migrateBalanceV5 = (car.id === 'gt3' || car.id === 'mx5' || car.id === 'exige' || car.id === 'ioniq6n') && ovVer < 5;
      const migrateBalanceV6 = (car.id === 'gt3' || car.id === 'mx5' || car.id === 'exige') && ovVer < 6;
      const migrateSpec = migrateHellcatV3 || migrateBalanceV5 || migrateBalanceV6;
      SPEC_NUMERIC_KEYS.forEach((k) => {
        if ((k === 'baseFinalDrive' && !hasV2Gear) || migrateSpec) {
          car[k] = def[k];
          return;
        }
        const v = Number(ov[k]);
        car[k] = isFinite(v) && v > 0 ? v : def[k];
      });
      car.drivetrain = ov.drivetrain && ['FR', 'MR', 'RR', 'AWD', 'FF'].includes(ov.drivetrain) ? ov.drivetrain : def.drivetrain;
      if (ov.induction && ['na', 'turbo', 'supercharger', 'electric'].includes(ov.induction)) {
        car.induction = ov.induction;
        car.inductionLabel = ov.induction === def.induction ? def.inductionLabel : INDUCTION_LABELS[ov.induction];
      } else {
        car.induction = def.induction;
        car.inductionLabel = def.inductionLabel;
      }
      car.transmissionLabel = def.transmissionLabel;
      car.transmissionName = def.transmissionName;
      car.gearRatios = (hasV2Gear && !migrateSpec) ? sanitizeGearRatios(ov.gearRatios, def.gearRatios) : def.gearRatios.slice();
      car.gearCount = car.gearRatios.length - 1;

      car.defaultColor = typeof ov.defaultColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(ov.defaultColor) ? ov.defaultColor : def.defaultColor;
      car.colorName = typeof ov.colorName === 'string' && ov.colorName.trim() ? ov.colorName : def.colorName;

      const baseSt = deepClone(def.style);
      const ovSt = ov.style && typeof ov.style === 'object' ? ov.style : {};
      STYLE_NUM_KEYS.forEach((k) => { const rawV = ovSt[k]; if (rawV !== null && rawV !== undefined && rawV !== '' && isFinite(Number(rawV))) baseSt[k] = Number(rawV); });
      STYLE_STR_KEYS.forEach((k) => { if (typeof ovSt[k] === 'string' && ovSt[k]) baseSt[k] = ovSt[k]; });
      baseSt.blowerScoop = baseSt.hoodStyle === 'blower';
      baseSt.hoodScoop = baseSt.hoodStyle === 'scoop';
      car.style = baseSt;
    });
  }

  const GIT_FILE_CAR_SPECS = deepClone(FILE_CAR_SPECS);
  let cloudCarOverrides = null;

  function mergeMaps(baseMap, liveMap) {
    const out = deepClone(baseMap || {});
    if (liveMap && typeof liveMap === 'object') {
      Object.keys(liveMap).forEach((cid) => {
        const prev = out[cid] || {};
        const next = deepClone(liveMap[cid]);
        if (!next || typeof next !== 'object') return;
        const mergedStyle = Object.assign({}, prev.style || {}, next.style || {});
        out[cid] = Object.assign({}, prev, next);
        if (Object.keys(mergedStyle).length > 0) out[cid].style = mergedStyle;
      });
    }
    return out;
  }

  function reloadCarSpecs() {
    captureDefaults();
    let liveMap = null;
    try { const raw = localStorage.getItem(LIVE_CARS_KEY); if (raw) liveMap = JSON.parse(raw); } catch (e) {}
    const officialBase = cloudCarOverrides ? mergeMaps(GIT_FILE_CAR_SPECS, cloudCarOverrides) : deepClone(GIT_FILE_CAR_SPECS);
    ApexGP.FileCarSpecs = deepClone(officialBase);
    const merged = mergeMaps(officialBase, liveMap);
    ApexGP.CarSpecConfig = merged;
    applySpecMap(merged);
    return merged;
  }

  function applyCloudCarSpecs(cloudDiff) {
    cloudCarOverrides = cloudDiff && typeof cloudDiff === 'object' ? deepClone(cloudDiff) : null;
    return reloadCarSpecs();
  }

  function getCarDefaults(carId) {
    const defs = captureDefaults();
    return defs[carId] ? deepClone(defs[carId]) : null;
  }

  function exportAllCurrentSpecs() {
    captureDefaults();
    const out = {};
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return out;
    ApexGP.Cars.list.forEach((car) => {
      ensureStyleDefaults(car);
      const entry = {};
      SPEC_NUMERIC_KEYS.forEach((k) => { entry[k] = car[k]; });
      entry.drivetrain = car.drivetrain;
      entry.induction = car.induction;
      entry.gearCount = (car.gearRatios || DEFAULT_GEAR_RATIOS).length - 1;
      entry.gearRatios = (car.gearRatios || DEFAULT_GEAR_RATIOS).slice();
      entry.gearSchemaVer = GEAR_SCHEMA_VER;
      entry.specSchemaVer = SPEC_SCHEMA_VER;
      entry.defaultColor = car.defaultColor;
      entry.colorName = car.colorName;
      entry.style = deepClone(car.style);
      out[car.id] = entry;
    });
    return out;
  }

  ApexGP.LIVE_CARS_KEY = LIVE_CARS_KEY;
  ApexGP.GEAR_SCHEMA_VER = GEAR_SCHEMA_VER;
  ApexGP.DEFAULT_GEAR_RATIOS = DEFAULT_GEAR_RATIOS.slice();
  ApexGP.GitCarSpecs = deepClone(GIT_FILE_CAR_SPECS);
  ApexGP.FileCarSpecs = deepClone(FILE_CAR_SPECS);
  ApexGP.reloadCarSpecs = reloadCarSpecs;
  ApexGP.applyCloudCarSpecs = applyCloudCarSpecs;
  ApexGP.applyCarSpecs = applySpecMap;
  ApexGP.getCarDefaults = getCarDefaults;
  ApexGP.exportAllCurrentSpecs = exportAllCurrentSpecs;

  if (ApexGP.Cars) {
    ApexGP.Cars.reloadCarSpecs = reloadCarSpecs;
    ApexGP.Cars.getDefaults = getCarDefaults;
  }

  reloadCarSpecs();
})();
