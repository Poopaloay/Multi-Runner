import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TouchableWithoutFeedback,
  SafeAreaView,
  StatusBar,
  useWindowDimensions,
} from 'react-native';

const BASE_GROUND_HEIGHT = 116;
const BASE_RUNNER_X = 60;
const BASE_RUNNER_SCALE = 0.56;

// Forgiving jump physics & capped speed ramp
const GRAVITY = 1850;
const JUMP_VELOCITY = -760;
const START_SPEED = 305;
const MAX_SPEED = 560;
const SPEED_RAMP = 4.2;

// Power-up durations (seconds)
const DOUBLE_SCORE_DURATION = 15;
const MAGNET_DURATION = 10;
const JETPACK_DURATION = 8;

const SAVE_KEY = '@runner_save_v1';

function readWebSave() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_err) {
    return null;
  }
}

function writeWebSave(data) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (_err) {
    // ignore storage quota or privacy-mode errors
  }
}

const PIPE_THEMES = {
  default: { body: '#43A047', lip: '#2E7D32', border: '#1B5E20', stripe: '#81C784' },
  forest: { body: '#3B6E4C', lip: '#244A32', border: '#142B1C', stripe: '#8D6E63' },
  spooky: { body: '#5E35B1', lip: '#4527A0', border: '#26115C', stripe: '#FF9F1C' },
  snow: { body: '#78C2E8', lip: '#4FA3D1', border: '#256185', stripe: '#FFFFFF' },
  desert: { body: '#D49A4A', lip: '#B57A2E', border: '#6E4514', stripe: '#F4D58D' },
  cyber: { body: '#1F1147', lip: '#2C1466', border: '#00F0FF', stripe: '#FF2A85' },
  volcano: { body: '#5C221A', lip: '#3D140E', border: '#1F0805', stripe: '#FF6D00' },
  backrooms: { body: '#C4B66C', lip: '#9E904A', border: '#5E5425', stripe: '#FFFCE0' },
};

const MAPS = [
  {
    id: 'default',
    name: 'Default',
    emoji: '☀️',
    skyColor: '#67C6FF',
    sunColor: '#FFD93D',
    groundColor: '#4CAF50',
    accentColor: '#2E7D32',
    trimColor: '#81C784',
    horizonColor: '#4FA3E3',
    cloudColor: 'rgba(255, 255, 255, 0.85)',
    description: 'Sunny skies & rolling clouds',
    bgStyle: 'default',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 64 },
      { kind: 'turtle', w: 48, h: 38 },
    ],
    airborneObstacle: null,
  },
  {
    id: 'forest',
    name: 'Forest',
    emoji: '🌲',
    skyColor: '#67C6FF',
    sunColor: '#FFD93D',
    groundColor: '#3A7D44',
    accentColor: '#1E4620',
    trimColor: '#66BB6A',
    horizonColor: '#4C8C68',
    cloudColor: 'rgba(255, 255, 255, 0.78)',
    description: 'Lush green trails & jumping logs',
    bgStyle: 'forest',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 60 },
      { kind: 'pineTree', w: 44, h: 72 },
      { kind: 'deer', w: 50, h: 46 },
      { kind: 'boar', w: 48, h: 38 },
    ],
    airborneObstacle: null,
  },
  {
    id: 'spooky',
    name: 'Spooky',
    emoji: '🎃',
    skyColor: '#2B1B47',
    sunColor: '#FF9F1C',
    groundColor: '#1E1B2E',
    accentColor: '#8D3B72',
    trimColor: '#B565A7',
    horizonColor: '#3D2761',
    cloudColor: 'rgba(138, 111, 173, 0.35)',
    description: 'Haunted woods & stand-up zombies',
    bgStyle: 'spooky',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 58 },
      { kind: 'pumpkin', w: 44, h: 42 },
      { kind: 'gravestone', w: 42, h: 56 },
      { kind: 'zombie', w: 46, h: 76 },
    ],
    airborneObstacle: null,
  },
  {
    id: 'snow',
    name: 'Snow',
    emoji: '❄️',
    skyColor: '#A8D8EA',
    sunColor: '#FFF3B0',
    groundColor: '#DCEEFB',
    accentColor: '#5B92B5',
    trimColor: '#FFFFFF',
    horizonColor: '#8ABBD1',
    cloudColor: 'rgba(255, 255, 255, 0.92)',
    description: 'Icy slopes & falling snowballs',
    bgStyle: 'snow',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 58 },
      { kind: 'snowman', w: 46, h: 66 },
    ],
    airborneObstacle: { kind: 'snowball', w: 34, h: 34, yOffset: 68 },
  },
  {
    id: 'desert',
    name: 'Desert',
    emoji: '🌵',
    skyColor: '#7AD0F5',
    sunColor: '#FFB703',
    groundColor: '#E9C46A',
    accentColor: '#C87D32',
    trimColor: '#F4D58D',
    horizonColor: '#DEB35B',
    cloudColor: 'rgba(255, 244, 214, 0.7)',
    description: 'Endless dunes & ancient ruins',
    bgStyle: 'desert',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 60 },
      { kind: 'cactus', w: 42, h: 68 },
      { kind: 'scorpion', w: 48, h: 36 },
      { kind: 'camel', w: 56, h: 56 },
    ],
    airborneObstacle: null,
  },
  {
    id: 'cyber',
    name: 'Cyber',
    emoji: '🌆',
    skyColor: '#120428',
    sunColor: '#FF2A85',
    groundColor: '#1A0B2E',
    accentColor: '#00F0FF',
    trimColor: '#FF2A85',
    horizonColor: '#240A47',
    cloudColor: 'rgba(0, 240, 255, 0.22)',
    description: 'Neon city grid & synthwave skies',
    bgStyle: 'cyber',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 58 },
      { kind: 'cyberPylon', w: 34, h: 64 },
      { kind: 'cyberGate', w: 28, h: 50 },
    ],
    airborneObstacle: { kind: 'cyberDrone', w: 44, h: 30, yOffset: 76 },
  },
  {
    id: 'volcano',
    name: 'Volcano',
    emoji: '🌋',
    skyColor: '#3B1111',
    sunColor: '#FF5400',
    groundColor: '#2B2121',
    accentColor: '#FF3D00',
    trimColor: '#FF8A00',
    horizonColor: '#541B19',
    cloudColor: 'rgba(100, 80, 80, 0.4)',
    description: 'Ashy skies & glowing lava pits',
    bgStyle: 'volcano',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 60 },
      { kind: 'lavaPlume', w: 42, h: 64 },
      { kind: 'lavaRock', w: 46, h: 40 },
    ],
    airborneObstacle: { kind: 'ember', w: 34, h: 34, yOffset: 74 },
  },
  {
    id: 'backrooms',
    name: 'Backrooms',
    emoji: '🟨',
    skyColor: '#D4C77D',
    sunColor: '#FFFCE0',
    groundColor: '#B5A65B',
    accentColor: '#7A6E32',
    trimColor: '#E3D79B',
    horizonColor: '#C2B46A',
    cloudColor: 'rgba(255, 255, 255, 0.2)',
    description: 'Level 0 • Endless buzzing fluorescent halls',
    bgStyle: 'backrooms',
    groundObstacles: [
      { kind: 'pipe', w: 44, h: 58 },
      { kind: 'cabinet', w: 42, h: 64 },
      { kind: 'pillar', w: 30, h: 48 },
    ],
    airborneObstacle: { kind: 'entity', w: 36, h: 38, yOffset: 70 },
  },
];

// Custom Coin Sprite (no emoji)
const CoinIcon = ({ size = 20 }) => (
  <View
    pointerEvents="none"
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: '#FFC107',
      borderWidth: Math.max(1.5, size * 0.1),
      borderColor: '#FFF3A1',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.25,
      shadowRadius: 1.5,
    }}
  >
    <View
      style={{
        width: size * 0.28,
        height: size * 0.56,
        borderRadius: size * 0.12,
        backgroundColor: '#E68A00',
      }}
    />
  </View>
);

// Clear bubble with custom 2D Magnet, Jetpack, or 2X badge inside
const PowerUpBubble = ({ kind, size = 50 }) => {
  const ringColor =
    kind === 'double'
      ? 'rgba(125, 211, 252, 0.92)'
      : kind === 'magnet'
      ? 'rgba(248, 113, 113, 0.92)'
      : 'rgba(251, 146, 60, 0.95)';

  return (
    <View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: 'rgba(255, 255, 255, 0.22)',
        borderWidth: 2.5,
        borderColor: ringColor,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 6,
          left: 9,
          width: size * 0.34,
          height: size * 0.18,
          borderRadius: 999,
          backgroundColor: 'rgba(255, 255, 255, 0.65)',
          transform: [{ rotate: '-28deg' }],
        }}
      />

      {kind === 'double' && (
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16, letterSpacing: -0.5 }}>
          2X
        </Text>
      )}

      {kind === 'magnet' && (
        <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View
            style={{
              width: 22,
              height: 20,
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
              borderTopWidth: 6,
              borderLeftWidth: 6,
              borderRightWidth: 6,
              borderColor: '#EF4444',
            }}
          />
          <View style={{ position: 'absolute', bottom: 0, left: 1, width: 6, height: 5, backgroundColor: '#E5E7EB' }} />
          <View style={{ position: 'absolute', bottom: 0, right: 1, width: 6, height: 5, backgroundColor: '#E5E7EB' }} />
        </View>
      )}

      {kind === 'jetpack' && (
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            <View
              style={{
                width: 8,
                height: 18,
                borderRadius: 4,
                backgroundColor: '#F97316',
                borderWidth: 1.5,
                borderColor: '#FFF7ED',
              }}
            />
            <View
              style={{
                width: 8,
                height: 18,
                borderRadius: 4,
                backgroundColor: '#F97316',
                borderWidth: 1.5,
                borderColor: '#FFF7ED',
              }}
            />
          </View>
          <View
            style={{
              width: 14,
              height: 6,
              borderBottomLeftRadius: 5,
              borderBottomRightRadius: 5,
              backgroundColor: '#FDE047',
              marginTop: -1,
            }}
          />
        </View>
      )}
    </View>
  );
};

// Map-themed pipe (ground connects to bottom, top tunnels connect all the way to the top of screen)
const ThemedPipe = ({ mapId, w = 44, h = 64, direction = 'up' }) => {
  const theme = PIPE_THEMES[mapId] || PIPE_THEMES.default;
  const isDown = direction === 'down';

  return (
    <View
      style={{
        width: w,
        height: h,
        alignItems: 'center',
        justifyContent: isDown ? 'flex-start' : 'flex-end',
      }}
    >
      {isDown ? (
        <>
          <View
            style={{
              width: w - 10,
              height: Math.max(14, h - 14),
              backgroundColor: theme.body,
              borderLeftWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: theme.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 6,
                height: '88%',
                backgroundColor: theme.stripe,
                opacity: 0.75,
                borderRadius: 3,
              }}
            />
          </View>
          <View
            style={{
              width: w,
              height: 14,
              backgroundColor: theme.lip,
              borderWidth: 2.5,
              borderColor: theme.border,
              borderRadius: 4,
              marginTop: -2,
            }}
          />
        </>
      ) : (
        <>
          <View
            style={{
              width: w,
              height: 14,
              backgroundColor: theme.lip,
              borderWidth: 2.5,
              borderColor: theme.border,
              borderRadius: 4,
              zIndex: 2,
            }}
          />
          <View
            style={{
              width: w - 10,
              height: Math.max(12, h - 14),
              backgroundColor: theme.body,
              borderWidth: 2.5,
              borderColor: theme.border,
              marginTop: -2,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 6,
                height: '75%',
                backgroundColor: theme.stripe,
                opacity: 0.75,
                borderRadius: 3,
              }}
            />
          </View>
        </>
      )}
    </View>
  );
};

