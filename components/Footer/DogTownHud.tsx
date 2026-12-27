import type { MouseEvent } from "react";

import { PixelIcon, type PixelIconName } from "@/components/PixelIcon";

import { DogPortrait } from "./DogPortrait";
import { DOG_IDS, DOGS, type DogId } from "./dogTown/dogs";
import { MAX_LIVES, ZOOM_COST } from "./dogTown/rules";
import type { Mode } from "./dogTown/world";
import styles from "./DogTownScene.module.css";

export type HudState = {
  mode: Mode;
  meters: number;
  bones: number;
  best: number;
  newBest: boolean;
  lives: number;
  /** Filled cells of the bone meter. */
  charge: number;
  zooming: boolean;
};

export const INITIAL_HUD: HudState = {
  mode: "roam",
  meters: 0,
  bones: 0,
  best: 0,
  newBest: false,
  lives: MAX_LIVES,
  charge: 0,
  zooming: false,
};

const formatMeters = (meters: number) => `${meters.toLocaleString("en-US")} m`;

export function RunStatus({ hud }: { hud: HudState }) {
  return (
    <div className={styles.status} data-shown={hud.mode === "play" || hud.mode === "paused"}>
      <div className={styles.meters}>
        <div
          className={styles.lives}
          role="img"
          aria-label={`${hud.lives} of ${MAX_LIVES} hearts left`}
        >
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <span key={i} className={styles.life} data-lost={i >= hud.lives}>
              <PixelIcon name="heart-off" />
              <PixelIcon name="heart" />
            </span>
          ))}
        </div>
        <div
          className={styles.charge}
          role="img"
          aria-label={`${hud.charge} of ${ZOOM_COST} bones to zoomies`}
        >
          <PixelIcon name="bone" />
          <span className={styles.cells}>
            {Array.from({ length: ZOOM_COST }, (_, i) => (
              <span key={i} data-filled={i < hud.charge} />
            ))}
          </span>
          {hud.zooming ? <span className={styles.zoomies}>Zoomies</span> : null}
        </div>
      </div>
      <p className={styles.distance}>{formatMeters(hud.meters)}</p>
    </div>
  );
}

type RunPanelProps = {
  hud: HudState;
  dog: DogId;
  dogNames: Record<DogId, string>;
  onChooseDog: (id: DogId) => void;
  onPlay: () => void;
  onResume: () => void;
};

export function RunPanel({
  hud,
  dog,
  dogNames,
  onChooseDog,
  onPlay,
  onResume,
}: RunPanelProps) {
  const dogName = dogNames[dog];
  if (hud.mode === "play") return null;

  if (hud.mode === "paused") {
    return (
      <div className={styles.panel}>
        <p className={styles.title}>Paused</p>
        <PlayButton icon="play" label="Keep running" onClick={onResume} />
      </div>
    );
  }

  if (hud.mode === "over") {
    const bones = `${hud.bones} ${hud.bones === 1 ? "bone" : "bones"}`;
    return (
      <div className={styles.panel}>
        <p className={styles.title}>
          {dogName} ran {formatMeters(hud.meters)}
        </p>
        <p className={styles.note}>
          {hud.newBest
            ? `A new best, with ${bones}`
            : `Picked up ${bones}, best run is ${formatMeters(hud.best)}`}
        </p>
        <PlayButton icon="play" label="Run again" onClick={onPlay} />
        <DogPicker dog={dog} names={dogNames} onChoose={onChooseDog} />
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <p className={styles.title}>Take {dogName} for a run</p>
      <p className={styles.note}>
        <span className={styles.forKeys}>
          Space to jump, hold to go higher, down arrow to duck
        </span>
        <span className={styles.forTouch}>
          Tap to jump, hold to go higher, swipe down to duck
        </span>
      </p>
      <PlayButton icon="device-gamepad-2" label="Play" onClick={onPlay} />
      <DogPicker dog={dog} names={dogNames} onChoose={onChooseDog} />
      {hud.best > 0 ? (
        <span className={styles.best}>Best run {formatMeters(hud.best)}</span>
      ) : null}
    </div>
  );
}

/** After a mouse or touch press, let the space bar start a run again. */
export function releaseSpaceBar(event: MouseEvent<HTMLButtonElement>) {
  if (event.detail > 0) event.currentTarget.blur();
}

function DogPicker({
  dog,
  names,
  onChoose,
}: {
  dog: DogId;
  names: Record<DogId, string>;
  onChoose: (id: DogId) => void;
}) {
  return (
    <div className={styles.dogs} role="group" aria-label="Choose a dog">
      {DOG_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={styles.dog}
          data-cursor="button"
          aria-label={`${names[id]}, ${DOGS[id].description}`}
          aria-pressed={id === dog}
          onClick={(event) => {
            releaseSpaceBar(event);
            onChoose(id);
          }}
        >
          <DogPortrait dog={DOGS[id]} />
        </button>
      ))}
    </div>
  );
}

function PlayButton({
  icon,
  label,
  onClick,
}: {
  icon: PixelIconName;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.play} pi-host`}
      data-cursor="button"
      onClick={onClick}
    >
      <PixelIcon name={icon} />
      {label}
    </button>
  );
}

type IconToggleProps = {
  /** Shows the second icon. */
  on: boolean;
  icons: readonly [PixelIconName, PixelIconName];
  label: string;
  pressed?: boolean;
  onClick: () => void;
};

export function IconToggle({ on, icons, label, pressed, onClick }: IconToggleProps) {
  return (
    <button
      type="button"
      className={styles.toggle}
      data-cursor="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {icons.map((name, i) => (
        <span key={name} data-shown={on === Boolean(i)}>
          <PixelIcon name={name} />
        </span>
      ))}
    </button>
  );
}
