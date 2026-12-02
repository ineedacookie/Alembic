import {randomUUID} from 'node:crypto';
import {getConfig, GuildForecast, MARKET_CATALOG, MarketOffer, MarketStockMap, RecipeSetId} from '../constants';
import {
  applyCoolantFlaskToPlayer, applyFinalRoundConversion, applyHumanBoilOverChoice,
  buildForecastDeck, CauldronPlayerState, computeBustOdds,
  createCauldronParticipant, createInitialMarketStock, deductMarketStock, drawNextTokenForPlayer,
  executeStep1BonusDie, executeStep2IngredientEffects, executeStep3ShardDrop, executeStep4TrackYield,
  getMarketStockCount, getOfferPrice, getScoringSpace, nextTokenUid,
  prepareResolutionPhase, prepareRoundForParticipants, resolveDrawnTokenForPlayer,
  returnTokensToPouch, TokenInstance,
} from '../gameEngine';
import {shuffle} from '../ruleRandom';
import {CAPACITY, Command, MarketResult, Phase, PublicRoom, RoundResult, Snapshot, TOTAL_ROUNDS} from './protocol';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOST_GRACE = MINUTE;
const DURATIONS = {brewing: 120 * SECOND, reward: 60 * SECOND, market: MINUTE, upgrades: 30 * SECOND};
const OFFERS = new Map(MARKET_CATALOG.map((offer) => [offer.id, offer]));

export interface Seat {
  id: string;
  session: string;
  name: string;
  color: string;
  connected: boolean;
  disconnectedAt: number;
  sequence: number;
  lastError: string | null;
  player: CauldronPlayerState | null;
  options: TokenInstance[];
  cart: MarketOffer[];
  marketResults: MarketResult[];
  done: boolean;
}

export class Room {
  readonly seats = new Map<string, Seat>();
  private readonly kicked = new Set<string>();
  private priority: string[] = [];
  private forecasts: GuildForecast[] = [];
  private stock: MarketStockMap | null = null;
  private emptySince: number | null;
  private finishedAt = 0;
  private dieSpace = -1;
  host = '';
  recipeSet: RecipeSetId = 'apprentice';
  round = 0;
  phase: Phase = 'lobby';
  deadline: number | null = null;

  constructor(readonly code: string, now: number) {
    this.emptySince = now;
  }

  get nextLobbyAt(): number | null {
    return this.phase === 'finished' ? this.finishedAt + 10 * SECOND : null;
  }

  get forecast(): GuildForecast | null {
    return this.forecasts[this.round - 1] ?? null;
  }

  seatFor(session: string): Seat | undefined {
    return this.seats.get(session);
  }

  join(session: string, name: string, color: string, now: number): string | null {
    if (this.seats.has(session)) return null;
    if (this.phase !== 'lobby') return 'This game has already started.';
    if (this.kicked.has(session)) return 'The host removed you from this lobby.';
    if (this.seats.size >= CAPACITY) return 'This lobby is full.';
    if (this.roster().some((seat) => seat.name.toLowerCase() === name.toLowerCase())) {
      return 'That display name is taken.';
    }
    const seat: Seat = {
      id: randomUUID(), session, name, color, connected: false, disconnectedAt: now,
      sequence: 0, lastError: null, player: null, options: [], cart: [], marketResults: [], done: false,
    };
    this.seats.set(session, seat);
    if (!this.host) this.host = seat.id;
    return null;
  }

  presence(seat: Seat, connected: boolean, now: number): void {
    seat.connected = connected;
    if (!connected) seat.disconnectedAt = now;
    this.updateEmpty(now);
  }

  private updateEmpty(now: number): void {
    this.emptySince = this.roster().some((seat) => seat.connected) ? null : (this.emptySince ?? now);
  }

  private roster(): Seat[] {
    return [...this.seats.values()];
  }

