import {MARKET_CATALOG} from '../constants';
import {getOfferPrice} from '../gameEngine';
import type {CauldronPlayerState} from '../gameEngine';
import type {Action, Snapshot} from './protocol';

export interface LanWorkbench {
  snapshot: Snapshot;
  deadline: number | null;
  disabled: boolean;
  reconnecting: boolean;
  error: string;
  send: (action: Action) => boolean;
  onExit: () => void;
}

export const marketOffersById = new Map(MARKET_CATALOG.map((offer) => [offer.id, offer]));

export function projectCauldrons(game: Snapshot): CauldronPlayerState[] {
  const {drawn, odds, options, cart, marketResults, done, ...cauldron} = game.self!;
  const marketCartThisRound = cart.flatMap((id) => {
    const offer = marketOffersById.get(id);
    return offer ? [{tokenUid: id, family: offer.family, value: offer.value, costPaid: getOfferPrice(offer, game.forecast)}] : [];
  });
  const self: CauldronPlayerState = {
    ...cauldron,
    drawnTokens: drawn,
    remainingPouch: odds.countsByFamily.flatMap(({family, values}) =>
      Object.entries(values).flatMap(([value, count]) => Array.from({length: count}, (_, index) =>
        ({uid: family + value + '-' + index, family, value: Number(value)})))),
    pouchInventory: [],
    marketCartThisRound,
    marketBuysThisRound: marketCartThisRound.map(({family}) => family),
  };
  const results = new Map(game.results.map((result) => [result.id, result]));
  const others = game.members.filter(({id}) => id !== game.me).map((member): CauldronPlayerState => {
    const result = results.get(member.id);
    return {
      ...self,
      id: member.id, name: member.name, potionColor: member.color, accentColor: member.color,
      isHuman: false, vp: member.vp, coins: 0, aetherShards: 0,
      cursorPos: 0, ladleOffset: 0, tailwindOffset: 0, sootSum: 0, drawnTokens: [],
      boiledOver: result?.boiledOver ?? false, stopped: true, flaskFull: false,
      remainingPouch: [], marketCartThisRound: [], marketBuysThisRound: [],
      ...result?.board,
    };
  });
  return [self, ...others];
}
