export const textureRepeat = 3.6;

export const mapNames = {
  map: 'color',
  normalMap: 'normal',
  roughnessMap: 'roughness',
};

export function materialMapUrl(finish, mapName) {
  return `/materials/${finish}-${mapNames[mapName]}.jpg`;
}
