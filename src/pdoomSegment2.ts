import type { Ctx } from './draw';
import { S } from './scenes2';
import { drawHallInterior } from './scenes3';
import { cloudCity } from './storybook';
import { paperCity } from './paperCity';
import { production } from './sugar/production';
import { backstage } from './understage';
import type { Scene } from './scenes';

const underCity = (ctx: Ctx, t: number) => backstage(ctx,t,drawHallInterior);

export const SCENES2_PDOOM: Scene[] = [
  { id: 'drum', start: S.line, end: 47.771, draw: production },
  { id: 'conduit', start: 47.771, end: S.readout, draw: production },
  { id: 'valve', start: S.readout, end: 53.913, draw: production },
  { id: 'assembly', start: 53.913, end: 56.992, draw: production },
  { id: 'die', start: 56.992, end: 59.299, draw: production },
  { id: 'sugar-rotor', start: 59.299, end: S.delve, draw: production },
  { id: 'delve', start: S.delve, end: S.myth, draw: paperCity },
  { id: 'myth', start: S.myth, end: S.city, draw: paperCity },
  { id: 'city', start: S.city, end: S.decor, draw: paperCity },
  { id: 'decor', start: S.decor, end: 75.448, draw: cloudCity },
  { id: 'soundstage', start: 75.448, end: 78.5229, draw: underCity },
  { id: 'under-city', start: 78.5229, end: 81.5978, draw: underCity },
  { id: 'descent', start: 81.5978, end: S.door, draw: underCity },
  { id: 'stage-13', start: S.door, end: S.end, draw: underCity },
];