  private remove(seat: Seat, now: number): void {
    this.seats.delete(seat.session);
    if (seat.id === this.host) this.chooseHost();
    this.updateEmpty(now);
  }

  private chooseHost(): void {
    const seats = this.roster();
    this.host = (seats.find((seat) => seat.connected) ?? seats[0])?.id ?? '';
  }

  expired(now: number, displayActive = false): boolean {
    if (this.phase === 'lobby' && displayActive) return false;
    if (this.phase === 'finished') return now - this.finishedAt >= 30 * MINUTE;
    const emptyFor = this.phase === 'lobby' ? 10 * MINUTE : 5 * MINUTE;
    return this.emptySince !== null && now - this.emptySince >= emptyFor;
  }

  tick(now: number): void {
    if (this.phase === 'lobby') {
      const host = this.roster().find((seat) => seat.id === this.host);
      if (host && !host.connected && now - host.disconnectedAt >= HOST_GRACE && this.roster().some((seat) => seat.connected)) {
        this.remove(host, now);
      }
      for (const seat of this.roster()) {
        if (seat.id !== this.host && !seat.connected && now - seat.disconnectedAt >= HOST_GRACE) this.remove(seat, now);
      }
      return;
    }
    this.advance(now);
  }

  command(seat: Seat, command: Command, now: number): string | null {
    if (command.sequence === seat.sequence) return seat.lastError;
    if (command.sequence !== seat.sequence + 1) return 'Command was out of order. Try again.';
    this.tick(now);
    seat.sequence = command.sequence;
    seat.lastError = command.phase !== this.phase || command.round !== this.round
      ? 'That phase has ended.'
      : this.apply(seat, command, now);

    this.advance(now);
    return seat.lastError;
  }

  private apply(seat: Seat, command: Command, now: number): string | null {
    if (!seat.connected || this.seatFor(seat.session) !== seat) return 'This seat is unavailable.';
    if (command.action === 'leave' && this.phase === 'lobby') {
      this.remove(seat, now);
      return null;
    }
    if (this.phase === 'lobby') {
      if (seat.id !== this.host) return 'Only the host can do that.';
      if (command.action === 'recipe') {
        this.recipeSet = command.recipeSet;
        return null;
      }
      if (command.action === 'kick') {
        const target = this.roster().find(({id}) => id === command.playerId);
        if (!target || target === seat) return 'That player cannot be removed.';
        if (this.kicked.size >= 256) return 'This lobby has reached its removal limit.';
        this.kicked.add(target.session);
        this.remove(target, now);
        return null;
      }
      if (command.action !== 'start') return 'The game is waiting to start.';
      const connected = this.roster().filter((member) => member.connected);
      if (connected.length < 2) return 'At least two connected players are needed.';
      for (const member of this.roster()) {
        if (!member.connected) this.remove(member, now);
      }
      connected.forEach((member) => {
        member.player = createCauldronParticipant(member.id, member.name, true, 'human', member.color);
      });
      this.priority = shuffle(connected.map(({id}) => id));
      this.forecasts = buildForecastDeck(TOTAL_ROUNDS);
      this.stock = createInitialMarketStock(connected.length);
      this.beginRound(now);
      return null;
    }

    const player = seat.player!;
    if (this.phase === 'brewing' && !player.stopped) {
      if (command.action === 'dewbell' && seat.options.length) {
        const picked = seat.options.find((token) => token.uid === command.tokenId);
        if (command.tokenId !== null && !picked) return 'That token is unavailable.';
        returnTokensToPouch(player, seat.options.filter((token) => token !== picked));
        seat.options = picked
          ? resolveDrawnTokenForPlayer(player, picked, this.recipeSet, this.forecast).dewbellPeekTokens ?? []
          : [];
        if (picked && this.recipeSet === 'grandmaster') player.aetherShards++;
        return null;
      }
      if (!seat.options.length) {
        if (command.action === 'draw') {
          seat.options = drawNextTokenForPlayer(player, this.recipeSet, this.forecast)?.dewbellPeekTokens ?? [];
          return null;
        }
        if (command.action === 'stop') {
          player.stopped = true;
          return null;
        }
        if (command.action === 'flask' && applyCoolantFlaskToPlayer(player, this.forecast) !== null) return null;
      }
    }

    if (this.phase === 'reward' && !seat.done) {
      if (command.action === 'reward' && player.boiledOver && !player.boilOverChoiceMade) {
        applyHumanBoilOverChoice(player, command.reward, this.forecast);
        return null;
      }
      if (command.action === 'done' && player.boilOverChoiceMade) {
        seat.done = true;
        return null;
      }
    }

    if (this.phase === 'market' && !seat.done) {
      if (command.action === 'lockCart') {
        seat.done = true;
        return null;
      }
      if (command.action === 'cart') {
        const offers: MarketOffer[] = [];
        let total = 0;
        for (const id of command.offers) {
          const offer = OFFERS.get(id);
          if (!offer || offer.unlockRound > this.round || offers.some((line) => line.family === offer.family) ||
              getMarketStockCount(this.stock!, offer.family, offer.value) === 0) return 'That cart is unavailable.';
          offers.push(offer);
          total += getOfferPrice(offer, this.forecast);
        }
        if (total > player.coins) return 'You do not have enough coins.';
        seat.cart = offers;
        return null;
      }
    }

    if (this.phase === 'upgrades' && !seat.done) {
      if (command.action === 'done') {
        seat.done = true;
        return null;
      }
      if (command.action === 'upgrade') {
        const cost = getConfig('shardUpgradeCost') as number;
        if (player.aetherShards < cost || (command.upgrade === 'flask' ? player.flaskFull : player.ladleOffset >= 14)) {
          return 'That upgrade is unavailable.';
        }
        player.aetherShards -= cost;
        if (command.upgrade === 'flask') player.flaskFull = true;
        else player.ladleOffset += 1;
        return null;
      }
    }
    return 'That action is unavailable.';
  }

