/** Bloqueios separados por categoria (RF-ADB-03). */
export type BlockCount = {
  readonly ads: number;
  readonly trackers: number;
};

export type BlockCategory = keyof BlockCount;
