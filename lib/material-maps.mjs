export const textureRepeat = 5;

export const mapNames = {
  map: 'color',
  normalMap: 'normal',
  roughnessMap: 'roughness',
};

export function materialMapUrl(finish, mapName) {
  return `/materials/${finish}-${mapNames[mapName]}.jpg`;
}