  private setPhase(phase: keyof typeof DURATIONS, now: number): void {
    this.phase = phase;
    this.deadline = now + DURATIONS[phase];
  }

  private beginRound(now: number): void {
    this.round += 1;
    const seats = this.roster();
    prepareRoundForParticipants(seats.map((seat) => seat.player!), this.round, this.forecast!);
    for (const seat of seats) {
      seat.options = [];
      seat.cart = [];
      seat.done = false;
    }
    this.setPhase('brewing', now);
  }

  private advance(now: number): void {
    if (this.phase === 'lobby' || this.phase === 'finished') return;
    const seats = this.roster();
    const players = seats.map((seat) => seat.player!);
    const timedOut = now >= this.deadline!;
    if (this.phase === 'brewing' && (timedOut || players.every((player) => player.stopped))) {
      for (const seat of seats) {
        if (seat.options.length) returnTokensToPouch(seat.player!, seat.options);
        seat.options = [];
        seat.player!.stopped = true;
      }
      this.dieSpace = prepareResolutionPhase(players, this.forecast).highestSafePos;
      executeStep1BonusDie(players);
      executeStep2IngredientEffects(players, this.recipeSet, this.forecast);
      executeStep3ShardDrop(players, this.forecast);
      executeStep4TrackYield(players, this.forecast);
      this.setPhase('reward', now);
    } else if (this.phase === 'reward' && (timedOut || seats.every((seat) => seat.done))) {
      for (const seat of seats) seat.done = false;
      for (const player of players) applyHumanBoilOverChoice(player, 'vp', this.forecast);
      if (this.round === TOTAL_ROUNDS) {
        applyFinalRoundConversion(players);
        this.phase = 'finished';
        this.deadline = null;
        this.finishedAt = now;
      } else {
        this.setPhase('market', now);
      }
    } else if (this.phase === 'market' && (timedOut || seats.every((seat) => seat.done))) {
      this.settleMarket(seats);
      for (const seat of seats) seat.done = false;
      this.setPhase('upgrades', now);
    } else if (this.phase === 'upgrades' && (timedOut || seats.every((seat) => seat.done))) {
      for (const player of players) {
        player.coins = 0;
        player.tailwindOffset = 0;
      }
      this.beginRound(now);
    }
  }

