import useInView from '../../hooks/useInView.js';
import './textReveal.css';

// Gap between two consecutive words / characters, in milliseconds.
const STEP_MS = { words: 34, chars: 24 };
// No unit waits longer than this, so long paragraphs never feel slow.
const MAX_STAGGER_MS = 720;

/**
 * Text that appears quickly when it scrolls into view.
 *
 *   mode="words"  each word rises in with a short stagger (headings, paragraphs)
 *   mode="chars"  fast typewriter with a caret that fades out (small labels)
 *
 * Props
 *   as        element to render (default "p")
 *   text      the plain text to show
 *   delay     extra wait before the first unit, in ms
 *   step      gap between units, in ms (defaults above)
 *   className extra classes for the element
 *   id        passed through (for aria-labelledby / anchors)
 *
 * Screen readers always get the full sentence. With "reduce motion" switched
 * on in the system, the text is shown at once (see textReveal.css).
 */
export default function TextReveal({
  as: Tag = 'p',
  text,
  mode = 'words',
  delay = 0,
  step,
  className = '',
  id,
}) {
  const [ref, inView] = useInView();
  const gap = step ?? STEP_MS[mode] ?? STEP_MS.words;
  const delayFor = (index) => `${delay + Math.min(index * gap, MAX_STAGGER_MS)}ms`;
  const classes = [
    'text-reveal',
    `text-reveal--${mode}`,
    inView ? 'is-revealed' : '',
    className,
  ].filter(Boolean).join(' ');

  if (mode === 'chars') {
    const characters = Array.from(text);
    const typingMs = delay + Math.min(characters.length * gap, MAX_STAGGER_MS);
    return (
      <Tag ref={ref} id={id} className={classes}>
        <span className="visually-hidden">{text}</span>
        <span aria-hidden="true">
          {characters.map((character, index) => (
            <span key={index} className="text-reveal__unit" style={{ animationDelay: delayFor(index) }}>
              {character}
            </span>
          ))}
          <span className="text-reveal__caret" style={{ animationDelay: `0ms, ${typingMs + 280}ms` }} />
        </span>
      </Tag>
    );
  }

  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Tag ref={ref} id={id} className={classes}>
      {words.map((word, index) => (
        <span key={index}>
          <span className="text-reveal__unit" style={{ animationDelay: delayFor(index) }}>
            {word}
          </span>
          {index < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  );
}