// 1. Main Boy
const BoyCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.afroBase}>
        <View style={styles.spongeTextureRow}>
          <View style={styles.spongeDot} />
          <View style={styles.spongeDot} />
          <View style={styles.spongeDot} />
          <View style={styles.spongeDot} />
        </View>
        <View style={[styles.spongeTextureRow, { marginTop: 4 }]}>
          <View style={styles.spongeDot} />
          <View style={styles.spongeDot} />
          <View style={styles.spongeDot} />
        </View>
      </View>
      <View style={styles.face}>
        <View style={styles.eyesRow}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>
        <View style={styles.mouth} />
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.leftArm}>
        <View style={styles.hand} />
      </View>
      <View style={styles.shirt}>
        <View style={styles.shirtStripe} />
        <View style={styles.shirtStripe} />
        <View style={styles.shirtStripe} />
      </View>
      <View style={styles.rightArm}>
        <View style={styles.hand} />
      </View>
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.pantLeg} />
      <View style={styles.pantLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.shoe}>
        <View style={styles.shoePanel} />
        <View style={styles.shoeSole} />
      </View>
      <View style={styles.shoe}>
        <View style={styles.shoePanel} />
        <View style={styles.shoeSole} />
      </View>
    </View>
  </View>
);

// 2. Tiny T-Rex
const TRexCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.dinoHeadWrap}>
      <View style={styles.dinoTopSpikes}>
        <View style={styles.dinoSpike} />
        <View style={styles.dinoSpike} />
        <View style={styles.dinoSpike} />
      </View>
      <View style={styles.dinoHead}>
        <View style={styles.dinoEyesRow}>
          <View style={styles.dinoEyeWhite}>
            <View style={styles.dinoPupil} />
          </View>
          <View style={styles.dinoEyeWhite}>
            <View style={styles.dinoPupil} />
          </View>
        </View>
        <View style={styles.dinoNostrilsRow}>
          <View style={styles.dinoNostril} />
          <View style={styles.dinoNostril} />
        </View>
        <View style={styles.dinoMouth}>
          <View style={styles.dinoTooth} />
          <View style={styles.dinoTooth} />
          <View style={styles.dinoTooth} />
        </View>
      </View>
    </View>
    <View style={styles.dinoTorsoWrap}>
      <View style={styles.dinoTail} />
      <View style={styles.dinoArmLeft} />
      <View style={styles.dinoBody}>
        <View style={styles.dinoBelly} />
      </View>
      <View style={styles.dinoArmRight} />
    </View>
    <View style={styles.dinoLegsWrap}>
      <View style={styles.dinoLeg} />
      <View style={styles.dinoLeg} />
    </View>
    <View style={styles.dinoFeetWrap}>
      <View style={styles.dinoFoot}>
        <View style={styles.dinoClaw} />
        <View style={styles.dinoClaw} />
      </View>
      <View style={styles.dinoFoot}>
        <View style={styles.dinoClaw} />
        <View style={styles.dinoClaw} />
      </View>
    </View>
  </View>
);

// 3. Ninja
const NinjaCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.ninjaHeadbandTail} />
      <View style={styles.ninjaHood}>
        <View style={styles.ninjaHeadband} />
        <View style={styles.ninjaEyeSlit}>
          <View style={styles.ninjaEye} />
          <View style={styles.ninjaEye} />
        </View>
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.ninjaArm} />
      <View style={styles.ninjaTorso}>
        <View style={styles.ninjaBelt} />
      </View>
      <View style={styles.ninjaArm} />
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.ninjaLeg} />
      <View style={styles.ninjaLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.ninjaBoot} />
      <View style={styles.ninjaBoot} />
    </View>
  </View>
);

// 4. Robot
const RobotCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.robotAntennaTip} />
      <View style={styles.robotAntennaStem} />
      <View style={styles.robotHead}>
        <View style={styles.robotVisor}>
          <View style={styles.robotEye} />
          <View style={styles.robotEye} />
        </View>
        <View style={styles.robotMouth} />
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.robotArm} />
      <View style={styles.robotTorso}>
        <View style={styles.robotCore} />
      </View>
      <View style={styles.robotArm} />
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.robotLeg} />
      <View style={styles.robotLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.robotFoot} />
      <View style={styles.robotFoot} />
    </View>
  </View>
);

// 5. Astronaut
const AstronautCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.astroHelmet}>
        <View style={styles.astroVisor}>
          <View style={styles.astroGlare} />
        </View>
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.astroArm} />
      <View style={styles.astroTorso}>
        <View style={styles.astroChestBadge} />
      </View>
      <View style={styles.astroArm} />
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.astroLeg} />
      <View style={styles.astroLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.astroBoot} />
      <View style={styles.astroBoot} />
    </View>
  </View>
);

// 6. Alien
const AlienCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.alienAntennaRow}>
        <View style={styles.alienAntennaBall} />
        <View style={styles.alienAntennaBall} />
      </View>
      <View style={styles.alienHead}>
        <View style={styles.alienEyesRow}>
          <View style={styles.alienEye} />
          <View style={styles.alienEye} />
        </View>
        <View style={styles.alienMouth} />
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.alienArm} />
      <View style={styles.alienTorso}>
        <View style={styles.alienStripe} />
      </View>
      <View style={styles.alienArm} />
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.alienLeg} />
      <View style={styles.alienLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.alienShoe} />
      <View style={styles.alienShoe} />
    </View>
  </View>
);

// 7. Ghost
const GhostCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.ghostBody}>
      <View style={styles.ghostEyesRow}>
        <View style={styles.ghostEye} />
        <View style={styles.ghostEye} />
      </View>
      <View style={styles.ghostMouth} />
      <View style={styles.ghostWaves}>
        <View style={styles.ghostWave} />
        <View style={styles.ghostWave} />
        <View style={styles.ghostWave} />
      </View>
    </View>
  </View>
);

// 8. Santa Claus
const SantaCharacter = () => (
  <View pointerEvents="none" accessible={false} style={styles.characterBox}>
    <View style={styles.headArea}>
      <View style={styles.santaPom} />
      <View style={styles.santaHat} />
      <View style={styles.santaHatTrim} />
      <View style={styles.santaFace}>
        <View style={styles.eyesRow}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>
        <View style={styles.santaBeard} />
      </View>
    </View>
    <View style={styles.torsoArea}>
      <View style={styles.santaArm} />
      <View style={styles.santaCoat}>
        <View style={styles.santaBelt}>
          <View style={styles.santaBuckle} />
        </View>
      </View>
      <View style={styles.santaArm} />
    </View>
    <View style={styles.pantsArea}>
      <View style={styles.santaLeg} />
      <View style={styles.santaLeg} />
    </View>
    <View style={styles.shoesArea}>
      <View style={styles.santaBoot} />
      <View style={styles.santaBoot} />
    </View>
  </View>
);

const CHARACTERS = [
  { id: 'boy', name: 'Runner Boy', price: 0, component: BoyCharacter },
  { id: 'trex', name: 'Tiny T-Rex', price: 150, component: TRexCharacter },
  { id: 'ninja', name: 'Ninja', price: 450, component: NinjaCharacter },
  { id: 'robot', name: 'Robot', price: 1200, component: RobotCharacter },
  { id: 'astronaut', name: 'Astronaut', price: 2500, component: AstronautCharacter },
  { id: 'alien', name: 'Alien', price: 3000, component: AlienCharacter },
  { id: 'ghost', name: 'Ghost', price: 3500, component: GhostCharacter },
  { id: 'santa', name: 'Santa Claus', price: 4000, component: SantaCharacter },
];

// Custom built obstacles (no emojis)
const ObstacleSprite = ({ obs, mapId }) => {
  switch (obs.kind) {
    case 'pipe':
      return <ThemedPipe mapId={mapId} w={obs.w} h={obs.h} direction="up" />;
    case 'topPipe':
      return <ThemedPipe mapId={mapId} w={obs.w} h={obs.h} direction="down" />;
    case 'turtle':
      return (
        <View style={{ width: obs.w, height: obs.h, justifyContent: 'flex-end' }}>
          <View style={styles.turtleHead} />
          <View style={styles.turtleShell}>
            <View style={styles.turtlePattern} />
          </View>
          <View style={styles.turtleFeetRow}>
            <View style={styles.turtleFoot} />
            <View style={styles.turtleFoot} />
          </View>
        </View>
      );
    case 'pineTree':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={[styles.treeTier, { width: 22, height: 22, marginBottom: -8 }]} />
          <View style={[styles.treeTier, { width: 34, height: 24, marginBottom: -8 }]} />
          <View style={[styles.treeTier, { width: 44, height: 26 }]} />
          <View style={styles.treeTrunk} />
        </View>
      );
    case 'deer':
      return (
        <View style={{ width: obs.w, height: obs.h, justifyContent: 'flex-end' }}>
          <View style={styles.antlerLeft} />
          <View style={styles.deerHead} />
          <View style={styles.deerBody} />
          <View style={styles.deerLegsRow}>
            <View style={styles.deerLeg} />
            <View style={styles.deerLeg} />
          </View>
        </View>
      );
    case 'boar':
      return (
        <View style={{ width: obs.w, height: obs.h, justifyContent: 'flex-end' }}>
          <View style={styles.boarTusk} />
          <View style={styles.boarBody} />
          <View style={styles.deerLegsRow}>
            <View style={styles.deerLeg} />
            <View style={styles.deerLeg} />
          </View>
        </View>
      );
    case 'pumpkin':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.pumpkinStem} />
          <View style={styles.pumpkinBody}>
            <View style={styles.pumpkinEyesRow}>
              <View style={styles.pumpkinEye} />
              <View style={styles.pumpkinEye} />
            </View>
            <View style={styles.pumpkinMouth} />
          </View>
        </View>
      );
    case 'gravestone':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.stoneTop}>
            <View style={styles.stoneCrossV} />
            <View style={styles.stoneCrossH} />
          </View>
          <View style={styles.stoneBase} />
        </View>
      );
    case 'zombie':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.zombieHead}>
            <View style={styles.zombieEyesRow}>
              <View style={styles.zombieEye} />
              <View style={styles.zombieEye} />
            </View>
          </View>
          <View style={styles.zombieTorsoRow}>
            <View style={styles.zombieArm} />
            <View style={styles.zombieShirt} />
          </View>
          <View style={styles.zombieLegsRow}>
            <View style={styles.zombieLeg} />
            <View style={styles.zombieLeg} />
          </View>
        </View>
      );
    case 'snowman':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.snowHat} />
          <View style={styles.snowHead}>
            <View style={styles.snowNose} />
          </View>
          <View style={styles.snowBody} />
        </View>
      );
    case 'snowball':
      return <View style={[styles.snowball, { width: obs.w, height: obs.h }]} />;
    case 'cactus':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.cactusArmL} />
          <View style={styles.cactusArmR} />
          <View style={styles.cactusTrunk} />
        </View>
      );
    case 'scorpion':
      return (
        <View style={{ width: obs.w, height: obs.h, justifyContent: 'flex-end' }}>
          <View style={styles.scorpionTail} />
          <View style={styles.scorpionBody} />
        </View>
      );
    case 'camel':
      return (
        <View style={{ width: obs.w, height: obs.h, justifyContent: 'flex-end' }}>
          <View style={styles.camelNeck} />
          <View style={styles.camelHump} />
          <View style={styles.camelBody} />
          <View style={styles.deerLegsRow}>
            <View style={styles.camelLeg} />
            <View style={styles.camelLeg} />
          </View>
        </View>
      );
    case 'cyberPylon':
      return (
        <View style={[styles.cyberPylon, { width: obs.w, height: obs.h }]}>
          <View style={styles.cyberStripe} />
          <View style={styles.cyberStripe} />
        </View>
      );
    case 'cyberGate':
      return (
        <View style={[styles.cyberGate, { width: obs.w, height: obs.h }]}>
          <View style={styles.cyberGateGlow} />
        </View>
      );
    case 'cyberDrone':
      return (
        <View style={[styles.cyberDrone, { width: obs.w, height: obs.h }]}>
          <View style={styles.cyberDroneEye} />
        </View>
      );
    case 'lavaPlume':
      return (
        <View style={{ width: obs.w, height: obs.h, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={styles.lavaTip} />
          <View style={styles.lavaBase} />
        </View>
      );
    case 'lavaRock':
      return (
        <View style={[styles.lavaRock, { width: obs.w, height: obs.h }]}>
          <View style={styles.lavaCrack} />
        </View>
      );
    case 'ember':
      return <View style={[styles.ember, { width: obs.w, height: obs.h }]} />;
    case 'cabinet':
      return (
        <View style={[styles.cabinet, { width: obs.w, height: obs.h }]}>
          <View style={styles.cabinetDrawer} />
          <View style={styles.cabinetDrawer} />
        </View>
      );
    case 'pillar':
      return <View style={[styles.pillar, { width: obs.w, height: obs.h }]} />;
    case 'entity':
      return (
        <View style={[styles.entityBox, { width: obs.w, height: obs.h }]}>
          <View style={styles.entityEye} />
          <View style={styles.entityEye} />
        </View>
      );
    default:
      return null;
  }
};