  private settleMarket(seats: Seat[]): void {
    const offset = this.round - 1;
    const rotation = Math.floor(offset * seats.length / Math.min(seats.length, TOTAL_ROUNDS - 1)) % seats.length;
    const byId = new Map(seats.map((seat) => [seat.id, seat]));
    const order = [...this.priority.slice(rotation), ...this.priority.slice(0, rotation)].map((id) => byId.get(id)!);
    for (const seat of seats) seat.marketResults = [];
    for (const [choice, pass] of [order, [...order].reverse()].entries()) {
      for (const seat of pass) {
        const offer = seat.cart[choice];
        if (!offer) continue;
        const fulfilled = deductMarketStock(this.stock!, offer.family, offer.value);
        const cost = fulfilled ? getOfferPrice(offer, this.forecast) : 0;
        seat.marketResults.push({id: offer.id, fulfilled, cost});
        if (fulfilled) {
          seat.player!.coins -= cost;
          seat.player!.pouchInventory.push({uid: nextTokenUid(offer.family), family: offer.family, value: offer.value});
        }
      }
    }
  }

  publicSnapshot(): PublicRoom {
    const seats = this.roster();
    const brewing = this.phase === 'brewing';
    const finished = this.phase === 'finished';
    const compare = (a: CauldronPlayerState, b: CauldronPlayerState) =>
      b.vp - a.vp || getScoringSpace(b) - getScoringSpace(a) || b.cursorPos - a.cursorPos;
    const standings = this.phase === 'lobby' ? seats : [...seats].sort((a, b) =>
      finished ? compare(a.player!, b.player!) : b.player!.vp - a.player!.vp);
    let rank = 1;
    const members = standings.map((member, index) => {
      if (finished && index > 0 && compare(standings[index - 1].player!, member.player!) !== 0) rank = index + 1;
      return {
        id: member.id, name: member.name, color: member.color, connected: member.connected, vp: member.player?.vp ?? 0,
        ...(finished ? {rank} : {}),
      };
    });
    return {
      code: this.code, host: this.host, phase: this.phase, round: this.round, deadline: this.deadline, members,
      completed: seats.filter((member) => brewing ? member.player!.stopped : member.done).length,
    };
  }

  snapshot(seat: Seat): Snapshot {
    const player = seat.player;
    const results: RoundResult[] = player && this.phase !== 'brewing' ? this.roster().map(({player: entry}) => ({
      id: entry!.id, space: getScoringSpace(entry!), boiledOver: entry!.boiledOver, die: entry!.roundBonusDieNote, dieSpace: this.dieSpace,
      board: {
        cursorPos: entry!.cursorPos, ladleOffset: entry!.ladleOffset, tailwindOffset: entry!.tailwindOffset,
        drawnTokens: entry!.drawnTokens, sootSum: entry!.sootSum,
      },
    })) : [];
    return {
      ...this.publicSnapshot(), type: 'state', me: seat.id, sequence: seat.sequence, recipeSet: this.recipeSet,
      forecast: this.forecast, stock: this.stock, results,
      self: this.workbench(seat),
    };
  }

  private workbench(seat: Seat) {
    const player = seat.player;
    if (!player) return null;
    const {pouchInventory, remainingPouch, drawnTokens, marketCartThisRound, marketBuysThisRound, ...cauldron} = player;
    return {
      ...cauldron, drawn: drawnTokens, odds: computeBustOdds(player, this.forecast),
      options: seat.options, cart: seat.cart.map((offer) => offer.id), marketResults: seat.marketResults, done: seat.done,
    };
  }
}
