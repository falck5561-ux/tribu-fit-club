import { useRef, useState } from 'react';
import { KATIA_PHOTO } from '../../../shared/page.mjs';
import { asset } from '../lib/assets.js';
import { cardIcon, portraitSrc, trampoline } from '../lib/coaches.js';
import { t } from '../lib/i18n.js';
import { listNames } from '../lib/links.js';
import { prefersReducedMotion } from '../lib/nav.js';
import { DisciplineIcon } from './Icons.jsx';

function CoachLabel({ name, classes }) {
  return (
    <p className="class-card-coach-tag">
      <small>Coach</small>
      <strong>{name}</strong>
      {classes.length > 0 && <span>{listNames(classes)}</span>}
    </p>
  );
}

/**
 * La coach sobre su trampolín. Al aparecer la tarjeta, cae y rebota como en clase;
 * si la tocas (o pasas el mouse), vuelve a saltar. Todo con CSS: si no anima, igual se ve.
 */
function CoachStage({ coach, classes, inView }) {
  const stageRef = useRef(null);
  const [landed, setLanded] = useState(false);

  // Volver a saltar: se reinicia la animación quitando y poniendo la clase
  function hop() {
    const stage = stageRef.current;
    if (!stage || prefersReducedMotion()) return;
    setLanded(true);
    stage.classList.remove('is-hop');
    void stage.offsetWidth;
    stage.classList.add('is-hop');
  }

  const picture = (layer, className, alt) => (
    <img
      className={className}
      src={asset(layer.src)}
      srcSet={`${asset(layer.small)} 337w, ${asset(layer.src)} ${trampoline.width}w`}
      sizes="200px"
      width={trampoline.width}
      height={trampoline.height}
      loading="lazy"
      alt={alt}
      draggable="false"
    />
  );

  return (
    <div
      ref={stageRef}
      className={`class-card-coach ${landed ? 'is-landed' : inView ? 'is-in' : 'is-waiting'}`}
      onPointerEnter={(event) => event.pointerType === 'mouse' && hop()}
      onAnimationEnd={(event) => {
        if (event.animationName === 'katia-drop') setLanded(true);
        if (event.animationName === 'katia-hop') event.currentTarget.classList.remove('is-hop');
      }}
    >
      <button
        type="button"
        className="coach-stage"
        onClick={hop}
        aria-label={t(`Hacer saltar a ${coach.name}`, `Make ${coach.name} jump`)}
      >
        <span className="coach-layers">
          {picture(trampoline.base, 'coach-base', '')}
          {picture(
            trampoline.person,
            'coach-person',
            t(
              `${coach.name}, coach de Tribu, sobre un mini trampolín`,
              `${coach.name}, a Tribu coach, on a mini trampoline`,
            ),
          )}
        </span>
      </button>
      <CoachLabel name={coach.name} classes={classes} />
    </div>
  );
}

export default function CardArtwork({ discipline, profiles, classes = [], inView = true }) {
  const [failedPhoto, setFailedPhoto] = useState(null);
  const coach = profiles.find((item) => item.name === discipline.photoCoach);
  if (coach?.photo === KATIA_PHOTO) return <CoachStage coach={coach} classes={classes} inView={inView} />;
  if (coach?.photo && failedPhoto !== coach.photo) {
    return (
      <div className="class-card-coach has-portrait">
        <img
          className="card-portrait"
          src={portraitSrc(coach.photo)}
          alt={coach.name}
          loading="lazy"
          onError={() => setFailedPhoto(coach.photo)}
        />
        <CoachLabel name={coach.name} classes={classes} />
      </div>
    );
  }
  const icon = cardIcon(discipline);
  return (
    <span className="class-card-art">
      <DisciplineIcon
        key={icon}
        slug={icon}
        size={150}
        strokeWidth={1.4}
        draw={!prefersReducedMotion()}
        visible={inView}
      />
    </span>
  );
}
