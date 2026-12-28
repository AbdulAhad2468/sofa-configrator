export const textureRepeat = 10;

export const mapNames = {
  map: 'color',
  normalMap: 'normal',
  roughnessMap: 'roughness',
};

export function materialMapUrl(finish, mapName) {
  return `/materials/${finish}-${mapNames[mapName]}.jpg`;
}
