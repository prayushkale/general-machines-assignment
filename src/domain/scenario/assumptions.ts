// Editable modelling defaults (data-model.md Assumptions, FR-052, Constitution II).

export interface FloorToFloor {
  residential: number;
  hotel: number;
  office: number;
  retail: number;
  parking: number;
}

export interface MixedSplit {
  retail: number;
  office: number;
  residential: number;
}

export interface Assumptions {
  /** Net ÷ gross floor area. */
  efficiency: number;
  condoUnitM2: number;
  hotelRoomM2: number;
  f2f: FloorToFloor;
  podiumFloors: number;
  basementLevels: number;
  parkingM2PerSpace: number;
  mixedSplit: MixedSplit;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  efficiency: 0.75,
  condoUnitM2: 45,
  hotelRoomM2: 40,
  f2f: { residential: 3.2, hotel: 3.2, office: 4.0, retail: 4.5, parking: 3.0 },
  podiumFloors: 2,
  basementLevels: 2,
  parkingM2PerSpace: 30,
  mixedSplit: { retail: 20, office: 40, residential: 40 },
};