// Ground strip anchored strictly to the bottom with scrolling markers
const GroundStrip = ({ map, scrollOffset = 0, groundHeight, uiScale }) => {
  const isCyber = map.bgStyle === 'cyber';
  const isBackrooms = map.bgStyle === 'backrooms';
  const tileStep = 64 * uiScale;
  const shift = -(scrollOffset % tileStep);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.groundPinned,
        {
          height: groundHeight,
          backgroundColor: map.groundColor,
          borderTopColor: map.accentColor,
          borderTopWidth: Math.max(4, 6 * uiScale),
        },
      ]}
    >
      <View style={[styles.groundTrim, { height: 12 * uiScale, backgroundColor: map.trimColor }]} />

      <View
        style={[
          styles.scrollRow,
          {
            paddingTop: 22 * uiScale,
            gap: 40 * uiScale,
            transform: [{ translateX: shift }],
          },
        ]}
      >
        {[...Array(18)].map((_, i) =>
          isCyber ? (
            <View
              key={i}
              style={[
                styles.cyberTile,
                { width: 24 * uiScale, height: groundHeight * 0.55, borderColor: map.accentColor },
              ]}
            />
          ) : isBackrooms ? (
            <View
              key={i}
              style={[styles.backroomsTile, { width: 24 * uiScale, height: 14 * uiScale }]}
            />
          ) : (
            <View
              key={i}
              style={[
                styles.groundMark,
                { width: 24 * uiScale, height: 8 * uiScale, backgroundColor: map.accentColor },
              ]}
            />
          )
        )}
      </View>
    </View>
  );
};

