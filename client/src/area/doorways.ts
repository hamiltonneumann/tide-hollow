// Which buildings have a door that can lead somewhere. A list and nothing else, so code without a scene can ask.
const HOUSES = new Set(['house', 'townhall', 'tent', 'dojo', 'pagoda', 'tower', 'saloon', 'sheriff', 'store', 'mine', 'keep', 'castletower', 'dockhut', 'beachhut', 'skullrock', 'baitshop', 'lighthouse', 'shop_smith', 'shop_cook', 'shop_goods', 'shop_heal', 'shop_merc']);
export const hasDoor = (k: string): boolean => HOUSES.has(k);
