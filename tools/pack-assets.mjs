// Builds public/assets from the CC0 KayKit packs (cloned next to this repo in ../block-brawl-assets).
// Characters keep only the animations the game uses; all props are merged into one file sharing one texture.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, mergeDocuments, unpartition, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const shrink = textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 90 });
import fs from 'node:fs'; import path from 'node:path';
const SRC = process.env.SRC || path.resolve('../block-brawl-assets'), OUT = 'public/assets';
const ADV = `${SRC}/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures`, SKE = `${SRC}/KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons`, DUN = `${SRC}/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`;
const KEEP = new Set(`Idle Idle_Combat Running_A Running_B Running_C Running_Strafe_Left Running_Strafe_Right Walking_A Walking_Backwards Walking_D_Skeletons
1H_Melee_Attack_Chop 1H_Melee_Attack_Slice_Diagonal 1H_Melee_Attack_Slice_Horizontal 1H_Melee_Attack_Stab 1H_Melee_Attack_Jump_Chop 2H_Melee_Attack_Chop 2H_Melee_Attack_Slice 2H_Melee_Attack_Spin 2H_Melee_Attack_Spinning 2H_Melee_Attack_Stab 2H_Melee_Idle
Dualwield_Melee_Attack_Chop Dualwield_Melee_Attack_Slice Dualwield_Melee_Attack_Stab 2H_Ranged_Aiming 2H_Ranged_Shoot 2H_Ranged_Reload 1H_Ranged_Shoot Throw
Block Block_Attack Block_Hit Blocking Dodge_Backward Dodge_Forward Dodge_Left Dodge_Right Hit_A Hit_B Death_A Death_B Death_C_Skeletons Cheer Taunt
Spellcast_Long Spellcast_Raise Spellcast_Shoot Spellcasting Spellcast_Summon Spawn_Ground_Skeletons Spawn_Air Spawn_Ground Jump_Full_Short Jump_Land Use_Item Unarmed_Melee_Attack_Kick Unarmed_Melee_Attack_Punch_A`.split(/\s+/));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(OUT, { recursive: true });
const chars = [[ADV, 'Knight', true], [ADV, 'Barbarian'], [ADV, 'Mage'], [ADV, 'Rogue_Hooded'], [SKE, 'Skeleton_Minion', true], [SKE, 'Skeleton_Warrior'], [SKE, 'Skeleton_Rogue'], [SKE, 'Skeleton_Mage']];
for (const [dir, name, anims] of chars) {
  const doc = await io.read(`${dir}/Characters/gltf/${name}.glb`);
  for (const a of doc.getRoot().listAnimations()) if (!anims || !KEEP.has(a.getName())) { for (const c of a.listChannels()) c.dispose(); for (const sm of a.listSamplers()) sm.dispose(); a.dispose(); }
  await doc.transform(prune(), dedup(), shrink);
  await io.write(`${OUT}/${name}.glb`, doc);
  console.log(name, (fs.statSync(`${OUT}/${name}.glb`).size / 1024 | 0) + 'KB', doc.getRoot().listAnimations().length, 'anims');
}
const props = `floor_tile_large floor_tile_large_rocks floor_tile_big_grate floor_dirt_large wall wall_cracked wall_broken wall_corner wall_pillar wall_gated wall_arched wall_half pillar pillar_decorated column torch_mounted torch_lit
banner_patternA_blue banner_patternA_red banner_patternB_yellow banner_shield_blue banner_shield_red banner_patternC_green barrel_large barrel_small_stack crates_stacked box_stacked chest coin coin_stack_small coin_stack_medium rubble_large rubble_half sword_shield sword_shield_gold bottle_A_green bottle_A_labeled_brown keg_decorated candle_triple`.split(/\s+/).map(n => [`${DUN}/${n}.gltf.glb`, n]);
const weapons = ['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Shield_Large_A', 'Skeleton_Shield_Small_A', 'Skeleton_Staff', 'Skeleton_Crossbow', 'Skeleton_Arrow'].map(n => [`${SKE}/Assets/gltf/${n}.gltf`, n]);
let all = null;
for (const [file, name] of [...props, ...weapons]) {
  if (!fs.existsSync(file)) { console.log('missing', file); continue; }
  const d = await io.read(file);
  const nodes = d.getRoot().listScenes()[0].listChildren();
  // wrap everything under one node named after the prop
  const wrap = d.createNode(name); for (const n of nodes) wrap.addChild(n); d.getRoot().listScenes()[0].addChild(wrap);
  if (!all) all = d; else mergeDocuments(all, d);
}
const root = all.getRoot(), main = root.listScenes()[0];
for (const s of root.listScenes().slice(1)) { for (const n of s.listChildren()) main.addChild(n); s.dispose(); }
await all.transform(unpartition(), dedup(), prune(), shrink);
await io.write(`${OUT}/props.glb`, all);
console.log('props', (fs.statSync(`${OUT}/props.glb`).size / 1024 | 0) + 'KB', main.listChildren().map(n => n.getName()).length, 'items', root.listTextures().length, 'textures');