export default function App() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const uiScale = Math.max(0.68, Math.min(1.25, screenWidth / 390));
  const groundHeight = Math.round(BASE_GROUND_HEIGHT * uiScale);
  const runnerX = Math.round(BASE_RUNNER_X * uiScale);
  const runnerScale = BASE_RUNNER_SCALE * uiScale;

  const [screen, setScreen] = useState('select'); // 'select' | 'playing' | 'gameover'
  const [mapIndex, setMapIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);

  const [unlockedChars, setUnlockedChars] = useState({ boy: true });

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [totalCoins, setTotalCoins] = useState(0);

  const [doubleLeft, setDoubleLeft] = useState(0);
  const [magnetLeft, setMagnetLeft] = useState(0);
  const [jetpackLeft, setJetpackLeft] = useState(0);

  const [playerY, setPlayerY] = useState(0);
  const [playerVy, setPlayerVy] = useState(0);
  const [obstacles, setObstacles] = useState([]);
  const [coins, setCoins] = useState([]);
  const [powerUps, setPowerUps] = useState([]);
  const [popups, setPopups] = useState([]);
  const [dustPuffs, setDustPuffs] = useState([]);
  const [runPhase, setRunPhase] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [shakeOffset, setShakeOffset] = useState({ x: 0, y: 0 });

  const saveLoadedRef = useRef(false);

  const layoutRef = useRef({
    screenWidth,
    screenHeight,
    uiScale,
    groundHeight,
    runnerX,
    runnerScale,
  });
  layoutRef.current = {
    screenWidth,
    screenHeight,
    uiScale,
    groundHeight,
    runnerX,
    runnerScale,
  };

  useEffect(() => {
    const saved = readWebSave();
    if (saved) {
      if (typeof saved.bestScore === 'number') setBestScore(saved.bestScore);
      if (typeof saved.totalCoins === 'number') setTotalCoins(saved.totalCoins);
      if (saved.unlockedChars && typeof saved.unlockedChars === 'object') {
        setUnlockedChars({ boy: true, ...saved.unlockedChars });
      }
    }
    saveLoadedRef.current = true;
  }, []);

  useEffect(() => {
    if (!saveLoadedRef.current) return;
    writeWebSave({ bestScore, totalCoins, unlockedChars });
  }, [bestScore, totalCoins, unlockedChars]);

  const currentMap = MAPS[mapIndex];
  const currentChar = CHARACTERS[charIndex];
  const CurrentCharacterComponent = currentChar.component;
  const isCharUnlocked = currentChar.price === 0 || !!unlockedChars[currentChar.id];

  // Lightweight SFX synthesizer (jump, coin, powerup poosh, buy, lose)
  const audioCtxRef = useRef(null);

  const playSfx = (type) => {
    try {
      const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'jump') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.11);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now);
        osc.stop(now + 0.14);
      } else if (type === 'coin') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1320, now + 0.055);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (type === 'powerup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(940, now + 0.16);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'buy') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.29);
      } else if (type === 'lose') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.3);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.34);
      }
    } catch (_err) {
      // Ignore audio errors on unsupported runtimes
    }
  };

  const gameRef = useRef({
    y: 0,
    vy: 0,
    jumpsLeft: 2,
    speed: START_SPEED,
    distanceScore: 0,
    bonusScore: 0,
    runCoins: 0,
    doubleTimer: 0,
    magnetTimer: 0,
    jetpackTimer: 0,
    jetpackCoinTimer: 0,
    landingGraceTimer: 0,
    spawnTimer: 0.35,
    nextSpawnIn: 1.35,
    beatIndex: 0,
    otherIndex: 0,
    powerUpBeat: 0,
    obstacles: [],
    coins: [],
    powerUps: [],
    popups: [],
    dustPuffs: [],
    nextId: 1,
    phase: 0,
    scroll: 0,
    active: false,
  });

  const addDust = (yPos, count = 3, color = 'rgba(255,255,255,0.65)') => {
    const g = gameRef.current;
    const s = layoutRef.current.uiScale;
    const rx = layoutRef.current.runnerX;
    for (let i = 0; i < count; i++) {
      g.dustPuffs.push({
        id: g.nextId++,
        x: rx + 10 * s + (Math.random() - 0.5) * 26 * s,
        y: -yPos + Math.random() * 14 * s,
        vx: (-110 - Math.random() * 120) * s,
        vy: (20 + Math.random() * 65) * s,
        life: 0.32,
        size: (7 + Math.random() * 7) * s,
        color,
      });
    }
  };

  const addPopup = (x, y, label, color = '#FFF59D') => {
    const g = gameRef.current;
    g.popups.push({
      id: g.nextId++,
      x,
      y,
      label,
      color,
      life: 0.72,
    });
  };

  const startRun = () => {
    if (!isCharUnlocked) return;
    gameRef.current = {
      y: 0,
      vy: 0,
      jumpsLeft: 2,
      speed: START_SPEED,
      distanceScore: 0,
      bonusScore: 0,
      runCoins: 0,
      doubleTimer: 0,
      magnetTimer: 0,
      jetpackTimer: 0,
      jetpackCoinTimer: 0,
      landingGraceTimer: 0,
      spawnTimer: 0.35,
      nextSpawnIn: 1.35,
      beatIndex: 0,
      otherIndex: 0,
      powerUpBeat: 0,
      obstacles: [],
      coins: [],
      powerUps: [],
      popups: [],
      dustPuffs: [],
      nextId: 1,
      phase: 0,
      scroll: 0,
      active: true,
    };
    setPlayerY(0);
    setPlayerVy(0);
    setObstacles([]);
    setCoins([]);
    setPowerUps([]);
    setPopups([]);
    setDustPuffs([]);
    setDoubleLeft(0);
    setMagnetLeft(0);
    setJetpackLeft(0);
    setScore(0);
    setRunCoins(0);
    setRunPhase(0);
    setScrollOffset(0);
    setShakeOffset({ x: 0, y: 0 });
    setScreen('playing');
  };

  const handleBuyCharacter = () => {
    if (isCharUnlocked || totalCoins < currentChar.price) return;
    setTotalCoins((prev) => prev - currentChar.price);
    setUnlockedChars((prev) => ({ ...prev, [currentChar.id]: true }));
    playSfx('buy');
  };

  const handleJump = () => {
    if (screen !== 'playing') return;
    const g = gameRef.current;
    if (g.jetpackTimer > 0) return;
    if (g.jumpsLeft > 0) {
      g.vy = JUMP_VELOCITY;
      g.jumpsLeft -= 1;
      addDust(g.y, g.jumpsLeft === 1 ? 3 : 5);
      playSfx('jump');
    }
  };

  useEffect(() => {
    if (screen !== 'playing') return;

    let lastTime = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const g = gameRef.current;
      if (!g.active) return;

      const { screenWidth: vw, screenHeight: vh, uiScale: s, groundHeight: gh, runnerX: rx } =
        layoutRef.current;
      const playableHeight = Math.max(220, vh - gh);

      const wasJetpack = g.jetpackTimer > 0;
      if (g.doubleTimer > 0) g.doubleTimer = Math.max(0, g.doubleTimer - dt);
      if (g.magnetTimer > 0) g.magnetTimer = Math.max(0, g.magnetTimer - dt);
      if (g.jetpackTimer > 0) g.jetpackTimer = Math.max(0, g.jetpackTimer - dt);
      if (g.landingGraceTimer > 0) g.landingGraceTimer = Math.max(0, g.landingGraceTimer - dt);

      const isJetpack = g.jetpackTimer > 0;
      const isDouble = g.doubleTimer > 0;
      const isMagnet = g.magnetTimer > 0;

      // When jetpack finishes, remove remaining jetpack coins, clear obstacles, and resume normal flow
      if (wasJetpack && !isJetpack) {
        g.coins = g.coins.filter((c) => !c.jetpackCoin);
        g.obstacles = [];
        g.jetpackCoinTimer = 0;
        g.landingGraceTimer = 1.65;
        g.spawnTimer = 0;
        g.nextSpawnIn = 1.65;
      }

      const activeSpeed = (isJetpack ? Math.min(MAX_SPEED + 150, g.speed * 1.38) : g.speed) * s;
      g.speed = Math.min(MAX_SPEED, g.speed + SPEED_RAMP * dt);

      const scoreMult = isDouble ? 2 : 1;
      const jetpackBonus = isJetpack ? dt * 28 : 0;
      g.distanceScore += dt * 17 * scoreMult + jetpackBonus;
      g.phase += dt * 16;
      g.scroll += activeSpeed * dt;

      const wasAirborne = g.y < 0;
      if (isJetpack) {
        const targetY = -Math.min(260 * s, playableHeight * 0.48);
        g.y += (targetY - g.y) * Math.min(1, dt * 7.5);
        g.vy = 0;
        g.jumpsLeft = 2;
        if (Math.random() < 0.7) {
          addDust(g.y - 26 * s, 1, 'rgba(251, 146, 60, 0.85)');
        }

        // Straight-line coin stream directly in front of the jetpack runner
        g.jetpackCoinTimer += dt;
        if (g.jetpackCoinTimer >= 0.24 && g.jetpackTimer > 0.35) {
          g.jetpackCoinTimer = 0;
          const coinR = 14 * s;
          const laneY = Math.max(24 * s, Math.min(playableHeight - coinR * 2 - 16 * s, -g.y + 20 * s));
          g.coins.push({
            id: g.nextId++,
            x: vw + 24 * s,
            y: laneY,
            r: coinR,
            collected: false,
            jetpackCoin: true,
          });
        }
      } else {
        g.vy += GRAVITY * s * dt;
        g.y += g.vy * dt;
        if (g.y >= 0) {
          if (wasAirborne) addDust(0, 3);
          g.y = 0;
          g.vy = 0;
          g.jumpsLeft = 2;
        }
      }

      // Skill-based pattern director: even mix of map obstacles + slightly more pipes
      g.spawnTimer += dt;
      if (!isJetpack && g.landingGraceTimer <= 0 && g.spawnTimer >= g.nextSpawnIn) {
        g.spawnTimer = 0;
        const nonPipePool = currentMap.groundObstacles.filter((o) => o.kind !== 'pipe');
        const fallbackPool = nonPipePool.length > 0 ? nonPipePool : currentMap.groundObstacles;
        const otherTemplate = fallbackPool[g.otherIndex % fallbackPool.length];
        g.otherIndex += 1;

        const spawnX = vw + 32 * s;
        const progress = (g.speed - START_SPEED) / (MAX_SPEED - START_SPEED);

        const beat = g.beatIndex % 5;
        g.beatIndex += 1;

        const coinR = 14 * s;
        const bubbleR = 25 * s;
        let bubbleX = spawnX + 8 * s;
        let bubbleY = 128 * s;

        if (beat === 3) {
          const bottomH = 60 * s;
          const gapH = Math.min(205 * s, playableHeight * 0.42);
          const topY = bottomH + gapH;
          const topPipeH = Math.max(40 * s, playableHeight - topY);
          const pipeW = 46 * s;
          g.obstacles.push(
            {
              id: g.nextId++,
              x: spawnX,
              w: pipeW,
              h: bottomH,
              kind: 'pipe',
              airborne: false,
              yOffset: 0,
              passed: false,
            },
            {
              id: g.nextId++,
              x: spawnX,
              w: pipeW,
              h: topPipeH,
              kind: 'topPipe',
              airborne: true,
              yOffset: topY,
              passed: false,
            }
          );
          g.coins.push(
            { id: g.nextId++, x: spawnX - 26 * s, y: bottomH + 34 * s, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 8 * s, y: bottomH + 74 * s, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 42 * s, y: bottomH + 112 * s, r: coinR, collected: false }
          );
          bubbleX = spawnX + 8 * s;
          bubbleY = bottomH + 104 * s;
          g.nextSpawnIn = 1.58;
        } else if (beat === 4) {
          const clearance = 114 * s;
          const topPipeH = Math.max(40 * s, playableHeight - clearance);
          const pipeW = 46 * s;
          g.obstacles.push({
            id: g.nextId++,
            x: spawnX,
            w: pipeW,
            h: topPipeH,
            kind: 'topPipe',
            airborne: true,
            yOffset: clearance,
            passed: false,
          });
          g.coins.push(
            { id: g.nextId++, x: spawnX - 10 * s, y: 12 * s, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 34 * s, y: 12 * s, r: coinR, collected: false }
          );
          if (currentMap.airborneObstacle && progress > 0.25) {
            const air = currentMap.airborneObstacle;
            g.obstacles.push({
              id: g.nextId++,
              x: spawnX + 330 * s,
              w: air.w * s,
              h: air.h * s,
              kind: air.kind,
              airborne: true,
              yOffset: air.yOffset * s,
              passed: false,
            });
          }
          bubbleX = spawnX + 12 * s;
          bubbleY = 18 * s;
          g.nextSpawnIn = 1.46;
        } else if (beat === 1) {
          const obsW = otherTemplate.w * s;
          const obsH = otherTemplate.h * s;
          g.obstacles.push({
            id: g.nextId++,
            x: spawnX,
            w: obsW,
            h: obsH,
            kind: otherTemplate.kind,
            airborne: false,
            yOffset: 0,
            passed: false,
          });
          const arcStart = obsH + 24 * s;
          g.coins.push(
            { id: g.nextId++, x: spawnX - 28 * s, y: arcStart, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 10 * s, y: arcStart + 26 * s, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 54 * s, y: arcStart + 44 * s, r: coinR, collected: false }
          );
          bubbleX = spawnX + 10 * s;
          bubbleY = arcStart + 54 * s;
          g.nextSpawnIn = 1.42;
        } else {
          const pipeH = (beat === 0 ? 64 : 58) * s;
          const pipeW = 44 * s;
          g.obstacles.push({
            id: g.nextId++,
            x: spawnX,
            w: pipeW,
            h: pipeH,
            kind: 'pipe',
            airborne: false,
            yOffset: 0,
            passed: false,
          });
          const arcStart = pipeH + 24 * s;
          g.coins.push(
            { id: g.nextId++, x: spawnX - 28 * s, y: arcStart, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 10 * s, y: arcStart + 26 * s, r: coinR, collected: false },
            { id: g.nextId++, x: spawnX + 54 * s, y: arcStart + 44 * s, r: coinR, collected: false }
          );
          bubbleX = spawnX + 10 * s;
          bubbleY = arcStart + 54 * s;
          const minGap = 1.35 - progress * 0.24;
          g.nextSpawnIn = minGap + Math.random() * 0.22;
        }

        if (g.powerUpBeat % 4 === 2) {
          const kinds = ['double', 'magnet', 'jetpack'];
          const kind = kinds[Math.floor(g.powerUpBeat / 4) % kinds.length];
          const clampedBubbleY = Math.min(playableHeight - bubbleR * 2 - 12 * s, bubbleY);
          g.powerUps.push({
            id: g.nextId++,
            kind,
            x: bubbleX,
            y: clampedBubbleY,
            r: bubbleR,
          });
        }
        g.powerUpBeat += 1;
      }

      const playerLeft = rx + 12 * s;
      const playerRight = rx + 42 * s;
      const playerBottom = -g.y + 4 * s;
      const playerTop = -g.y + 72 * s;
      const runnerCenterX = (playerLeft + playerRight) / 2;
      const runnerCenterY = (playerBottom + playerTop) / 2;

      let hit = false;
      const nextObs = [];

      for (const obs of g.obstacles) {
        const obsSpeed = obs.kind === 'topPipe' ? activeSpeed : obs.airborne ? activeSpeed * 1.12 : activeSpeed;
        const nextX = obs.x - obsSpeed * dt;

        if (isJetpack && nextX < rx + 190 * s) {
          addDust(obs.yOffset + obs.h * 0.5, 4, 'rgba(255, 224, 102, 0.9)');
          g.bonusScore += 15 * scoreMult;
          continue;
        }

        if (!obs.passed && nextX + obs.w < rx) {
          obs.passed = true;
          g.bonusScore += 5 * scoreMult;
        }

        const obsLeft = nextX + 8 * s;
        const obsRight = nextX + obs.w - 8 * s;
        const obsBottom = obs.yOffset;
        const obsTop = obs.yOffset + obs.h - 8 * s;

        if (playerRight > obsLeft && playerLeft < obsRight && playerTop > obsBottom && playerBottom < obsTop) {
          hit = true;
        }

        if (nextX > -120 * s) {
          nextObs.push({ ...obs, x: nextX });
        }
      }

      const nextPowerUps = [];
      for (const pu of g.powerUps) {
        const nextX = pu.x - activeSpeed * dt;
        const puCenterX = nextX + pu.r;
        const puCenterY = pu.y + pu.r;
        const dist = Math.hypot(puCenterX - runnerCenterX, puCenterY - runnerCenterY);

        if (dist < 58 * s) {
          playSfx('powerup');
          if (pu.kind === 'double') {
            g.doubleTimer = DOUBLE_SCORE_DURATION;
            addPopup(nextX, pu.y + 28 * s, '2X!', '#7DD3FC');
          } else if (pu.kind === 'magnet') {
            g.magnetTimer = MAGNET_DURATION;
            addPopup(nextX, pu.y + 28 * s, 'MAGNET!', '#FCA5A5');
          } else if (pu.kind === 'jetpack') {
            g.jetpackTimer = JETPACK_DURATION;
            g.jetpackCoinTimer = 0.24;
            g.obstacles = [];
            addPopup(nextX, pu.y + 28 * s, 'JETPACK!', '#FDBA74');
          }
          continue;
        }

        if (nextX > -90 * s) {
          nextPowerUps.push({ ...pu, x: nextX });
        }
      }

      const nextCoins = [];
      for (const coin of g.coins) {
        if (coin.jetpackCoin && !isJetpack) continue;

        let nextX = coin.x - activeSpeed * dt;
        let nextY = coin.y;

        if (isMagnet) {
          const dx = runnerCenterX - (nextX + coin.r);
          const dy = runnerCenterY - (nextY + coin.r);
          const pullDist = Math.hypot(dx, dy);
          if (pullDist < 360 * s && pullDist > 1) {
            const pullSpeed = 540 * s * dt;
            nextX += (dx / pullDist) * pullSpeed;
            nextY += (dy / pullDist) * pullSpeed;
          }
        }

        const coinCenterX = nextX + coin.r;
        const coinCenterY = nextY + coin.r;
        const dist = Math.hypot(coinCenterX - runnerCenterX, coinCenterY - runnerCenterY);

        if (!coin.collected && dist < 52 * s) {
          coin.collected = true;
          g.runCoins += 1;
          g.bonusScore += 10 * scoreMult;
          addPopup(nextX, nextY + 20 * s, isDouble ? '+20' : '+10', isDouble ? '#7DD3FC' : '#FFF59D');
          playSfx('coin');
          continue;
        }

        if (nextX > -70 * s) {
          nextCoins.push({ ...coin, x: nextX, y: nextY });
        }
      }

      g.dustPuffs = g.dustPuffs
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      g.popups = g.popups
        .map((p) => ({
          ...p,
          y: p.y + 42 * s * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      g.obstacles = nextObs;
      g.powerUps = nextPowerUps;
      g.coins = nextCoins;

      const totalScore = Math.floor(g.distanceScore + g.bonusScore);
      setPlayerY(g.y);
      setPlayerVy(g.vy);
      setObstacles(g.obstacles);
      setPowerUps(g.powerUps);
      setCoins(g.coins);
      setPopups(g.popups);
      setDustPuffs(g.dustPuffs);
      setRunPhase(g.phase);
      setScrollOffset(g.scroll);
      setDoubleLeft(Math.ceil(g.doubleTimer));
      setMagnetLeft(Math.ceil(g.magnetTimer));
      setJetpackLeft(Math.ceil(g.jetpackTimer));
      setScore(totalScore);
      setRunCoins(g.runCoins);

      if (hit) {
        g.active = false;
        playSfx('lose');
        setBestScore((prev) => Math.max(prev, totalScore));
        setTotalCoins((prev) => prev + g.runCoins);
        setShakeOffset({ x: 8 * s, y: -6 * s });
        setTimeout(() => setShakeOffset({ x: -7 * s, y: 5 * s }), 50);
        setTimeout(() => setShakeOffset({ x: 5 * s, y: -3 * s }), 100);
        setTimeout(() => setShakeOffset({ x: 0, y: 0 }), 160);
        setScreen('gameover');
      }
    }, 16);

    return () => clearInterval(interval);
  }, [screen, currentMap]);

  const handlePrevMap = () => setMapIndex((prev) => (prev === 0 ? MAPS.length - 1 : prev - 1));
  const handleNextMap = () => setMapIndex((prev) => (prev === MAPS.length - 1 ? 0 : prev + 1));
  const handlePrevChar = () => setCharIndex((prev) => (prev === 0 ? CHARACTERS.length - 1 : prev - 1));
  const handleNextChar = () => setCharIndex((prev) => (prev === CHARACTERS.length - 1 ? 0 : prev + 1));

  const renderCleanSky = () => {
    const horizonShift = -((scrollOffset * 0.16) % (120 * uiScale));

    if (currentMap.bgStyle === 'backrooms') {
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View
            style={[
              styles.backroomsCeiling,
              { height: Math.round(95 * uiScale), borderBottomWidth: Math.max(2, 3 * uiScale) },
            ]}
          >
            <View style={[styles.fluorescentLight, { width: 90 * uiScale, height: 16 * uiScale }]} />
            <View style={[styles.fluorescentLight, { width: 90 * uiScale, height: 16 * uiScale }]} />
          </View>
          <View style={styles.wallpaperContainer}>
            {[...Array(Math.max(8, Math.ceil(screenWidth / 64)))].map((_, i) => (
              <View key={i} style={[styles.wallpaperStripe, { width: 18 * uiScale }]} />
            ))}
          </View>
        </View>
      );
    }

    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[
            styles.sun,
            {
              top: 50 * uiScale,
              right: 35 * uiScale,
              width: 85 * uiScale,
              height: 85 * uiScale,
              borderRadius: (85 * uiScale) / 2,
              backgroundColor: currentMap.sunColor,
              shadowColor: currentMap.sunColor,
            },
          ]}
        />
        <View
          style={[
            styles.cloud,
            {
              top: 105 * uiScale,
              left: -20 * uiScale,
              width: 150 * uiScale,
              height: 45 * uiScale,
              backgroundColor: currentMap.cloudColor,
            },
          ]}
        />
        <View
          style={[
            styles.cloud,
            {
              top: 175 * uiScale,
              right: -10 * uiScale,
              width: 120 * uiScale,
              height: 45 * uiScale,
              backgroundColor: currentMap.cloudColor,
            },
          ]}
        />

        <View
          style={[
            styles.horizonRow,
            {
              bottom: groundHeight - 6 * uiScale,
              gap: 26 * uiScale,
              transform: [{ translateX: horizonShift }],
            },
          ]}
        >
          {[...Array(Math.max(8, Math.ceil(screenWidth / 110) + 4))].map((_, i) => (
            <View
              key={i}
              style={[
                styles.horizonHill,
                {
                  width: 110 * uiScale,
                  backgroundColor: currentMap.horizonColor,
                  height: (i % 2 === 0 ? 52 : 76) * uiScale,
                },
              ]}
            />
          ))}
        </View>
      </View>
    );
  };

  if (screen === 'playing' || screen === 'gameover') {
    const isAirborne = playerY < 0;
    const isDoubleActive = doubleLeft > 0;
    const isMagnetActive = magnetLeft > 0;
    const isJetpackActive = jetpackLeft > 0;

    const bobY = !isAirborne ? Math.sin(runPhase) * 3 * uiScale : 0;
    const tiltDeg =
      screen === 'gameover'
        ? -22
        : isJetpackActive
        ? -18
        : isAirborne
        ? Math.max(-14, Math.min(14, playerVy * 0.018))
        : Math.sin(runPhase) * 3.5;
    const shadowScale = Math.max(0.45, 1 + playerY / (240 * uiScale));

    return (
      <TouchableWithoutFeedback onPress={handleJump}>
        <View
          style={[
            styles.gameScreen,
            {
              width: screenWidth,
              height: screenHeight,
              backgroundColor: currentMap.skyColor,
              transform: [{ translateX: shakeOffset.x }, { translateY: shakeOffset.y }],
            },
          ]}
        >
          <StatusBar barStyle="dark-content" />
          {renderCleanSky()}

          <SafeAreaView style={[styles.gameHudWrap, { top: 14 * uiScale }]} pointerEvents="none">
            <View style={[styles.hudTopRow, { gap: 10 * uiScale, marginTop: 8 * uiScale }]}>
              <View
                style={[
                  styles.scoreBadge,
                  { paddingHorizontal: 15 * uiScale, paddingVertical: 7 * uiScale },
                  isDoubleActive && styles.scoreBadgeDouble,
                ]}
              >
                <Text
                  style={[
                    styles.scoreLabel,
                    { fontSize: 10 * uiScale },
                    isDoubleActive && styles.scoreLabelDouble,
                  ]}
                >
                  {isDoubleActive ? '2X SCORE' : 'SCORE'}
                </Text>
                <Text
                  style={[
                    styles.scoreValue,
                    { fontSize: 23 * uiScale },
                    isDoubleActive && styles.scoreValueDouble,
                  ]}
                >
                  {score}
                </Text>
              </View>
              <View
                style={[
                  styles.scoreBadge,
                  { paddingHorizontal: 15 * uiScale, paddingVertical: 7 * uiScale },
                ]}
              >
                <Text style={[styles.scoreLabel, { fontSize: 10 * uiScale }]}>BEST</Text>
                <Text style={[styles.scoreValue, { fontSize: 23 * uiScale }]}>
                  {Math.max(bestScore, score)}
                </Text>
              </View>
              <View
                style={[
                  styles.coinHudBadge,
                  { paddingHorizontal: 12 * uiScale, paddingVertical: 9 * uiScale },
                ]}
              >
                <CoinIcon size={20 * uiScale} />
                <Text style={[styles.coinHudValue, { fontSize: 20 * uiScale }]}>{runCoins}</Text>
              </View>
            </View>

            {(isDoubleActive || isMagnetActive || isJetpackActive) && (
              <View style={[styles.activePowerRow, { gap: 8 * uiScale, marginTop: 8 * uiScale }]}>
                {isDoubleActive && (
                  <Text style={[styles.powerChipBlue, { fontSize: 11 * uiScale }]}>
                    2X {doubleLeft}s
                  </Text>
                )}
                {isMagnetActive && (
                  <Text style={[styles.powerChipRed, { fontSize: 11 * uiScale }]}>
                    MAGNET {magnetLeft}s
                  </Text>
                )}
                {isJetpackActive && (
                  <Text style={[styles.powerChipOrange, { fontSize: 11 * uiScale }]}>
                    JETPACK {jetpackLeft}s
                  </Text>
                )}
              </View>
            )}

            {screen === 'playing' && (
              <Text style={[styles.jumpHint, { marginTop: 10 * uiScale, fontSize: 12 * uiScale }]}>
                {isJetpackActive ? 'JETPACK BOOST!' : 'TAP TO JUMP (2X)'}
              </Text>
            )}
          </SafeAreaView>

          {dustPuffs.map((p) => (
            <View
              key={p.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: p.x,
                bottom: groundHeight + p.y,
                width: p.size,
                height: p.size,
                borderRadius: p.size / 2,
                backgroundColor: p.color || 'rgba(255,255,255,0.65)',
                opacity: Math.max(0, p.life / 0.32),
                zIndex: 24,
              }}
            />
          ))}

          {popups.map((p) => (
            <Text
              key={p.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: p.x,
                bottom: groundHeight + p.y,
                fontSize: 15 * uiScale,
                fontWeight: '900',
                color: p.color || '#FFF59D',
                opacity: Math.max(0, p.life / 0.72),
                zIndex: 36,
              }}
            >
              {p.label}
            </Text>
          ))}

          <View
            pointerEvents="none"
            style={[
              styles.groundShadow,
              {
                left: runnerX + 10 * uiScale,
                bottom: groundHeight - 5 * uiScale,
                width: 46 * uiScale * shadowScale,
                opacity: 0.35 * shadowScale,
              },
            ]}
          />

          <View
            pointerEvents="none"
            style={[
              styles.runnerWrap,
              {
                left: runnerX,
                bottom: groundHeight - playerY + bobY,
                transform: [{ scale: runnerScale }, { rotate: `${tiltDeg}deg` }],
              },
            ]}
          >
            <CurrentCharacterComponent />
          </View>

          {powerUps.map((pu) => (
            <View
              key={pu.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: pu.x,
                bottom: groundHeight + pu.y,
                zIndex: 29,
              }}
            >
              <PowerUpBubble kind={pu.kind} size={pu.r * 2} />
            </View>
          ))}

          {coins.map((coin) => (
            <View
              key={coin.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: coin.x,
                bottom: groundHeight + coin.y,
                zIndex: 28,
              }}
            >
              <CoinIcon size={coin.r * 2} />
            </View>
          ))}

          {obstacles.map((obs) => (
            <React.Fragment key={obs.id}>
              {!obs.airborne && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.groundShadow,
                    {
                      left: obs.x + 2 * uiScale,
                      bottom: groundHeight - 5 * uiScale,
                      width: Math.max(8, obs.w - 4 * uiScale),
                      opacity: 0.32,
                    },
                  ]}
                />
              )}
              <View
                pointerEvents="none"
                style={[
                  styles.obstacleWrap,
                  {
                    left: obs.x,
                    bottom: groundHeight + obs.yOffset - 2 * uiScale,
                  },
                ]}
              >
                <ObstacleSprite obs={obs} mapId={currentMap.id} />
              </View>
            </React.Fragment>
          ))}

          <GroundStrip
            map={currentMap}
            scrollOffset={scrollOffset}
            groundHeight={groundHeight}
            uiScale={uiScale}
          />

          {screen === 'gameover' && (
            <View style={[styles.gameOverOverlay, { paddingHorizontal: 24 * uiScale }]}>
              <Text style={[styles.gameOverTitle, { fontSize: 38 * uiScale }]}>WIPEOUT!</Text>
              <Text style={[styles.gameOverScore, { fontSize: 22 * uiScale }]}>Score: {score}</Text>
              <View style={styles.gameOverCoinRow}>
                <CoinIcon size={24 * uiScale} />
                <Text style={[styles.gameOverCoinText, { fontSize: 18 * uiScale }]}>
                  {runCoins} collected
                </Text>
              </View>
              <View style={[styles.gameOverBtns, { gap: 14 * uiScale }]}>
                <TouchableOpacity
                  onPress={startRun}
                  style={[
                    styles.retryBtn,
                    {
                      paddingHorizontal: 28 * uiScale,
                      paddingVertical: 14 * uiScale,
                      backgroundColor: currentMap.accentColor,
                    },
                  ]}
                >
                  <Text style={[styles.retryBtnText, { fontSize: 16 * uiScale }]}>TRY AGAIN</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setScreen('select')}
                  style={[
                    styles.backBtn,
                    { paddingHorizontal: 22 * uiScale, paddingVertical: 14 * uiScale },
                  ]}
                >
                  <Text style={[styles.backBtnText, { fontSize: 16 * uiScale }]}>LEAVE</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </TouchableWithoutFeedback>
    );
  }

  const canAfford = totalCoins >= currentChar.price;
  const selectorMaxWidth = Math.min(340, screenWidth - 36);
  const charGap = Math.max(12, Math.min(28, (screenWidth - 230) / 2));

  return (
    <View
      style={[
        styles.gameScreen,
        { width: screenWidth, height: screenHeight, backgroundColor: currentMap.skyColor },
      ]}
    >
      <StatusBar barStyle="dark-content" />
      {renderCleanSky()}

      <SafeAreaView style={[styles.safeArea, { paddingBottom: groundHeight }]}>
        <View style={[styles.topUtilityRow, { paddingHorizontal: 18 * uiScale }]}>
          <View style={styles.bankPill}>
            <CoinIcon size={17 * uiScale} />
            <Text style={[styles.bankText, { fontSize: 14 * uiScale }]}>{totalCoins}</Text>
          </View>
        </View>

        <View style={[styles.highScoreCenterWrap, { marginTop: 14 * uiScale }]}>
          <Text style={[styles.highScoreCenterText, { fontSize: 20 * uiScale }]}>
            High Score: {bestScore}
          </Text>
        </View>

        <View style={[styles.mapSelectorWrapper, { marginTop: 22 * uiScale }]}>
          <Text style={[styles.selectorLabel, { fontSize: 12 * uiScale }]}>SELECT MAP</Text>
          <View style={[styles.mapSelector, { maxWidth: selectorMaxWidth }]}>
            <TouchableOpacity
              onPress={handlePrevMap}
              style={[styles.arrowBtn, { width: 44 * uiScale, height: 44 * uiScale }]}
            >
              <Text style={[styles.arrowText, { fontSize: 18 * uiScale }]}>◀</Text>
            </TouchableOpacity>
            <View style={styles.mapTitleBox}>
              <Text style={[styles.mapEmoji, { fontSize: 22 * uiScale }]}>{currentMap.emoji}</Text>
              <Text style={[styles.mapName, { fontSize: 20 * uiScale }]}>{currentMap.name}</Text>
            </View>
            <TouchableOpacity
              onPress={handleNextMap}
              style={[styles.arrowBtn, { width: 44 * uiScale, height: 44 * uiScale }]}
            >
              <Text style={[styles.arrowText, { fontSize: 18 * uiScale }]}>▶</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.mapDesc, { fontSize: 13 * uiScale }]}>
            {currentMap.description}
          </Text>
        </View>

        <View style={[styles.centerStage, { paddingTop: Math.max(24, 68 * uiScale) }]}>
          <Text style={[styles.charNameText, { fontSize: 20 * uiScale }]}>
            {currentChar.name}
            {!isCharUnlocked ? ' • LOCKED' : ''}
          </Text>
          <View style={[styles.characterSelectorRow, { gap: charGap }]}>
            <TouchableOpacity
              onPress={handlePrevChar}
              style={[styles.charArrowBtn, { width: 48 * uiScale, height: 48 * uiScale }]}
            >
              <Text style={[styles.arrowText, { fontSize: 18 * uiScale }]}>◀</Text>
            </TouchableOpacity>

            <View
              style={[
                { transform: [{ scale: uiScale }] },
                !isCharUnlocked ? styles.lockedGhostChar : undefined,
              ]}
            >
              <CurrentCharacterComponent />
            </View>

            <TouchableOpacity
              onPress={handleNextChar}
              style={[styles.charArrowBtn, { width: 48 * uiScale, height: 48 * uiScale }]}
            >
              <Text style={[styles.arrowText, { fontSize: 18 * uiScale }]}>▶</Text>
            </TouchableOpacity>
          </View>

          {isCharUnlocked ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={startRun}
              style={[
                styles.playOuter,
                {
                  marginTop: Math.max(16, 34 * uiScale),
                  borderColor: currentMap.accentColor,
                  shadowColor: currentMap.accentColor,
                },
              ]}
            >
              <View style={styles.playShadow}>
                <View
                  style={[
                    styles.playInner,
                    {
                      paddingHorizontal: 38 * uiScale,
                      paddingVertical: 13 * uiScale,
                      backgroundColor: currentMap.accentColor,
                    },
                  ]}
                >
                  <View style={styles.playIconRow}>
                    <Text style={[styles.playTriangle, { fontSize: 16 * uiScale }]}>▶</Text>
                    <Text style={[styles.playLabel, { fontSize: 20 * uiScale }]}>PLAY</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={canAfford ? 0.85 : 1}
              onPress={handleBuyCharacter}
              style={[
                styles.playOuter,
                {
                  marginTop: Math.max(16, 34 * uiScale),
                  borderColor: canAfford ? '#FFC107' : 'rgba(255,255,255,0.45)',
                  opacity: canAfford ? 1 : 0.72,
                },
              ]}
            >
              <View style={styles.playShadow}>
                <View
                  style={[
                    styles.playInner,
                    {
                      paddingHorizontal: 32 * uiScale,
                      paddingVertical: 13 * uiScale,
                      backgroundColor: canAfford ? '#1F2937' : '#374151',
                    },
                  ]}
                >
                  <View style={styles.playIconRow}>
                    <CoinIcon size={20 * uiScale} />
                    <Text style={[styles.buyLabel, { fontSize: 18 * uiScale }]}>
                      BUY {currentChar.price.toLocaleString()}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      <GroundStrip
        map={currentMap}
        scrollOffset={0}
        groundHeight={groundHeight}
        uiScale={uiScale}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gameScreen: { overflow: 'hidden' },
  safeArea: { flex: 1 },
  sun: { position: 'absolute', opacity: 0.95 },
  cloud: { position: 'absolute', borderRadius: 25 },
  horizonRow: { position: 'absolute', left: 0, flexDirection: 'row', alignItems: 'flex-end', opacity: 0.45 },
  horizonHill: { borderTopLeftRadius: 60, borderTopRightRadius: 60 },
  topUtilityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingTop: 10, zIndex: 25 },
  bankPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(17, 24, 39, 0.72)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  bankText: { color: '#FFF59D', fontWeight: '900' },
  highScoreCenterWrap: { alignItems: 'center', zIndex: 20 },
  highScoreCenterText: { fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.6, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  backroomsCeiling: { backgroundColor: '#B8AB65', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderBottomColor: '#9E924F' },
  fluorescentLight: { backgroundColor: '#FFFCE6', borderRadius: 3 },
  wallpaperContainer: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  wallpaperStripe: { height: '100%', backgroundColor: 'rgba(138, 125, 59, 0.16)' },
  gameHudWrap: { position: 'absolute', left: 0, right: 0, zIndex: 40, alignItems: 'center' },
  hudTopRow: { flexDirection: 'row', alignItems: 'center' },
  scoreBadge: { backgroundColor: 'rgba(17, 24, 39, 0.72)', borderRadius: 15, alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  scoreBadgeDouble: { backgroundColor: 'rgba(12, 74, 110, 0.9)', borderColor: '#7DD3FC' },
  scoreLabel: { fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 1.4 },
  scoreLabelDouble: { color: '#BAE6FD' },
  scoreValue: { fontWeight: '900', color: '#FFFFFF' },
  scoreValueDouble: { color: '#38BDF8' },
  coinHudBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(17, 24, 39, 0.78)', borderRadius: 15, borderWidth: 1.5, borderColor: 'rgba(255, 224, 102, 0.55)' },
  coinHudValue: { fontWeight: '900', color: '#FFF59D' },
  activePowerRow: { flexDirection: 'row' },
  powerChipBlue: { backgroundColor: 'rgba(2, 132, 199, 0.88)', color: '#E0F2FE', fontWeight: '900', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  powerChipRed: { backgroundColor: 'rgba(220, 38, 38, 0.88)', color: '#FEE2E2', fontWeight: '900', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  powerChipOrange: { backgroundColor: 'rgba(234, 88, 12, 0.92)', color: '#FFEDD5', fontWeight: '900', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  jumpHint: { fontWeight: '800', color: '#FFFFFF', letterSpacing: 1.2 },
  groundShadow: { position: 'absolute', height: 10, borderRadius: 8, backgroundColor: '#000000', zIndex: 22 },
  runnerWrap: { position: 'absolute', zIndex: 30, transformOrigin: 'bottom left' },
  obstacleWrap: { position: 'absolute', zIndex: 25 },
  turtleHead: { position: 'absolute', left: -8, bottom: 12, width: 16, height: 14, borderRadius: 7, backgroundColor: '#66BB6A', borderWidth: 2, borderColor: '#1B5E20' },
  turtleShell: { width: 42, height: 24, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#2E7D32', borderWidth: 2, borderColor: '#1B5E20', alignItems: 'center', justifyContent: 'center' },
  turtlePattern: { width: 18, height: 8, backgroundColor: '#A5D6A7', borderRadius: 4 },
  turtleFeetRow: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 6 },
  turtleFoot: { width: 10, height: 8, backgroundColor: '#66BB6A', borderRadius: 3 },
  treeTier: { backgroundColor: '#2E7D32', borderRadius: 8, borderWidth: 2, borderColor: '#1B5E20' },
  treeTrunk: { width: 14, height: 14, backgroundColor: '#5D4037', borderWidth: 2, borderColor: '#3E2723' },
  antlerLeft: { width: 14, height: 10, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#D7CCC8', marginLeft: 4 },
  deerHead: { width: 18, height: 14, borderRadius: 6, backgroundColor: '#8D6E63', borderWidth: 2, borderColor: '#4E342E' },
  deerBody: { width: 40, height: 20, borderRadius: 8, backgroundColor: '#A1887F', borderWidth: 2, borderColor: '#4E342E', marginTop: -2 },
  deerLegsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  deerLeg: { width: 7, height: 14, backgroundColor: '#5D4037', borderRadius: 2 },
  boarTusk: { width: 12, height: 6, backgroundColor: '#FFFDE7', borderRadius: 3, marginBottom: -3 },
  boarBody: { width: 46, height: 26, borderRadius: 12, backgroundColor: '#4E342E', borderWidth: 2, borderColor: '#212121' },
  pumpkinStem: { width: 8, height: 9, backgroundColor: '#33691E', borderRadius: 2, marginBottom: -2, zIndex: 2 },
  pumpkinBody: { width: 44, height: 34, borderRadius: 16, backgroundColor: '#EF6C00', borderWidth: 2.5, borderColor: '#E65100', alignItems: 'center', justifyContent: 'center' },
  pumpkinEyesRow: { flexDirection: 'row', gap: 10, marginBottom: 3 },
  pumpkinEye: { width: 7, height: 7, backgroundColor: '#212121', borderRadius: 2 },
  pumpkinMouth: { width: 22, height: 6, backgroundColor: '#212121', borderRadius: 3 },
  stoneTop: { width: 38, height: 42, borderTopLeftRadius: 19, borderTopRightRadius: 19, backgroundColor: '#616161', borderWidth: 2.5, borderColor: '#37474F', alignItems: 'center', justifyContent: 'center' },
  stoneCrossV: { width: 5, height: 18, backgroundColor: '#90A4AE', borderRadius: 2 },
  stoneCrossH: { position: 'absolute', width: 15, height: 5, backgroundColor: '#90A4AE', borderRadius: 2 },
  stoneBase: { width: 44, height: 12, backgroundColor: '#455A64', borderRadius: 3 },
  zombieHead: { width: 28, height: 24, borderRadius: 8, backgroundColor: '#7CB342', borderWidth: 2, borderColor: '#33691E', alignItems: 'center', justifyContent: 'center' },
  zombieEyesRow: { flexDirection: 'row', gap: 8 },
  zombieEye: { width: 5, height: 5, backgroundColor: '#FF1744', borderRadius: 2.5 },
  zombieTorsoRow: { flexDirection: 'row', alignItems: 'center', marginTop: -2 },
  zombieArm: { width: 14, height: 8, backgroundColor: '#7CB342', borderWidth: 1.5, borderColor: '#33691E', marginRight: -2 },
  zombieShirt: { width: 26, height: 28, backgroundColor: '#455A64', borderRadius: 4, borderWidth: 2, borderColor: '#263238' },
  zombieLegsRow: { flexDirection: 'row', gap: 6, marginTop: -2 },
  zombieLeg: { width: 10, height: 24, backgroundColor: '#37474F', borderRadius: 3 },
  snowHat: { width: 22, height: 10, backgroundColor: '#263238', borderRadius: 3, marginBottom: -2, zIndex: 2 },
  snowHead: { width: 28, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#90A4AE', justifyContent: 'center', alignItems: 'flex-start', paddingLeft: 2 },
  snowNose: { width: 8, height: 5, backgroundColor: '#FF6D00', borderRadius: 2 },
  snowBody: { width: 42, height: 34, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#90A4AE', marginTop: -4 },
  snowball: { borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 2.5, borderColor: '#81D4FA' },
  cactusTrunk: { width: 18, height: 64, borderRadius: 9, backgroundColor: '#2E7D32', borderWidth: 2, borderColor: '#1B5E20' },
  cactusArmL: { position: 'absolute', left: 2, bottom: 26, width: 14, height: 22, borderRadius: 7, backgroundColor: '#2E7D32', borderWidth: 2, borderColor: '#1B5E20' },
  cactusArmR: { position: 'absolute', right: 2, bottom: 34, width: 14, height: 20, borderRadius: 7, backgroundColor: '#2E7D32', borderWidth: 2, borderColor: '#1B5E20' },
  scorpionTail: { width: 14, height: 18, borderTopWidth: 4, borderRightWidth: 4, borderColor: '#D84315', borderTopRightRadius: 12, alignSelf: 'flex-end', marginRight: 4 },
  scorpionBody: { width: 42, height: 18, borderRadius: 9, backgroundColor: '#BF360C', borderWidth: 2, borderColor: '#4E342E' },
  camelNeck: { width: 12, height: 20, backgroundColor: '#C68B59', borderRadius: 5, marginLeft: 4 },
  camelHump: { width: 24, height: 14, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: '#A16E44', alignSelf: 'center', marginBottom: -6, zIndex: 2 },
  camelBody: { width: 52, height: 22, borderRadius: 10, backgroundColor: '#C68B59', borderWidth: 2, borderColor: '#6D4C41' },
  camelLeg: { width: 7, height: 16, backgroundColor: '#8D5B34', borderRadius: 2 },
  cyberPylon: { backgroundColor: '#1A0B2E', borderWidth: 2, borderColor: '#00F0FF', borderRadius: 6, justifyContent: 'space-evenly', paddingHorizontal: 5 },
  cyberStripe: { height: 6, backgroundColor: '#FF2A85', borderRadius: 3 },
  cyberGate: { backgroundColor: 'rgba(255, 42, 133, 0.25)', borderWidth: 2, borderColor: '#FF2A85', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  cyberGateGlow: { width: 8, height: '80%', backgroundColor: '#00F0FF', borderRadius: 4 },
  cyberDrone: { backgroundColor: '#263238', borderWidth: 2, borderColor: '#00F0FF', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cyberDroneEye: { width: 14, height: 8, backgroundColor: '#FF2A85', borderRadius: 4 },
  lavaTip: { width: 26, height: 28, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFAB00', marginBottom: -8, zIndex: 2 },
  lavaBase: { width: 42, height: 42, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#FF3D00', borderWidth: 2, borderColor: '#BF360C' },
  lavaRock: { backgroundColor: '#3E2723', borderRadius: 12, borderWidth: 2, borderColor: '#212121', justifyContent: 'center', alignItems: 'center' },
  lavaCrack: { width: 18, height: 6, backgroundColor: '#FF6D00', borderRadius: 3 },
  ember: { borderRadius: 18, backgroundColor: '#FF9100', borderWidth: 2.5, borderColor: '#FF3D00' },
  cabinet: { backgroundColor: '#9E924F', borderWidth: 2, borderColor: '#5C542A', borderRadius: 4, justifyContent: 'space-evenly', padding: 4 },
  cabinetDrawer: { height: 18, backgroundColor: '#B5A65B', borderWidth: 1.5, borderColor: '#5C542A' },
  pillar: { backgroundColor: '#8A7D3B', borderWidth: 2, borderColor: '#5C542A', borderRadius: 3 },
  entityBox: { backgroundColor: '#141414', borderRadius: 10, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', borderWidth: 1.5, borderColor: '#FFFCE0' },
  entityEye: { width: 6, height: 10, backgroundColor: '#FFFFFF', borderRadius: 3 },
  gameOverOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10, 14, 24, 0.75)', zIndex: 50, alignItems: 'center', justifyContent: 'center' },
  gameOverTitle: { fontWeight: '900', color: '#FFFFFF', letterSpacing: 2 },
  gameOverScore: { fontWeight: '800', color: '#FFD93D', marginTop: 8 },
  gameOverCoinRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 24 },
  gameOverCoinText: { fontWeight: '800', color: '#FFF59D' },
  gameOverBtns: { flexDirection: 'row' },
  retryBtn: { borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFF' },
  retryBtnText: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1.2 },
  backBtn: { borderRadius: 18, backgroundColor: '#FFFFFF' },
  backBtnText: { color: '#111827', fontWeight: '900', letterSpacing: 1.2 },
  mapSelectorWrapper: { alignItems: 'center', paddingHorizontal: 20, zIndex: 20 },
  selectorLabel: { fontWeight: '800', letterSpacing: 1.5, color: 'rgba(255,255,255,0.85)', marginBottom: 8 },
  mapSelector: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.92)', borderRadius: 30, paddingVertical: 8, paddingHorizontal: 10, width: '100%', justifyContent: 'space-between', elevation: 4 },
  arrowBtn: { borderRadius: 22, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center' },
  charArrowBtn: { borderRadius: 24, backgroundColor: 'rgba(255, 255, 255, 0.9)', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  arrowText: { fontWeight: 'bold', color: '#333' },
  mapTitleBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mapEmoji: {},
  mapName: { fontWeight: '800', color: '#222' },
  mapDesc: { marginTop: 8, fontWeight: '600', color: 'rgba(255,255,255,0.95)', textAlign: 'center' },
  centerStage: { flex: 1, justifyContent: 'flex-start', alignItems: 'center' },
  charNameText: { fontWeight: '900', color: '#FFFFFF', letterSpacing: 1, marginBottom: 14 },
  characterSelectorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', zIndex: 20 },
  lockedGhostChar: { opacity: 0.34 },
  characterBox: { width: 110, height: 175, alignItems: 'center', justifyContent: 'flex-end', backgroundColor: 'transparent' },
  playOuter: { padding: 4, borderRadius: 26, backgroundColor: 'rgba(255, 255, 255, 0.88)', borderWidth: 2, elevation: 7, zIndex: 25 },
  playShadow: { borderRadius: 22, backgroundColor: '#111827', paddingBottom: 5 },
  playInner: { borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.65)', alignItems: 'center', justifyContent: 'center' },
  playIconRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  playTriangle: { color: '#FFFFFF' },
  playLabel: { fontWeight: '900', color: '#FFFFFF', letterSpacing: 3 },
  buyLabel: { fontWeight: '900', color: '#FFF59D', letterSpacing: 1.4 },
  headArea: { width: 74, height: 70, alignItems: 'center', justifyContent: 'flex-end', zIndex: 3 },
  afroBase: { position: 'absolute', top: 1, width: 66, height: 46, borderRadius: 28, backgroundColor: '#1E140E', borderWidth: 2, borderColor: '#120B07', alignItems: 'center', paddingTop: 8, zIndex: 2 },
  spongeTextureRow: { flexDirection: 'row', gap: 6 },
  spongeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#332319' },
  face: { width: 50, height: 42, backgroundColor: '#C68B59', borderBottomLeftRadius: 21, borderBottomRightRadius: 21, borderTopLeftRadius: 13, borderTopRightRadius: 13, borderWidth: 2, borderColor: '#8F5E36', alignItems: 'center', justifyContent: 'center', paddingTop: 9, zIndex: 3 },
  eyesRow: { flexDirection: 'row', gap: 13, marginBottom: 4 },
  eye: { width: 6.5, height: 6.5, borderRadius: 3.5, backgroundColor: '#141414' },
  mouth: { width: 10, height: 3.5, borderBottomWidth: 2, borderColor: '#5C381D', borderRadius: 2 },
  torsoArea: { flexDirection: 'row', alignItems: 'flex-start', marginTop: -2, zIndex: 2 },
  leftArm: { width: 13, height: 40, backgroundColor: '#1D63DC', borderRadius: 6, borderWidth: 2, borderColor: '#0E3987', marginRight: -2, justifyContent: 'flex-end', alignItems: 'center' },
  rightArm: { width: 13, height: 40, backgroundColor: '#1D63DC', borderRadius: 6, borderWidth: 2, borderColor: '#0E3987', marginLeft: -2, justifyContent: 'flex-end', alignItems: 'center' },
  hand: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: '#C68B59', borderWidth: 1.5, borderColor: '#8F5E36', marginBottom: -4 },
  shirt: { width: 48, height: 50, backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 2, borderColor: '#0E3987', overflow: 'hidden', justifyContent: 'space-evenly' },
  shirtStripe: { width: '100%', height: 9, backgroundColor: '#1D63DC' },
  pantsArea: { flexDirection: 'row', gap: 6, marginTop: -2, zIndex: 1 },
  pantLeg: { width: 20, height: 42, backgroundColor: '#C2B280', borderRadius: 5, borderWidth: 2, borderColor: '#8E7F56' },
  shoesArea: { flexDirection: 'row', gap: 8, marginTop: -3, zIndex: 2 },
  shoe: { width: 32, height: 17, backgroundColor: '#8C9298', borderTopLeftRadius: 6, borderTopRightRadius: 11, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 2, borderColor: '#4F5459', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  shoePanel: { width: 18, height: 5, borderRadius: 2.5, backgroundColor: '#B4BAC0', marginBottom: 4 },
  shoeSole: { width: '100%', height: 4, backgroundColor: '#E5E7EB' },
  dinoHeadWrap: { alignItems: 'center', zIndex: 3 },
  dinoTopSpikes: { flexDirection: 'row', gap: 6, marginBottom: -4, zIndex: 1 },
  dinoSpike: { width: 10, height: 10, borderRadius: 2, backgroundColor: '#2E7D32', borderWidth: 1.5, borderColor: '#1B5E20', transform: [{ rotate: '45deg' }] },
  dinoHead: { width: 74, height: 56, backgroundColor: '#4CAF50', borderRadius: 18, borderWidth: 2.5, borderColor: '#1B5E20', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dinoEyesRow: { flexDirection: 'row', gap: 16, marginBottom: 3 },
  dinoEyeWhite: { width: 15, height: 15, borderRadius: 7.5, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#1B5E20', alignItems: 'center', justifyContent: 'center' },
  dinoPupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#111111' },
  dinoNostrilsRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  dinoNostril: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#1B5E20' },
  dinoMouth: { width: 44, height: 9, backgroundColor: '#2E7D32', borderRadius: 5, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', overflow: 'hidden', borderWidth: 1.5, borderColor: '#1B5E20' },
  dinoTooth: { width: 6, height: 5, backgroundColor: '#FFFFFF', borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  dinoTorsoWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: -4, zIndex: 2 },
  dinoTail: { position: 'absolute', left: -18, bottom: 6, width: 28, height: 18, backgroundColor: '#4CAF50', borderTopLeftRadius: 12, borderBottomLeftRadius: 12, borderWidth: 2.5, borderColor: '#1B5E20', transform: [{ rotate: '18deg' }], zIndex: 0 },
  dinoArmLeft: { width: 14, height: 10, backgroundColor: '#4CAF50', borderRadius: 5, borderWidth: 2, borderColor: '#1B5E20', marginRight: -3, marginTop: 6, zIndex: 3 },
  dinoArmRight: { width: 14, height: 10, backgroundColor: '#4CAF50', borderRadius: 5, borderWidth: 2, borderColor: '#1B5E20', marginLeft: -3, marginTop: 6, zIndex: 3 },
  dinoBody: { width: 56, height: 58, backgroundColor: '#4CAF50', borderRadius: 16, borderWidth: 2.5, borderColor: '#1B5E20', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', zIndex: 2 },
  dinoBelly: { width: 34, height: 44, backgroundColor: '#C5E1A5', borderTopLeftRadius: 17, borderTopRightRadius: 17, borderWidth: 1.5, borderColor: '#7CB342', marginBottom: -2 },
  dinoLegsWrap: { flexDirection: 'row', gap: 10, marginTop: -4, zIndex: 1 },
  dinoLeg: { width: 20, height: 36, backgroundColor: '#4CAF50', borderRadius: 6, borderWidth: 2.5, borderColor: '#1B5E20' },
  dinoFeetWrap: { flexDirection: 'row', gap: 8, marginTop: -4, zIndex: 2 },
  dinoFoot: { width: 30, height: 16, backgroundColor: '#4CAF50', borderTopLeftRadius: 6, borderTopRightRadius: 10, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 2.5, borderColor: '#1B5E20', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-end', gap: 3, paddingRight: 3, paddingBottom: 2 },
  dinoClaw: { width: 5, height: 5, borderRadius: 2, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#1B5E20' },
  ninjaHeadbandTail: { position: 'absolute', top: 18, right: -12, width: 18, height: 7, backgroundColor: '#E53935', borderRadius: 3, transform: [{ rotate: '16deg' }] },
  ninjaHood: { width: 56, height: 54, borderRadius: 22, backgroundColor: '#1E2229', borderWidth: 2, borderColor: '#0D0F12', justifyContent: 'center', alignItems: 'center' },
  ninjaHeadband: { position: 'absolute', top: 14, width: '100%', height: 9, backgroundColor: '#E53935' },
  ninjaEyeSlit: { width: 42, height: 14, backgroundColor: '#F3D2B3', borderRadius: 6, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginTop: 4 },
  ninjaEye: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#111' },
  ninjaArm: { width: 13, height: 40, backgroundColor: '#1E2229', borderRadius: 6, borderWidth: 2, borderColor: '#0D0F12' },
  ninjaTorso: { width: 48, height: 50, backgroundColor: '#1E2229', borderRadius: 8, borderWidth: 2, borderColor: '#0D0F12', justifyContent: 'center' },
  ninjaBelt: { width: '100%', height: 10, backgroundColor: '#E53935' },
  ninjaLeg: { width: 20, height: 42, backgroundColor: '#1E2229', borderRadius: 5, borderWidth: 2, borderColor: '#0D0F12' },
  ninjaBoot: { width: 30, height: 16, backgroundColor: '#14171C', borderRadius: 5, borderWidth: 2, borderColor: '#0D0F12' },
  robotAntennaTip: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#00E5FF', borderWidth: 1.5, borderColor: '#37474F', marginBottom: -2 },
  robotAntennaStem: { width: 4, height: 10, backgroundColor: '#90A4AE' },
  robotHead: { width: 58, height: 48, borderRadius: 10, backgroundColor: '#CFD8DC', borderWidth: 2, borderColor: '#455A64', alignItems: 'center', justifyContent: 'center', gap: 5 },
  robotVisor: { width: 44, height: 18, borderRadius: 6, backgroundColor: '#1C2833', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  robotEye: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00E5FF' },
  robotMouth: { width: 28, height: 5, borderRadius: 2, backgroundColor: '#546E7A' },
  robotArm: { width: 13, height: 38, borderRadius: 5, backgroundColor: '#90A4AE', borderWidth: 2, borderColor: '#455A64' },
  robotTorso: { width: 50, height: 50, borderRadius: 8, backgroundColor: '#B0BEC5', borderWidth: 2, borderColor: '#455A64', alignItems: 'center', justifyContent: 'center' },
  robotCore: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#00E5FF', borderWidth: 2, borderColor: '#37474F' },
  robotLeg: { width: 18, height: 42, borderRadius: 4, backgroundColor: '#78909C', borderWidth: 2, borderColor: '#455A64' },
  robotFoot: { width: 30, height: 16, borderRadius: 4, backgroundColor: '#546E7A', borderWidth: 2, borderColor: '#37474F' },
  astroHelmet: { width: 62, height: 58, borderRadius: 28, backgroundColor: '#FFFFFF', borderWidth: 2.5, borderColor: '#B0BEC5', alignItems: 'center', justifyContent: 'center' },
  astroVisor: { width: 44, height: 28, borderRadius: 12, backgroundColor: '#FFB300', borderWidth: 2, borderColor: '#455A64', padding: 4 },
  astroGlare: { width: 14, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.65)' },
  astroArm: { width: 14, height: 40, borderRadius: 6, backgroundColor: '#ECEFF1', borderWidth: 2, borderColor: '#90A4AE' },
  astroTorso: { width: 50, height: 50, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#90A4AE', alignItems: 'center', justifyContent: 'center' },
  astroChestBadge: { width: 18, height: 12, borderRadius: 3, backgroundColor: '#1E88E5' },
  astroLeg: { width: 20, height: 42, borderRadius: 6, backgroundColor: '#ECEFF1', borderWidth: 2, borderColor: '#90A4AE' },
  astroBoot: { width: 32, height: 17, borderRadius: 6, backgroundColor: '#CFD8DC', borderWidth: 2, borderColor: '#607D8B' },
  alienAntennaRow: { flexDirection: 'row', gap: 22, marginBottom: -4, zIndex: 4 },
  alienAntennaBall: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#76FF03', borderWidth: 1.5, borderColor: '#33691E' },
  alienHead: { width: 62, height: 54, borderRadius: 28, backgroundColor: '#8BC34A', borderWidth: 2, borderColor: '#33691E', alignItems: 'center', justifyContent: 'center', gap: 4 },
  alienEyesRow: { flexDirection: 'row', gap: 12 },
  alienEye: { width: 13, height: 17, borderRadius: 8, backgroundColor: '#111111' },
  alienMouth: { width: 14, height: 4, borderRadius: 2, backgroundColor: '#33691E' },
  alienArm: { width: 12, height: 40, borderRadius: 6, backgroundColor: '#8BC34A', borderWidth: 2, borderColor: '#33691E' },
  alienTorso: { width: 46, height: 50, borderRadius: 10, backgroundColor: '#689F38', borderWidth: 2, borderColor: '#33691E', justifyContent: 'center' },
  alienStripe: { width: '100%', height: 10, backgroundColor: '#76FF03' },
  alienLeg: { width: 19, height: 42, borderRadius: 6, backgroundColor: '#8BC34A', borderWidth: 2, borderColor: '#33691E' },
  alienShoe: { width: 30, height: 16, borderRadius: 6, backgroundColor: '#33691E' },
  ghostBody: { width: 78, height: 112, borderTopLeftRadius: 39, borderTopRightRadius: 39, backgroundColor: '#FFFFFF', borderWidth: 2.5, borderColor: '#CFD8DC', alignItems: 'center', paddingTop: 28 },
  ghostEyesRow: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  ghostEye: { width: 11, height: 14, borderRadius: 6, backgroundColor: '#1E2229' },
  ghostMouth: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#1E2229' },
  ghostWaves: { position: 'absolute', bottom: -6, flexDirection: 'row', width: '100%', justifyContent: 'space-between' },
  ghostWave: { width: 26, height: 18, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#CFD8DC' },
  santaPom: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#CFD8DC', marginBottom: -3, zIndex: 5 },
  santaHat: { width: 58, height: 24, backgroundColor: '#D32F2F', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 2, borderColor: '#8E0000', zIndex: 4 },
  santaHatTrim: { width: 62, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#CFD8DC', marginTop: -3, zIndex: 5 },
  santaFace: { width: 52, height: 40, backgroundColor: '#F3C6A5', borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderWidth: 2, borderColor: '#C49A7B', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 6, marginTop: -2, zIndex: 3 },
  santaBeard: { position: 'absolute', bottom: -10, width: 56, height: 22, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#CFD8DC' },
  santaArm: { width: 14, height: 38, borderRadius: 6, backgroundColor: '#D32F2F', borderWidth: 2, borderColor: '#8E0000' },
  santaCoat: { width: 52, height: 50, borderRadius: 10, backgroundColor: '#D32F2F', borderWidth: 2, borderColor: '#8E0000', justifyContent: 'center' },
  santaBelt: { width: '100%', height: 11, backgroundColor: '#1E2229', alignItems: 'center', justifyContent: 'center' },
  santaBuckle: { width: 16, height: 13, borderRadius: 2, borderWidth: 3, borderColor: '#FBC02D' },
  santaLeg: { width: 20, height: 40, borderRadius: 5, backgroundColor: '#D32F2F', borderWidth: 2, borderColor: '#8E0000' },
  santaBoot: { width: 32, height: 17, borderRadius: 5, backgroundColor: '#1E2229' },
  groundPinned: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 20, overflow: 'hidden' },
  groundTrim: { width: '100%', opacity: 0.6 },
  scrollRow: { flexDirection: 'row', alignItems: 'center' },
  groundMark: { borderRadius: 4, opacity: 0.38 },
  cyberTile: { borderLeftWidth: 2, opacity: 0.42 },
  backroomsTile: { backgroundColor: 'rgba(92, 84, 42, 0.35)', borderRadius: 2 },
});