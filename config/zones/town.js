const TOWN_PROPS=[
  ['mage',MAGE_POS[0],MAGE_POS[1],MAGE_FACE,'npc'],

  townB('bHomeA',84,62), townB('bHomeB',110,62), townB('bHomeA',142,62),
  townB('bHomeB',174,62),
  townB('bHomeA',206,62), townB('bHomeB',238,62),

  townB('bHomeB',154,84), townB('bHomeA',194,84),
  townB('bBlacksmith',100,96),

  townB('bHomeB',74,92),
  townB('bWatermill',76,122,Math.PI/2),
  townB('bHomeA',74,150),

  townB('bHomeA',122,128),
  townB('bMarket',205,117),

  ['bChurch',140,164,Math.PI], ['bCastleBlue',186,158,Math.PI], ['bTavern',232,164,Math.PI],

  townB('bWindmill',246,106,-Math.PI/2),
  townB('bLumber',246,136,-Math.PI/2),
];

const TOWN_DECOR=[

  ['fenceE',232,76,0],['fenceE',232,90,0],['fenceE',236,76,0],['fenceE',236,90,0],
  ['fenceE',240,76,0],['fenceE',240,90,0],['fenceE',244,76,0],['fenceE',244,90,0],
  ['fenceE',248,76,0],['fenceE',248,90,0],['fenceE',252,76,0],['fenceE',252,90,0],
  ['fenceE',254,78,1.57],['fenceE',254,82,1.57],['fenceE',254,86,1.57],['fenceE',230,78,1.57],
  ['fenceE',230,88,1.57],['dcFlag',230.8,74.8,0],['dcFlag',230.8,91.2,0],['dcSignpost',228.1,83,-1.57],
  ['dcCampfire',242,82.5,0],['dcTent',236.5,86.4,3.49],['dcTent',248.5,86.2,2.84],['dcBedroll',235,79.6,0.5],
  ['dcBedroll',237.8,78.8,-0.2],['dcBedroll',247.5,79.2,2.9],['dcLogS',238.8,82.4,0.6],['dcLogS',245.8,82.9,2.3],
  ['dcBoxL',252,79.2,0.3],['dcBox',252.2,82.8,-0.5],['dcWood',231.8,87.2,1.1],['dcBucket',250.6,86.9,0],

  ['dcStruct',115,84,0],['dcRoof',115,84,0],['dcAnvil',114.6,84.2,0.4],['dcGrind',117.2,83.4,-0.5],
  ['dcHammer',111.4,86.4,0.8],['dcBucket',119,86.6,0],['dcWood',118.6,81,1.3],['dcStruct',129,143,3.14],
  ['dcRoof',129,143,3.14],['dcBench',129,143.1,0],['dcPlanks',124.8,144.4,0.5],['dcLog',133,140.8,1.9],
  ['dcAxe',132.6,145.4,0.9],['dcStruct',226,128,3.14],['dcCanvas',226,128,3.14],['dcBoxL',225,128.2,0.3],
  ['dcChest',227.6,128.4,-0.5],['dcBarrel',221.6,128.4,0.2],['dcCrate',230.3,127,0.8],['dcSign',229.4,131.8,3.4],

  ['dcBarrel',156.4,58.1,3.18],['dcBarrel',158.5,59.9,4.95],['dcCrate',154.7,60.6,3.03],['dcCrate',157.2,61.8,2.67],
  ['dcPlant',153.3,57.6,4.13],['dcLog',241.8,120.3,2.88],['dcWood',239.2,122.2,3.46],['dcBucket',239.2,119.4,1.88],
  ['dcAxe',237.7,120.3,2.75],['dcBarrel',254.1,120.1,1.34],['dcBarrel',254.0,117.3,2.35],['dcCrate',257.0,119.7,1.58],
  ['dcCrate',256.3,117.0,0.65],['dcPlant',255.8,122.7,2.22],['dcBarrel',186.6,71.1,2.01],['dcBarrel',184.2,69.6,3.45],
  ['dcCrate',188.0,68.5,2.12],['dcCrate',185.4,67.5,1.01],['dcPlant',189.7,71.3,2.21],['dcFlowers',161.4,71.1,0.96],
  ['dcFlowersT',163.1,68.7,1.54],['dcFlowersB',163.6,72.9,2.97],['dcPlantB',164.0,71.0,1.59],['dcStones',161.4,72.7,0.99],
  ['dcBarrel',247.7,168.2,3.18],['dcBarrel',250.3,169.1,5.06],['dcCrate',247.0,171.1,3.17],['dcCrate',249.7,171.4,2.6],
  ['dcPlant',246.1,169.2,4.1],['dcFlowers',188.4,58.1,2.71],['dcFlowersT',188.5,61.1,3.73],['dcFlowersB',185.6,57.9,4.39],
  ['dcPlantB',186.0,61.3,2.89],['dcStones',187.5,55.3,3.02],['dcBarrel',73.5,72.5,2.44],['dcBarrel',71.9,74.8,3.9],
  ['dcCrate',70.9,71.0,2.56],['dcCrate',69.9,73.6,2.18],['dcPlant',73.8,69.4,3.31],['dcFlowers',81.4,79.1,0.69],
  ['dcFlowersT',82.8,76.5,1.87],['dcFlowersB',83.7,80.7,2.48],['dcPlantB',85.1,77.5,1.35],['dcStones',80.8,82.1,1.07],
  ['dcFlowers',252.4,58.1,3.14],['dcFlowersT',254.7,59.9,4.13],['dcFlowersB',250.4,60.2,4.8],['dcPlantB',253.3,62.0,3.28],
  ['dcStones',249.6,57.0,3.52],['dcFlowers',123.4,168.4,2.95],['dcFlowersT',125.8,170.1,3.75],['dcFlowersB',121.6,170.5,5.13],
  ['dcPlantB',124.5,172.2,3.43],['dcStones',120.5,167.5,3.14],['dcLog',86.3,103.9,2.65],['dcWood',83.8,105.9,3.27],
  ['dcBucket',84.5,101.5,2.31],['dcAxe',82.2,104.0,3.17],['dcBoxL',220.7,112.8,3.32],['dcBox',223.6,113.8,2.78],
  ['dcChest',219.7,115.6,3.63],['dcSign',223.4,116.5,5.63],['dcFlowers',166.3,169.3,1.38],['dcFlowersT',164.5,167.1,2.3],
  ['dcFlowersB',166.9,168.8,3.19],['dcPlantB',166.3,165.4,1.9],['dcStones',168.8,171.1,1.35],['dcFlowers',99.5,72.5,2.61],
  ['dcFlowersT',99.1,75.4,3.68],['dcFlowersB',96.8,71.9,4.23],['dcPlantB',96.6,75.3,3.19],['dcStones',99.0,69.5,3.07],

  ['dcPine',255.7,147.4,-0.02],['dcRocksS',257.3,146.6,0.67],['dcFlowersB',253.3,149.1,1.54],['dcPineS',67.5,136,-0.28],
  ['dcHedge',70.9,136.2,-0.09],['dcFlowers',68.7,138.8,0.67],['dcPineS',67.5,58,0.36],['dcHedge',70.9,58.2,-0.35],
  ['dcFlowers',68.7,60.8,1.16],

  ['dcPine',92.0,136.0,-0.2],['dcTreeA',89.6,131.8,0.74],['dcRocksS',95.5,136.0,0.49],['dcFlowersB',88.5,136.8,2.04],
  ['dcPlantB',93.4,139.3,0.65],['dcTreeA',92.0,158.0,0.19],['dcFlowers',92.1,161.3,0.96],['dcStones',90.4,155.7,1.52],
  ['dcPine',252.0,160.0,-0.14],['dcTreeA',247.4,161.6,0.66],['dcRocksS',252.6,156.6,0.39],['dcFlowersB',252.2,163.6,1.93],
  ['dcPlantB',255.5,159.3,0.56],['dcPlant',181.8,79.6,2.2],['dcFlowers',166.4,80.2,0.5],['dcStones',166.0,76.8,0.97],['dcFlowersB',182.2,76.4,3.1],
  ['dcPineS',210.0,82.0,-0.0],['dcRocksS',211.8,79.7,1.27],['dcPlant',208.7,84.6,0.26],['dcTreeA',92.0,78.0,-0.07],
  ['dcFlowers',93.3,75.0,0.8],['dcStones',92.5,80.8,1.44],['dcPineS',116.0,150.0,-0.16],['dcRocksS',118.2,151.9,1.15],
  ['dcPlant',113.4,148.6,0.2],
];

const CASTLE_EDGE_DECOR = [

  ['dcPine', -42, 145, -0.15],
  ['dcTreeA', -29, 149, 0.35],
  ['dcRocksS', -17, 145, 0.6],
  ['dcPineS', -4, 149, -0.25],
  ['dcFlowersB', 8, 145, 1.1],
  ['dcTreeA', 20, 148, -0.4],
  ['dcRocksS', 28, 141, 0.8],

  ['dcPineS', -55, 91, -0.2],
  ['dcRocksS', -54, 104, 0.8],
  ['dcFlowersB', -54, 117, 1.1],
  ['dcTreeA', -53, 128, 0.2],

  ['dcTreeA', 31, 92, 0.25],
  ['dcRocksS', 31, 104, 0.4],
  ['dcFlowers', 31, 117, 0.9],
  ['dcPineS', 31, 128, -0.15],

  ['dcFlowers', -39, 136, 2.1],
  ['dcRocksS', -31, 140, 0.5],
  ['dcFlowersB', 17, 137, 1.4],
  ['dcRocksS', 25, 134, 1.0],
];

const MAGE_DECOR=[

  ['dcStructL',MAGE_POS[0],MAGE_POS[1]+0.5,MAGE_FACE],['dcRoofL',MAGE_POS[0],MAGE_POS[1]+0.5,MAGE_FACE],

  ['dcFlag',159.6,104.6,0.1],['dcFlag',176.6,104.4,-0.15],['dcSignpost',180.2,104.8,3.4],

  ['dcFlowers',156.2,105.6,0.9],['dcFlowersB',154.2,104.4,2.2],['dcPlantB',158.6,103.9,1.3],
  ['dcStones',153.4,107.0,0.5],['dcFlowersT',156.6,108.0,1.7],

  ['dcBarrel',154.6,117.8,0.4],['dcBarrel',157.4,119.0,2.1],['dcCrate',153.4,121.2,1.1],['dcCrate',156.6,122.2,2.6],
  ['dcPlant',152.0,117.2,4.0],['dcRocksS',150.6,119.6,1.2],
  ['dcMush',160.6,116.0,0.3],['dcMush',162.4,117.6,1.4],['dcMush',159.4,118.0,2.6],

  ['dcHedge',163.4,121.0,0.12],['dcHedge',168.8,121.9,-0.05],['dcHedge',174.2,121.0,-0.12],

  ['dcCampfire',181.4,109.4,0],['dcLogS',178.6,112.0,0.6],['dcLogS',184.2,106.8,2.3],['dcLogS',184.0,112.2,-0.5],
  ['dcBucket',187.0,108.6,0.4],['dcBox',186.2,113.6,-0.3],

  ['dcFlowers',177.0,117.2,0.7],['dcFlowersT',179.6,118.8,1.8],['dcFlowersB',175.8,119.4,2.9],['dcPlantB',182.2,118.8,0.8],
  ['dcRocksS',185.4,117.0,0.9],

  ['dcTreeA',150.0,125.0,0.5],['dcPineS',185.0,125.0,-0.1],
];

